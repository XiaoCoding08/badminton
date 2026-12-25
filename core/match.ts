import {canLaugh,laugh,laughAttack,laughState} from '../characters/naiwa/skill.ts'
import {DRAW_COST,deckState,deal,spend,toss,warp,isJoker,RELAY_TICKS,relayBonus} from '../characters/magician/cards.ts'
import {SMASH_LIFT,smashPath,smashSample,type SmashPath} from './smash.ts'
import {heroes,type Hero,type Lineup} from '../characters/registry.ts'
import {STEP,REAL_STEP,FLOOR,NET,TAPE,SMASH_DECAY,JUMP_GRAVITY} from './constants.ts'
import {tickStorm,stormState,thunderGain,startField,shockPercent,JUDGMENT_SPEED,type Zone} from '../characters/storm/skill.ts'
import {applyKnockback,fireCannon,OVERDRIVE} from '../characters/engineer/skill.ts'

export * from './constants.ts'
export const STUN = Math.round(.45 / REAL_STEP)
export {WARNING,FLASH,RADIUS,type Zone} from '../characters/storm/skill.ts'
export {KNOCK,SLOW,OVERDRIVE} from '../characters/engineer/skill.ts'

export const chargeLimit=(p:Player)=>p.hero==='magician'?DRAW_COST:100
export const WIN_SCORE = 11
const MOVE_SCALE = .81
export const RUN_SPEED = 202 * MOVE_SCALE
const RECOVERY_SPEED = 50 * MOVE_SCALE
const SHUTTLE_SPEED = 1.08
const SMASH_SPEED = 1.05
const SWING_TIME = .27
// Count the serve as shot one. A new speed applies only to the next flight.
export const rallyBoost = (rally:number) => 2 * Math.min(4,Math.floor(Math.max(0,rally-1)/4))
type Quality = 'normal' | 'perfect' | 'weak' | 'low' | 'placed'
export type Side = 0 | 1
export type Shot = 'clear' | 'drop' | 'lob'
export type Event = 'serve' | 'clear' | 'drop' | 'smash' | 'point' | 'win' | 'jump' | 'miss' | 'field' | 'awaken' | 'strike' | 'shock' | 'charged'
export type Input = { dir: number, jump?: boolean, ultimate?:boolean, shot?: Shot }
export const empty = (): Input => ({dir: 0})
const clamp = (x:number, low:number, high:number) => Math.max(low, Math.min(x, high))
function player(side: Side, hero?: Hero) {
  return { ...stormState(), side, hero, rage:0, ...deckState(), ...laughState(), pursuit:false, stun:0, knock:0, slow:0, cutIn:0, x: side ? 365 : 115, height:0, vy:0, run:0, facing:side ? -1 : 1,
    swing:0, buffer:0, recovery:0, shot:'clear' as Shot, angle:0, points:0 }
}
// Each cast has its own visual timer. It never gates simulation or input.
export const CUT_IN_TICKS = Math.round(.72 / REAL_STEP)
export type Player = ReturnType<typeof player>
const shuttle = () => ({x:0, y:0, vx:0, vy:0, gravity:0, drag:0, ticks:0, duration:0, path:null as SmashPath|null, relay:false,blackGold:false, smash:false, drop:false, judgment:false, followUp:false, quality:'normal' as Quality, skill:null as Hero|null, defence:null as 'clear'|'drop'|null})
const sides = [0, 1] as const
const swingAge = (p:Player)=>Math.round((SWING_TIME-p.swing)/STEP)

// A buffered swing connects as soon as the shuttle enters reach. Grade both
// its age and the contact position, even for an unbuffered, same-step hit.
function defenceQuality(b:ReturnType<typeof shuttle>,p:Player,ahead:number,height:number){
  const age = swingAge(p)
  if(p.shot==='clear'){
    return age<=7 && ahead>=4 && ahead<=30 && height>=20 && height<=50 ? 'placed' : 'normal'
  }
  if(age>10 || height<16 || ahead< -4)return 'weak'
  // Faster attacks also spend fewer steps crossing the sweet spot.
  const [near,far,maxAge] = b.judgment ? [7,24,4] : b.quality==='perfect' ? [4,27,5] : [1,32,7]
  return age<=maxAge && ahead>=near && ahead<=far && height>=20 && height<=54 ? 'perfect' : 'normal'
}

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

  private gain(p:Player,amount:number){
    if(!p.hero)return
    const limit=chargeLimit(p),wasFull=p.rage===limit
    // Spending frees the slot before this gain, even if the meter was capped.
    p.rage=Math.min(limit,p.rage+amount)
    if(p.hero==='magician')deal(p,this.stormSeed)
    if(!wasFull&&p.rage===limit)this.events.push('charged')
  }

  startCharged(p:Player,practice=false){
    p.rage=chargeLimit(p)
    if(p.hero==='magician')deal(p,this.stormSeed,practice)
  }

  private hold() {
    const p = this.players[this.server]
    this.ball.x = p.x + p.facing * 48
    this.ball.y = FLOOR - p.height - 45
  }

  // Resolve smash quality from the shuttle position at contact.
  smashContact(p:Player,receiveY=this.ball.y) {
    const ahead=(this.ball.x-p.x)*p.facing
    const height=FLOOR-receiveY-p.height
    if(receiveY>FLOOR-82 || height<34)return 'low'
    if(p.height<30 || ahead<0 || ahead>38 || height>66)return 'edge'
    // An early buffer can catch the very top of reach. Don't turn the entire
    // buffer into a perfect window when the extra two units reach that edge.
    const margin=p.hero==='engineer' && p.pursuit && (!p.buffer || swingAge(p)<=2) ? 2 : 0
    if(p.height>=46-margin && height>=42-margin && height<=63+margin &&
       ahead>=5-margin && ahead<=33+margin)return 'perfect'
    return 'clean'
  }

  private receive(p:Player){
    const b=this.ball
    if(!b.skill)return
    heroes[b.skill].ability.onReceive?.(p,b.smash)
    if(b.skill==='engineer'&&!b.followUp)this.players[this.last].pursuit=true
  }

  isReceivingServe(p:Player){
    return this.phase==='ready'?p.side!==this.server:
      this.phase==='play'&&this.rally===1&&p.side!==this.last
  }

  // Lock the return at the current position before the wind-up. Reuse the
  // match's placed clear and normal smash, without starting a racket swing.
  castLaugh(p:Player){
    if(!canLaugh(this,p))return false
    const b=this.ball,smash=laughAttack(b,p.facing)
    this.receive(p)
    if(laugh(p,smash)){
      p.cutIn=CUT_IN_TICKS
      this.events.push('awaken')
    }
    Object.assign(b,shuttle(),{x:b.x,y:b.y,skill:'naiwa',quality:smash?'normal':'placed'})
    p.shot='clear'
    this.fly(p,{smash,placed:!smash,contact:smash?'clean':null})
    this.contact(p,smash?'smash':'clear')
    return true
  }

  private launch(p:Player, serve:boolean, receiveY=this.ball.y) {
    const b = this.ball
    const airborne = !serve && p.height>7
    const attack = airborne && p.shot==='clear'
    const contact = attack ? this.smashContact(p,receiveY) : null
    const ahead = (b.x-p.x)*p.facing
    const height = FLOOR-p.height-receiveY
    // Reaching behind, scooping off the floor or stretching at full stride
    // gives a lift, even when the player tried to aim short.
    const stretched = ahead < -16 || height < 11 || (ahead > 46 && p.run*p.facing>0)
    const defence = !serve && !attack && b.smash && p.shot!=='lob' ? p.shot : null
    // Read the incoming cannon before the defender's skill replaces it.
    // Both powered shots force K up, while J keeps its normal timing grades.
    const cannonBlock = defence==='drop' && b.skill==='engineer'
    const grade = cannonBlock ? 'weak' : defence && !stretched && defenceQuality(b,p,ahead,height)
    const block = grade==='perfect'
    const weak = grade==='weak' || contact==='edge' || (!serve && !attack && stretched)
    const smash = attack && !weak
    const drop = !serve && !weak && p.shot==='drop'
    const slice = drop && airborne && b.y<TAPE-7 && !b.smash
    const perfect = smash && contact==='perfect'
    // Only the deep defensive clear shares an attacking placement profile.
    const placed = grade==='placed' || (!serve && !weak && !attack && !b.smash && p.shot!=='lob' &&
      ahead>=0 && ahead<=38 && height>=34 && (!airborne || slice))
    b.defence=defence
    // Apply the incoming effect before the return replaces the shuttle's skill.
    if(!serve){
      this.receive(p)
      // A normal racket return spends the opportunity, even on a weak shot.
      p.encore=false
    }
    b.skill=null
    b.judgment=false
    b.followUp=false
    b.relay=false
    b.blackGold=false
    if(!serve){
      if(p.hero==='storm'){
        if(p.field)b.skill='storm'
      }else{
        if(p.hero==='engineer'){
          const cannon=fireCannon(p,contact==='clean'||perfect,perfect)
          if(cannon)b.skill='engineer'
          b.followUp=cannon==='follow'
        }
        const card=p.hero==='magician'?spend(p):undefined
        if(card==='N')b.skill='magician'
        const base=p.hero==='magician'?5:7
        this.gain(p,b.followUp?chargeLimit(p):base+(perfect?4:block?6:0))
        if(card&&isJoker(card)){
          toss(b,p,card==='B')
          if(b.blackGold){
            p.cutIn=CUT_IN_TICKS
            this.events.push('awaken')
          }
          this.contact(p,'clear')
          return
        }
      }
      if(b.followUp || (b.skill&&heroes[b.skill].ability.onReturn?.(this,p,perfect))){
        b.judgment=b.skill==='storm'
        p.cutIn=CUT_IN_TICKS
        if(!this.events.includes('awaken'))this.events.push('awaken')
      }
    }
    b.quality = weak ? 'weak' : perfect || block ? 'perfect' : placed ? 'placed' : contact==='low' ? 'low' : 'normal'
    this.fly(p,{serve,smash,drop,perfect,contact,weak,block,placed,slice,defence,cannonBlock})
    if(attack)p.recovery=.28
    this.contact(p,serve?'serve':smash?'smash':drop?'drop':'clear')
  }

  // The automatic smash uses the normal flight without charging twice
  // or adding a second stroke to the rally.
  private fly(p:Player,profile:{
    serve?:boolean,smash:boolean,drop?:boolean,perfect?:boolean,
    contact:ReturnType<Match['smashContact']>|null,weak?:boolean,block?:boolean,
    placed?:boolean,slice?:boolean,defence?:'clear'|'drop'|null,cannonBlock?:boolean
  }){
    const b=this.ball
    const {serve,smash,drop=false,perfect=false,contact,weak,block,placed,slice,defence,cannonBlock}=profile
    // Each profile specifies landing depth, time before the rally multiplier,
    // horizontal drag, and vertical lift. Keep a generous base duration even
    // for short shots near the tape, where distance adds little flight time.
    const rallyPace=1+rallyBoost(this.rally+(b.relay?0:1))/100
    const boost=b.relay&&smash?1+relayBonus(b.blackGold)/100:
      b.followUp?1+OVERDRIVE.followBonus/100:b.judgment?JUDGMENT_SPEED:b.skill?(heroes[b.skill].ability.speed??1):1
    const flight = (depth:number, seconds:number, perPixel:number, drag:number, lift:number) => {
      const distance=NET+p.facing*depth-b.x
      const pace = smash && contact!=='low' ? SMASH_SPEED : 1
      const speed=SHUTTLE_SPEED*pace*boost*rallyPace
      const time=(seconds+Math.abs(distance)*perPixel)/speed
      // Smashes specify the total drag over the flight. Other strokes
      // retain their per-second coefficient at the base game speed.
      return {depth,distance,time,drag:smash?drag/time:drag*speed,lift}
    }
    // Solve the arc from a fixed peak so even a low contact climbs high.
    // The shuttle and its feathers must stay below the scoreboard (y=38).
    const end = FLOOR - 3
    const highClear = !serve && !weak && !smash && p.shot==='clear'
    const pop = defence==='drop' && weak
    const peak = b.skill==='naiwa' ? Math.min(b.y,48) : pop ? Math.min(cannonBlock?70:84,b.y) : highClear ? (placed ? 48 : 53) : 55
    const maxArc = (Math.sqrt(b.y-peak) + Math.sqrt(end-peak)) ** 2
    const returnLift = 410 - Math.max(0,145-b.y)*2.7
    const {depth,distance,time,drag,lift} =
      serve   ? flight(134,1.35,0,1.12,returnLift) :
      pop     ? flight(96,cannonBlock?1.34:1.20,0,1.12,maxArc) :
      weak    ? flight(96,1.20,0,1.12,returnLift) :
      perfect ? flight(142,.51,.00051,SMASH_DECAY.perfect,SMASH_LIFT.perfect) :
      smash   ? flight(159,.59,.00067,SMASH_DECAY.normal,SMASH_LIFT.normal) :
      block   ? flight(38,.91,.0007,1.95,130) :
      defence==='drop' ? flight(74,1.02,.0008,1.35,300) :
      placed && slice ? flight(26,.88,.0008,3.05,54) :
      placed && drop ? flight(26,.91,.0008,2.35,122) :
      placed  ? flight(208,1.24,.00085,.40,maxArc) :
      slice   ? flight(40,.93,.0008,2.75,60) :
      drop    ? flight(59,.97,.0008,1.12,205) :
      p.shot==='lob' ? flight(148,1.14,.001,1.12,returnLift) :
                flight(182,1.20,.00095,.60,maxArc)
    if(!serve&&p.hero==='storm')this.gain(p,thunderGain(p,depth,perfect))
    const loss = 1 - Math.exp(-drag * time)
    const u = clamp(-Math.log(1 - loss * (NET-b.x) / distance) / drag / time, .03, .97)
    const clearance = (b.y + (end-b.y)*u - TAPE + 10) / (u*(1-u))
    // Cap the lift near the tape so a late save cannot leave the screen.
    const arc = contact==='low' ? 60 : Math.min(maxArc, Math.max(clearance,lift))
    b.vx = distance * drag / loss
    b.vy = (end - b.y - arc) / time
    // A low smash still leaves the racket pointing down. Let the actual
    // trajectory decide if it clears the tape instead of lifting it for free.
    if(contact==='low')b.vy = Math.max(92*boost*rallyPace,b.vy)
    b.gravity = 2 * arc / time ** 2
    b.path = smash && contact!=='low'
      ? smashPath(b.x,b.y,distance,drag*time,arc,perfect?'perfect':'normal') : null
    if(b.path)b.vy=smashSample(b.path,drag,time,b.gravity,0).vy
    b.drag = drag
    b.ticks=0
    b.duration=time
    b.smash = smash
    b.drop = drop
  }

  private finishSwing(p:Player){
    const b=this.ball
    p.angle = Math.atan2(b.y - (FLOOR-p.height-18), (b.x-p.x)*p.facing-7)
    p.swing = .21
    p.buffer = 0
  }

  private contact(p:Player,event:Event){
    if(this.ball.skill!=='naiwa')this.finishSwing(p)
    this.phase = 'play'
    this.last = p.side
    this.rally++
    this.best = Math.max(this.rally, this.best)
    this.events.push(event)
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
      if(p.hero!=='storm')this.gain(p,p.side===winner?8:15)
      Object.assign(p,stormState())
      p.pursuit=false
      p.encore=false
      p.slow=p.knock=p.stun=0
    }
    this.phase = ++this.players[winner].points === WIN_SCORE ? 'over' : 'point'
    this.delay = 1.25
    this.events.push(this.phase === 'over' ? 'win' : 'point')
  }

  protected canStartField(){return this.phase==='play'}

  step(inputs:Input[]) {
    this.events.length = 0
    for(const p of this.players){
      if(p.cutIn)p.cutIn--
      if(p.wave)p.wave--
    }
    if (this.pending) {
      if (--this.pending.left <= 0) this.confirm(this.pending.winner,this.pending.reason)
      return
    }
    if (this.phase === 'over') return
    if (this.phase === 'point') {
      this.delay -= STEP
      if (this.delay <= 0) {
        this.players = this.players.map(p=>({...player(p.side,p.hero),points:p.points,rage:p.rage,hand:p.hand,draws:p.draws,misses:p.misses,jokers:p.jokers,duetNotes:p.duetNotes}))
        this.phase = 'ready'
        this.ball = shuttle()
        this.rally = 0
        this.hold()
      }
      return
    }
    tickStorm(this)
    const fastSmash = this.ball.smash && this.ball.quality==='perfect'
    for (const i of sides) {
      const p = this.players[i], input = inputs[i]
      if(!p.height)p.recovery = Math.max(0,p.recovery-STEP)
      p.run = input.dir
      // Keep held direction for network replay, even when motion is locked.
      if(p.stun){
        // A hard lock interrupts an existing wind-up too. No queued shot
        // may connect during the stun or be fired automatically on release.
        p.buffer=p.swing=0
        continue
      }
      // Activate before resolving contact so L + J/K powers this very return.
      if(input.ultimate&&p.hero==='storm'&&p.rage===100&&this.canStartField()&&!p.field){
        p.rage=0
        startField(p)
        if(!this.events.includes('field'))this.events.push('field')
      }
      const {speed,recoil}=applyKnockback(p,p.recovery>0 ? RECOVERY_SPEED : RUN_SPEED)
      if(this.phase==='play'&&this.last===i&&this.ball.relay&&!this.ball.smash){
        // Keep status clocks and held direction, but never buffer another
        // action or let steering drag the racket off the scripted contact.
        p.x=clamp(p.x+recoil,i?NET+21:24,i?456:NET-21)
        p.swing=Math.max(0,p.swing-STEP)
        warp(this.ball,p)
        continue
      }
      const limit = this.phase==='ready' && i===this.server ? 69 : 21
      p.x = clamp(p.x + p.run*speed*(1-shockPercent(p.shockStacks)/100)*STEP + recoil, i ? NET+limit : 24, i ? 456 : NET-limit)
      if (input.jump && p.height === 0 && !p.recovery) {
        p.vy = 277
        this.events.push('jump')
      }
      p.vy -= STEP * JUMP_GRAVITY
      p.height = Math.max(0, p.height + p.vy*STEP)
      if (!p.height) p.vy = 0
      p.swing = Math.max(0, p.swing-STEP)
      p.buffer = Math.max(0, p.buffer-STEP)
      if (input.shot && !p.swing) {
        p.shot = input.shot
        p.swing = SWING_TIME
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
    const receiving=this.players[1-this.last]
    if(inputs[receiving.side].ultimate&&this.castLaugh(receiving))return
    const prev = b.x, prevY = b.y
    b.ticks++
    const decay = Math.exp(-b.drag*STEP)
    b.x += b.vx * (1-decay) / b.drag
    b.vx *= decay
    let receiveY:number
    if(b.path){
      const sample=smashSample(b.path,b.drag,b.duration,b.gravity,b.ticks*STEP)
      b.y=sample.y
      b.vy=sample.vy
      receiveY=sample.receiveY
    }else{
      b.y += (b.vy + b.gravity*STEP/2)*STEP
      b.vy += b.gravity*STEP
      receiveY=b.y
    }
    if(b.relay&&!b.smash){
      if(b.ticks===RELAY_TICKS){
        const striker=this.players[this.last]
        this.fly(striker,{smash:true,contact:'clean'})
        striker.shot='clear'
        this.finishSwing(striker)
        this.events.push('smash')
      }
      return
    }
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
    // Reach stays independent of the quality of the resulting return.
    // The next shot still starts at the actual shuttle position, without snapping.
    const dx = (b.x-p.x)*p.facing, h = FLOOR-p.height-receiveY
    const reachable = fastSmash ? dx>=-20 && dx<=43 && h>=3 && h<=64 :
      dx>=-27 && dx<=49 && h>=1 && h<=66
    if (!p.stun && p.buffer && (NET-b.x)*p.facing>0 && reachable) {
      this.launch(p,false,receiveY)
    }
    if (p.buffer > 0 && p.buffer <= STEP) this.events.push('miss')
  }
}
