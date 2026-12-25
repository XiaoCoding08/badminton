import {soundwave,waveAge,laughCue,encoreStaff,encoreMark,encoreText} from '../characters/naiwa/effects'
import {canLaugh,laughAttack,windUpLaugh} from '../characters/naiwa/skill'
import {smashSample} from '../core/smash'
import {OnlineMatch} from '../network/online'
import Phaser from 'phaser'
import {Match, STEP, REAL_STEP, FLOOR, TAPE, NET, empty, type Input, type Side, type Event} from '../core/match'
import {ink, box, label, oval, line, type Ctx} from './pixels'
import {shuttle} from './shuttle'
import {drawPlayer} from './players'
import {Footwork} from './footwork'
import {Partner, type Level} from '../core/partner'
import {Practice,type Settings} from '../core/practice'
import {drawFeeder} from './machine'
import {beach} from '../maps/beach'
import {arena} from '../maps/arena'
import {views} from './perspective'
import {flightTrail,RemoteMotion,renderBall} from './flight'
import {RELAY_TICKS,WARP_REACH} from '../characters/magician/cards'
import {drawCardTrail,drawIllusions,drawWarp} from '../characters/magician/effects'
import {drawJudgment} from '../characters/storm/lightning'
import {stormScene,shockFeedback} from '../characters/storm/effects'
import {cutIn,dimArena} from './ultimate'
import type {Hero,Lineup} from '../characters/registry'
import {drawLaunchRing,drawSonicBoom} from './sonicBoom'
import {drawImpact,drawTrail,ending,heavy,HitStop,impactColor,puff,strikeFor,type Impact,type Strike} from './impact'

// Corrections can change a hand or an opportunity without a new hit event.
function status(p:Match['players'][number]){
  const warning=p.stun?'stun':p.knock?'knock':p.slow?'slow':''
  return [warning,Math.ceil(p.field*REAL_STEP*10),p.judgmentReady,p.pursuit,p.rage,p.hand,p.jokers,p.duetNotes,p.encore].join('|')
}

function net(c:Ctx){
  oval(c,NET,FLOOR+3,10,2,'#177266')
  box(c,234,TAPE,12,49,'#202d4caa')
  for(let j=0;j<5;j++)box(c,234+j*3,TAPE,1,49,ink)
  for(let j=0;j<13;j++)box(c,234,TAPE+j*4,12,1,ink)
  box(c,237,TAPE-2,6,52,ink)
  box(c,238,TAPE,4,49,'#586080')
  box(c,238,TAPE,1,48,'#a8c7de')
  box(c,232,TAPE-2,16,7,ink)
  box(c,233,TAPE-1,14,4,'#fffef2')
  box(c,234,FLOOR-3,12,6,ink)
  box(c,235,FLOOR-2,10,3,'#697c9f')
}
function scoreboard(c:Ctx,players:Match['players']){
  const plate=(x:number,y:number,w:number,h:number,col:string)=>{
    box(c,x+2,y,w-4,h,col)
    box(c,x,y+2,w,h-4,col)
  }
  plate(160,11,160,28,'#29416b')
  plate(160,10,160,27,ink)
  for(const i of [0,1]){
    const {side,points}=players[i]
    const x=i?286:162
    plate(x,12,32,23,side?'#bc2a47':'#194cb5')
    plate(x,12,32,20,side?'#ff5155':'#2875ff')
    box(c,x+2,12,28,1,side?'#ff9a73':'#73caff')
    label(c,(side+1)+'P',x+5,16,'white',2)
    const scoreX=(i?257:208)-(points>=10?9:0)
    label(c,String(points),scoreX,13,'#fffdeb',3)
  }
  for(const y of [18,25])box(c,238,y,4,4,'#ffdb54')
}
export const DETAIL=3
export class Court extends Phaser.Scene {
  lineup:Lineup=['storm','magician']
  fullRage=false
  match=new Match()
  get practice(){return this.match instanceof Practice?this.match:null}
  online:OnlineMatch|null=null
  get view(){return views[this.online?.side ?? 0]}
  get orderedPlayers(){return this.view.order(this.match.players)}
  partner: Partner | null = new Partner()
  inputs:Input[]=[empty(),empty()]
  encoreHints=['','']
  frozen=false
  report:()=>void=()=>{}
  playEffect:(name:Event,impact?:Impact,caster?:Hero)=>void=()=>{}
  private screen!: Phaser.Textures.CanvasTexture
  private steps=[new Footwork(),new Footwork()]
  private remote=new RemoteMotion()
  private timeLeft=0
  private elapsed=0
  private trail:{x:number,y:number}[]=[]
  private hit?:Impact
  private queuedLaugh?:Event
  private stop=new HitStop()
  private contact={ahead:0,height:0}
  private lastCue=''
  private barrelY=150
  private castMask=0
  private reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)')
  private backdrop?:Phaser.GameObjects.Image
  private venue:'arena'|'beach'='arena'
  atMenu=true
  setMenu(on:boolean){
    this.atMenu=on
    if(on)this.screen?.context.clearRect(0,0,480,252)
  }
  setVenue(name:'arena'|'beach'){
    this.venue=name
    this.backdrop?.setTexture(name)
  }
  ready:()=>void=()=>{}
  create(){
    this.textures.addCanvas('arena',arena())
    this.textures.addCanvas('beach',beach())
    this.backdrop=this.add.image(0,0,this.venue).setOrigin(0).setScale(DETAIL)
    this.screen=this.textures.createCanvas('action',480*DETAIL,252*DETAIL)!
    this.screen.context.scale(DETAIL,DETAIL)
    this.screen.context.imageSmoothingEnabled=false
    this.add.image(0,0,'action').setOrigin(0)
    this.ready()
    this.report()
  }
  clearKeys(){ this.inputs=[empty(),empty()] }
  restart(first:Side, level: Level | null = this.partner?.level ?? null,practice?:Settings){
    this.partner = level ? new Partner(level) : null
    this.match=this.online?.state ?? (practice?new Practice(this.lineup,practice):new Match(first,this.lineup))
    if(this.practice)this.barrelY=this.practice.profile.y
    if(!this.online&&this.fullRage){
      this.match.startCharged(this.match.players[0],!!practice)
      if(!practice)this.match.startCharged(this.match.players[1])
    }
    this.clearKeys()
    this.steps=[new Footwork(),new Footwork()]
    this.remote=new RemoteMotion()
    this.timeLeft=0
    this.trail=[]
    this.hit=undefined
    this.queuedLaugh=undefined
    this.stop=new HitStop()
    this.lastCue=''
    this.castMask=0
    this.frozen=false
    this.report()
  }
  private impact(e:Event,kind:Strike){
    const m=this.match,b=m.ball
    // Prediction can replay the same return. Only cue it once.
    const key=[m.players[0].points,m.players[1].points,m.rally,b.relay&&b.smash,ending(kind)].join('/')
    if(key===this.lastCue)return
    this.lastCue=key
    this.trail.length=0
    // Remote snapshots may already be several ticks into the new flight.
    // Reconstruct the contact using the same deceleration as the simulation.
    const age=this.online&&!ending(kind)?b.ticks*STEP:0
    const x=b.x-b.vx*(b.drag?Math.expm1(b.drag*age)/b.drag:age)
    const launch=b.path&&!ending(kind)?smashSample(b.path,b.drag,b.duration,b.gravity,0):null
    const y=launch?.y??(b.y-b.vy*age+b.gravity*age*age/2)
    const striker=m.players[m.last]
    this.contact=b.relay&&b.smash?WARP_REACH:{ahead:(x-striker.x)*striker.facing,height:FLOOR-striker.height-y}
    const vx=this.view.direction(b.vx*Math.exp(b.drag*age))
    this.hit={kind,laugh:b.skill==='naiwa'&&!ending(kind),side:m.last,x:this.view.x(x),y,t:this.elapsed-age,palm:striker.hero==='engineer',
      direction:Math.atan2(launch?.vy??(b.vy-b.gravity*age),vx),powered:(!!b.skill||b.relay)&&!ending(kind),
      overdrive:b.skill==='engineer'&&!ending(kind),recoil:!!striker.knock&&!ending(kind)}
    this.stop.start(kind,age,{laugh:this.hit.laugh,palm:this.hit.palm,overdrive:this.hit.overdrive,machine:!!this.practice&&kind==='serve'})
    this.queuedLaugh=this.hit.laugh&&!b.ticks?e:undefined
    if(!this.queuedLaugh)this.launchFeedback(e,this.hit)
    if(!ending(kind))this.trail.push({x:this.hit.x,y})
  }
  private launchFeedback(e:Event,hit:Impact){
    const {kind}=hit
    this.playEffect(e,hit)
    if(heavy(kind)&&!this.reducedMotion.matches){
      const perfect=kind==='perfect'
      this.cameras.main.shake(perfect?95:58,perfect?.006:.003)
    }
  }
  update(_now:number,dt:number){
    if(this.atMenu)return
    if(this.frozen && this.match.phase!=='over')return
    let m=this.match
    this.timeLeft+=Math.min(.06,dt/1000)
    while(this.timeLeft>=REAL_STEP){
      this.timeLeft-=REAL_STEP
      // Sparks follow real time even while the court is frozen.
      if(this.stop.advance(STEP)<STEP/2&&!this.online){
        if(this.hit?.laugh)windUpLaugh(m.players[m.last])
        continue
      }
      const phase=m.phase,rally=m.rally,quality=m.ball.quality
      const effects=m.players.map(status)
      const laughReady=canLaugh(m,m.players[1-m.last])
      if(this.partner)this.inputs[1]=this.partner.input(m)
      if(this.online)m=this.match=this.online.step(this.inputs[0])
      else m.step(this.inputs)
      if(!this.online?.state.freeze||m.rally!==rally)this.elapsed+=STEP
      for(const input of this.inputs){input.jump=input.ultimate=false;input.shot=undefined}
      for(const e of m.events){
        const kind=strikeFor(e,m)
        if(kind)this.impact(e,kind)
        else if(e==='awaken'){
          const casters=new Set<Hero>()
          for(const p of m.players){
            if(p.hero&&p.cutIn&&!(this.castMask & (1<<p.side)))casters.add(p.hero)
          }
          for(const hero of casters)this.playEffect(e,undefined,hero)
        }else this.playEffect(e)
      }
      // A snapshot arriving in mid-stop has only the remaining wind-up.
      // Fire the actual hit once, on release, without a second stop.
      if(this.queuedLaugh&&(m.ball.ticks||m.ball.skill!=='naiwa'||m.phase!=='play')){
        if(this.hit?.laugh&&m.ball.skill==='naiwa'&&m.phase==='play'){
          this.stop.age=0
          this.launchFeedback(this.queuedLaugh,this.hit)
        }
        this.queuedLaugh=undefined
      }
      const castMask=Number(!!m.players[0].cutIn)+2*Number(!!m.players[1].cutIn)
      if(laughReady!==canLaugh(m,m.players[1-m.last])||castMask!==this.castMask||m.events.length||m.players.some((p,i)=>status(p)!==effects[i])||phase!==m.phase||rally!==m.rally||quality!==m.ball.quality)this.report()
      this.castMask=castMask
      if(m.phase==='play'){
        this.trail.push({x:this.view.x(m.ball.x),y:m.ball.y})
        if(this.trail.length>16)this.trail.shift()
      } else this.trail.length=0
    }
    const c=this.screen.context,view=this.view
    const b=this.online?renderBall(m,this.timeLeft/REAL_STEP):m.ball
    c.clearRect(0,0,480,252)
    if(this.castMask)dimArena(c,m)
    stormScene(c,m,view,this.elapsed,this.reducedMotion.matches)
    for(const p of m.players){
      if(p.wave)soundwave(c,view.x(p.waveX),p.waveY,waveAge(p),p.waveSmash,this.reducedMotion.matches)
    }
    if(!this.reducedMotion.matches)for(const p of m.players){
      if(p.wave&&p.encore)encoreStaff(c,view.x(p.waveX),p.waveY,view.direction(p.facing),waveAge(p))
    }
    if(this.castMask)cutIn(c,m,view,this.reducedMotion.matches)
    net(c)
    const hit=this.queuedLaugh?undefined:this.hit
    const frozen=!!this.online?.state.freeze
    const age=hit?Math.max(0,this.elapsed-hit.t):Infinity
    if(hit)drawSonicBoom(c,hit,this.stop.age,age,this.reducedMotion.matches)
    if(hit&&m.phase==='play'&&!m.pending)drawLaunchRing(c,hit,b.ticks*STEP,this.reducedMotion.matches)
    const practice=this.practice
    if(practice){
      const lift=practice.profile.y-this.barrelY
      const step=Math.min(dt,60)*.18
      this.barrelY+=this.reducedMotion.matches||m.phase==='play'?lift:Math.max(-step,Math.min(step,lift))
      drawFeeder(c,practice,this.reducedMotion.matches,this.barrelY)
    }
    for(const p of m.players){
      if(practice&&p.side===1)continue
      const step=this.steps[p.side]
      const finished=m.phase==='point'||m.phase==='over'
      const remote=this.online&&p.side!==this.online.side
      const relay=m.phase==='play'&&m.last===p.side&&b.relay
      const warping=relay&&!b.smash
      const display=remote?this.remote.sample(p,dt/1000,warping||frozen||m.phase!=='play'||(m.last===p.side&&m.ball.ticks<10)):p
      const visible=step.afterPoint(view.player(display),this.elapsed,finished)
      const swing=!p.stun&&m.ball.skill!=='naiwa'&&hit&&hit.side===p.side&&age<.21&&!ending(hit.kind)
        ?{kind:hit.kind,toss:b.relay&&!b.smash,...this.contact,age,color:impactColor(hit)}:undefined
      const id=step.pose(visible,this.elapsed,swing,m)
      if(!warping&&!this.reducedMotion.matches)puff(c,step.dust.x,this.elapsed-step.dust.t,step.dust.small)
      const conceal=remote||this.partner&&p.side===1
      // The hand clears the racket even when this warp has no portrait.
      const actor=relay&&(warping||b.ticks<17)?{...visible,hand:''}:
        conceal&&p.hand?{...visible,hand:'?'}:visible
      const body=()=>drawPlayer(c,actor,id,this.elapsed,{
        celebrate:finished&&p.side===m.server,tag:!practice&&m.phase==='ready'&&!p.cutIn,
        hit:swing??step.followThrough,landing:step.landing,turnTime:warping&&p.height?(b.ticks-RELAY_TICKS)*STEP:step.turnTime,approach:step.approach,
        feet:step.feet,freeSwing:step.freeSwing,progress:step.progress,runEdge:step.runEdge,
        reduced:this.reducedMotion.matches
      })
      if(warping)drawWarp(c,visible,m.ball,view,this.reducedMotion.matches,body)
      else body()
      if(!finished&&!m.pending&&p.encore){
        // Clear the cut-in title first, unless the return is already in flight.
        if(p.cutIn*REAL_STEP>.10&&m.last===p.side)continue
        const hint=this.encoreHints[p.side]
        if(hint)encoreText(c,visible.x,visible.height,hint,canLaugh(m,p))
        else encoreMark(c,visible.x,visible.height,this.elapsed,null,this.reducedMotion.matches)
      }else if(!finished&&p.freeWave&&p.wave&&waveAge(p)<.24){
        encoreMark(c,visible.x,visible.height,this.elapsed,waveAge(p),this.reducedMotion.matches)
      }
    }
    shockFeedback(c,m,view,this.elapsed,this.reducedMotion.matches)
    const split=m.phase==='play'&&!m.pending&&b.skill==='magician'
    if(split){
      drawIllusions(c,m,view,hit,b)
    }else if(m.phase==='play') {
      oval(c,Math.round(view.x(b.x)),FLOOR,5,1,'#135961a0')
      if(b.judgment&&!m.pending)drawJudgment(c,flightTrail(b,b,view),b.ticks,this.reducedMotion.matches)
      else if(b.relay&&b.smash&&!m.pending)drawCardTrail(c,b,view,this.reducedMotion.matches)
      else if(hit&&!m.pending)drawTrail(c,this.online?flightTrail(b,b,view):this.trail,hit)
    }
    if(hit)drawImpact(c,hit,this.stop.age,this.reducedMotion.matches)
    const angle = m.phase==='ready' ? Math.PI/2-.52*view.direction(m.players[m.server].facing)
      : Math.atan2(b.vy,view.direction(b.vx))
    if(m.phase==='play'&&b.skill==='naiwa'&&!b.ticks){
      laughCue(c,view.x(b.x),b.y,waveAge(m.players[m.last]),b.smash,this.reducedMotion.matches)
    }
    const receiver=m.players[1-m.last]
    if(!split&&canLaugh(m,receiver)&&(!this.online||receiver.side===this.online.side)&&(!this.partner||!receiver.side)){
      c.save()
      c.strokeStyle=laughAttack(m.ball,receiver.facing)?'#ffdb58':'#7effee'
      c.lineWidth=1
      c.beginPath();c.arc(view.x(b.x),b.y,10,0,Math.PI*2);c.stroke();c.restore()
    }
    if(!split&&(!practice||m.phase==='play'))shuttle(c,view.x(b.x),b.y,angle,!!this.castMask||m.players.some(p=>p.wave>0))
    if(!practice)scoreboard(c,this.orderedPlayers)
  }
}
