import type {Hero,Lineup} from './roster.ts'

export const WIN_SCORE = 11
export const STEP = 1 / 120
// Keep physics in game seconds so faster play preserves every trajectory.
export const GAME_SPEED = 1.10
export const REAL_STEP = STEP / GAME_SPEED
const MOVE_SCALE = .81
export const RUN_SPEED = 202 * MOVE_SCALE
const RECOVERY_SPEED = 50 * MOVE_SCALE
const SHUTTLE_SPEED = 1.08
const SMASH_SPEED = 1.05
// Count the serve as shot one. A new speed applies only to the next flight.
export const rallyBoost = (rally:number) => 2 * Math.min(4,Math.floor(Math.max(0,rally-1)/4))
type Quality = 'normal' | 'perfect' | 'weak' | 'low' | 'placed'
export const FLOOR = 206, NET = 240, TAPE = FLOOR - 49
export type Side = 0 | 1
export type Shot = 'clear' | 'drop' | 'lob'
export type Event = 'serve' | 'clear' | 'drop' | 'smash' | 'point' | 'win' | 'jump' | 'miss' | 'awaken' | 'strike' | 'shock' | 'charged'
export type Input = { dir: number, jump?: boolean, ultimate?:boolean, shot?: Shot }
export const empty = (): Input => ({dir: 0})
const clamp = (x:number, low:number, high:number) => Math.max(low, Math.min(x, high))
function player(side: Side, hero?: Hero) {
  return { side, hero, rage:0, charges:0, stun:0, knock:0, slow:0, transform:0, x: side ? 365 : 115, height:0, vy:0, run:0, facing:side ? -1 : 1,
    queuedJump:false,queuedShot:undefined as Shot|undefined,
    swing:0, buffer:0, recovery:0, shot:'clear' as Shot, angle:0, points:0 }
}
// Gameplay time is accelerated. Telegraphs and stun use wall-clock ticks.
export const WARNING = Math.round(.70 / REAL_STEP)
export const SMASH_WARNING = Math.round(.38 / REAL_STEP)
export const STUN = Math.round(.45 / REAL_STEP)
export const OVERDRIVE = {speedBonus:20, push:48, slowPercent:40, slowSeconds:1.6} as const
export const KNOCK = Math.round(.18 / REAL_STEP)
export const SLOW = Math.round(OVERDRIVE.slowSeconds / REAL_STEP)
const SLOW_FACTOR = 1-OVERDRIVE.slowPercent/100
const SMASH_BOOST = 1+OVERDRIVE.speedBonus/100
export const FLASH = Math.round(.24 / REAL_STEP)
export const AWAKEN_SECONDS = .5
export const TRANSFORM = Math.round(AWAKEN_SECONDS / REAL_STEP)
export const REVEAL = Math.round(.22 / REAL_STEP)
export const RADIUS = 32
export type Zone = {target:Side,x:number,left:number,id:number,quick?:boolean,hit?:boolean}
export type Player = ReturnType<typeof player>
const shuttle = () => ({x:0, y:0, vx:0, vy:0, gravity:0, drag:0, ticks:0, duration:0, smash:false, drop:false, quality:'normal' as Quality, skill:null as Hero|null})
const sides = [0, 1] as const

export class Match {
  players:Player[]
  stormSeed:number
  server:Side
  last:Side
  phase:'ready'|'play'|'point'|'over' = 'ready'
  ball = shuttle()
  zones:Zone[]=[]
  rally = 0
  best = 0
  reason = ''
  delay = 0
  // Online play holds the result briefly so a late input can still save the rally.
  confirmAfter = 0
  pending: {winner:Side, reason:string, left:number} | null = null
  events: Event[] = []

  constructor(first:Side = 0, lineup?:Lineup, stormSeed=lineup?Math.floor(Math.random()*2**32):0) {
    this.stormSeed=stormSeed
    this.players=[player(0,lineup?.[0]),player(1,lineup?.[1])]
    this.server = this.last = first
    this.hold()
  }

  // Advance once per charged return. Rollbacks restore this state with
  // the rest of the match, so a replay cannot reroll an existing warning.
  private lightningX(facing:number){
    this.stormSeed=(Math.imul(1664525,this.stormSeed)+1013904223)>>>0
    const depth=RADIUS+Math.floor(this.stormSeed/2**32*(NET-21-2*RADIUS+1))
    return NET+facing*depth
  }

  private gain(p:Player,amount:number){
    if(!p.hero||p.rage===100)return
    p.rage=Math.min(100,p.rage+amount)
    if(p.rage===100)this.events.push('charged')
  }

  get timeStop(){return Math.max(this.players[0].transform,this.players[1].transform)}

  // Match ticks continue through the cut-in for network replay. Only the
  // cut-in clock runs. A second activation shares its remaining time.
  private freeze(inputs:Input[]){
    const left=this.timeStop
    for(const i of sides){
      const p=this.players[i]
      if(inputs[i].ultimate&&p.hero&&p.rage===100&&!p.charges&&!p.stun){
        p.rage=0
        p.charges=3
        p.transform=left||TRANSFORM
        if(!left&&!this.events.includes('awaken'))this.events.push('awaken')
      }
    }
    if(!this.timeStop)return false
    for(const i of sides){
      const p=this.players[i],input=inputs[i]
      if(left&&p.transform)p.transform--
      // Keep the held direction for host rollback. Only the opening tick
      // and the final part of the freeze buffer a new jump or stroke.
      p.run=input.dir
      if(!p.stun&&(!left||left<=REVEAL)){
        p.queuedJump ||= !!input.jump
        p.queuedShot=input.shot??p.queuedShot
      }
    }
    return this.timeStop>0
  }

  private tickStorm(){
    for(const p of this.players){
      if(p.stun)p.stun--
    }
    for(const zone of this.zones){
      if(--zone.left!==0)continue
      const target=this.players[zone.target]
      zone.hit=Math.abs(target.x-zone.x)<=RADIUS
      if(zone.hit)target.stun=STUN
      this.events.push(zone.hit?'shock':'strike')
    }
    if(this.zones.length)this.zones=this.zones.filter(z=>z.left > -FLASH)
  }

  private hold() {
    const p = this.players[this.server]
    this.ball.x = p.x + p.facing * 48
    this.ball.y = FLOOR - p.height - 45
  }

  // Resolve smash quality from the shuttle position at contact.
  smashContact(p:Player) {
    const ahead=(this.ball.x-p.x)*p.facing
    const height=FLOOR-this.ball.y-p.height
    if(this.ball.y>FLOOR-82 || height<34)return 'low'
    if(p.height<30 || ahead<0 || ahead>38 || height>66)return 'edge'
    if(p.height>=46 && height>=42 && height<=63 && ahead>=5 && ahead<=33)return 'perfect'
    return 'clean'
  }

  private launch(p:Player, serve:boolean) {
    const b = this.ball
    const airborne = !serve && p.height>7
    const attack = airborne && p.shot==='clear'
    const contact = attack ? this.smashContact(p) : null
    const ahead = (b.x-p.x)*p.facing
    const height = FLOOR-p.height-b.y
    // Reaching behind, scooping off the floor or stretching at full stride
    // gives a lift, even when the player tried to aim short.
    const stretched = ahead < -16 || height < 11 || (ahead > 46 && p.run*p.facing>0)
    const block = !serve && !stretched && p.shot==='drop' && b.smash && ahead>=4 && ahead<=27 && height>=20 && height<=48 && p.swing>=.21
    const weak = contact==='edge' || (!serve && !attack && stretched)
    const smash = attack && !weak
    const drop = !serve && !weak && p.shot==='drop'
    const slice = drop && airborne && b.y<TAPE-7 && !b.smash
    const perfect = smash && contact==='perfect'
    // Take the shuttle early and in front to attack either corner. Returning
    // a smash still uses the defensive profiles, even at the same height.
    const placed = !serve && !weak && !attack && !b.smash && p.shot!=='lob' &&
      ahead>=0 && ahead<=38 && height>=34 && (!airborne || slice)
    // Apply the incoming effect before the return replaces the shuttle's skill.
    if(!serve&&b.skill==='engineer'&&b.smash){
      p.knock=KNOCK
      p.slow=SLOW
    }
    b.skill=null
    if(!serve){
      this.gain(p,6+(perfect?4:block?6:0))
      if(p.charges&&p.hero&&(p.hero!=='engineer'||smash)){
        p.charges--
        b.skill=p.hero
      }
      if(b.skill==='storm'){
        const target=(1-p.side) as Side
        const x=this.lightningX(p.facing)
        this.zones.push({target,x,left:smash?SMASH_WARNING:WARNING,id:this.rally,quick:smash})
      }
    }
    b.quality = weak ? 'weak' : perfect || block ? 'perfect' : placed ? 'placed' : contact==='low' ? 'low' : 'normal'
    // Each profile specifies landing depth, time before the rally multiplier,
    // horizontal drag, and vertical lift. Keep a generous base duration even
    // for short shots near the tape, where distance adds little flight time.
    const boost=b.skill==='engineer'?SMASH_BOOST:1
    const flight = (depth:number, seconds:number, perPixel:number, drag:number, lift:number) => {
      const distance=NET+p.facing*depth-b.x
      const pace = smash && contact!=='low' ? SMASH_SPEED : 1
      const speed=SHUTTLE_SPEED*pace*boost*(1+rallyBoost(this.rally+1)/100)
      return {distance,time:(seconds+Math.abs(distance)*perPixel)/speed,drag:drag*speed,lift}
    }
    // Solve the arc from a fixed peak so even a low contact climbs high.
    // The shuttle and its feathers must stay below the scoreboard (y=38).
    const end = FLOOR - 3
    const highClear = !serve && !weak && !smash && p.shot==='clear'
    const peak = highClear ? (placed ? 48 : 53) : 55
    const maxArc = (Math.sqrt(b.y-peak) + Math.sqrt(end-peak)) ** 2
    const returnLift = 410 - Math.max(0,145-b.y)*2.7
    const {distance,time,drag,lift} =
      serve   ? flight(134,1.35,0,1.12,returnLift) :
      weak    ? flight(96,1.20,0,1.12,returnLift) :
      perfect ? flight(142,.51,.00051,.72,34) :
      smash   ? flight(159,.59,.00067,.60,60) :
      block   ? flight(38,.91,.0007,1.95,130) :
      placed && slice ? flight(26,.88,.0008,3.05,54) :
      placed && drop ? flight(26,.91,.0008,2.35,122) :
      placed  ? flight(208,1.24,.00085,.40,maxArc) :
      slice   ? flight(40,.93,.0008,2.75,60) :
      drop    ? flight(59,.97,.0008,1.12,205) :
      p.shot==='lob' ? flight(148,1.14,.001,1.12,returnLift) :
                flight(182,1.20,.00095,.60,maxArc)
    const loss = 1 - Math.exp(-drag * time)
    const u = clamp(-Math.log(1 - loss * (NET-b.x) / distance) / drag / time, .03, .97)
    const clearance = (b.y + (end-b.y)*u - TAPE + 10) / (u*(1-u))
    // Cap the lift near the tape so a late save cannot leave the screen.
    const arc = contact==='low' ? 60 : Math.min(maxArc, Math.max(clearance,lift))
    b.vx = distance * drag / loss
    b.vy = (end - b.y - arc) / time
    // A low smash still leaves the racket pointing down. Let the actual
    // trajectory decide if it clears the tape instead of lifting it for free.
    if(contact==='low')b.vy = Math.max(92*boost*(1+rallyBoost(this.rally+1)/100),b.vy)
    b.gravity = 2 * arc / time ** 2
    b.drag = drag
    b.ticks=0
    b.duration=time
    b.smash = smash
    b.drop = drop
    p.angle = Math.atan2(b.y - (FLOOR-p.height-18), (b.x-p.x)*p.facing-7)
    p.swing = .21
    if(attack)p.recovery=.28
    p.buffer = 0
    this.phase = 'play'
    this.last = p.side
    this.rally++
    this.best = Math.max(this.rally, this.best)
    this.events.push(serve ? 'serve' : smash ? 'smash' : drop ? 'drop' : 'clear')
  }

  protected point(winner:Side, reason:string) {
    if (this.confirmAfter) {
      this.pending = {winner,reason,left:this.confirmAfter}
      return
    }
    this.confirm(winner,reason)
  }

  private confirm(winner:Side, reason:string) {
    this.pending = null
    this.server = winner
    this.reason = reason
    this.zones=[]
    for(const p of this.players){
      this.gain(p,p.side===winner?8:15)
      p.slow=p.knock=p.stun=p.transform=0
    }
    this.phase = ++this.players[winner].points === WIN_SCORE ? 'over' : 'point'
    this.delay = 1.25
    this.events.push(this.phase === 'over' ? 'win' : 'point')
  }

  step(inputs:Input[]) {
    this.events.length = 0
    if (this.pending) {
      if (--this.pending.left <= 0) this.confirm(this.pending.winner,this.pending.reason)
      return
    }
    if (this.phase === 'over') return
    if (this.phase === 'point') {
      this.delay -= STEP
      if (this.delay <= 0) {
        this.players = this.players.map(p=>({...player(p.side,p.hero),points:p.points,rage:p.rage,charges:p.charges}))
        this.phase = 'ready'
        this.ball = shuttle()
        this.rally = 0
        this.hold()
      }
      return
    }
    if(this.freeze(inputs))return
    this.tickStorm()
    const fastSmash = this.ball.smash && this.ball.quality==='perfect'
    for (const i of sides) {
      const p = this.players[i], raw = inputs[i]
      const input=p.queuedJump||p.queuedShot?
        {...raw,jump:raw.jump||p.queuedJump,shot:raw.shot??p.queuedShot}:raw
      p.queuedJump=false
      p.queuedShot=undefined
      if(!p.height)p.recovery = Math.max(0,p.recovery-STEP)
      p.run = input.dir
      // Keep held direction for network replay, even when motion is locked.
      if(p.stun){
        // Lightning interrupts an existing wind-up too. No queued shot
        // may connect during the stun or be fired automatically on release.
        p.buffer=p.swing=0
        continue
      }
      const speed = (p.recovery>0 ? RECOVERY_SPEED : RUN_SPEED)*(p.slow?SLOW_FACTOR:1)
      // Differences of consecutive squares sum to the full push distance.
      // Keep steering active so a defender can lean into the impact.
      const recoil = p.knock ? -p.facing*OVERDRIVE.push*(2*p.knock-1)/(KNOCK*KNOCK) : 0
      if(p.knock)p.knock--
      if(p.slow)p.slow--
      const limit = this.phase==='ready' && i===this.server ? 69 : 21
      p.x = clamp(p.x + p.run*speed*STEP + recoil, i ? NET+limit : 24, i ? 456 : NET-limit)
      if (input.jump && p.height === 0 && !p.recovery) {
        p.vy = 277
        this.events.push('jump')
      }
      p.vy -= STEP * 715
      p.height = Math.max(0, p.height + p.vy*STEP)
      if (!p.height) p.vy = 0
      p.swing = Math.max(0, p.swing-STEP)
      p.buffer = Math.max(0, p.buffer-STEP)
      if (input.shot && !p.swing) {
        p.shot = input.shot
        p.swing = .27
        const jumpAttack = this.phase==='play' && p.height>0 && input.shot==='clear'
        p.buffer = jumpAttack ? .10 : fastSmash ? .16 : .22
        p.angle = -.5
      }
    }
    if (this.phase === 'ready') {
      this.hold()
      const p = this.players[this.server]
      if (p.buffer) {
        this.launch(p, true)
      }
      return
    }
    const b = this.ball
    const prev = b.x, prevY = b.y
    b.ticks++
    const decay = Math.exp(-b.drag*STEP)
    b.x += b.vx * (1-decay) / b.drag
    b.vx *= decay
    b.y += (b.vy + b.gravity*STEP/2)*STEP
    b.vy += b.gravity*STEP
    const receiver = (1-this.last) as Side
    if ((prev-NET)*(b.x-NET)<=0 && b.y>TAPE-3) return this.point(receiver,'下网')
    if (b.y >= FLOOR-3) {
      // Interpolate the landing within this step so faster shots don't
      // overshoot their actual impact point by several pixels.
      if(prevY<FLOOR-3)b.x = prev + (b.x-prev)*(FLOOR-3-prevY)/(b.y-prevY)
      b.y = FLOOR-3
      const outside = b.x<21 || b.x>459
      return this.point(outside ? receiver : b.x < NET ? 1 : 0, outside ? '出界' : '落地')
    }
    const p = this.players[receiver]
    const dx = (b.x-p.x)*p.facing, h = FLOOR-p.height-b.y
    const reachable = fastSmash ? dx>=-20 && dx<=43 && h>=3 && h<=64 :
      dx>=-27 && dx<=49 && h>=1 && h<=66
    if (!p.stun && p.buffer && (NET-b.x)*p.facing>0 && reachable) {
      this.launch(p,false)
    }
    if (p.buffer > 0 && p.buffer <= STEP) this.events.push('miss')
  }
}
