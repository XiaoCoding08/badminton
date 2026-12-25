import {DUET,WAVE_TICKS,LAUGH_STOP,windUpLaugh,canLaugh} from '../characters/naiwa/skill.ts'
import {chargeLimit, FLOOR, WIN_SCORE, WARNING, KNOCK, SLOW, FLASH, STUN, CUT_IN_TICKS, Match, REAL_STEP, empty, type Input, type Side, type Event } from '../core/match.ts'
import {RELAY_TICKS} from '../characters/magician/cards.ts'
import {FIELD,SHOCK_TICKS,MAX_SHOCK,RADIUS,JUDGMENT_RADIUS} from '../characters/storm/skill.ts'
import {contactTicks,strikeFor} from '../core/impact.ts'
import {isHero, type Lineup} from '../characters/registry.ts'

// Network compensation is measured in wall time, independent of game speed.
const WINDOW = Math.round((1/12)/REAL_STEP)
const SNAPSHOT_INTERVAL = 4
const PREDICTION_LIMIT = Math.round(.125/REAL_STEP)
const REPLAY_LIMIT = Math.round(.15/REAL_STEP)
type Command = {type:'input', game:number, round:number, seq:number, tick:number, input:Input}
type Snapshot = {type:'state', game:number, tick:number, ack:number, state:OnlineState,rewinds?:number}
export type Packet = Command | Snapshot
type Frame = {tick:number, state:OnlineState, local:Input, remote:Input, update?:Input}
type Send = (packet:Packet, reliable:boolean)=>void

// Network ticks keep running through contact. The frozen world and the
// inputs waiting for release belong to the snapshot, including during rewind.
type Freeze={left:number,inputs:[Input,Input]}
class OnlineState extends Match {
  freeze:Freeze|null=null

  direction(side:Side){
    return this.freeze?.inputs[side].dir??this.players[side].run
  }
  override step(inputs:Input[]){
    const hold=this.freeze
    if(hold){
      inputs=[merge(hold.inputs[0],inputs[0]),merge(hold.inputs[1],inputs[1])]
      if(hold.left>0){
        this.events.length=0
        if(this.ball.skill==='naiwa')windUpLaugh(this.players[this.last])
        this.freeze={left:hold.left-1,inputs:[inputs[0],inputs[1]]}
        return
      }
      this.freeze=null
    }
    super.step(inputs)
    for(const event of this.events){
      const kind=strikeFor(event,this)
      if(!kind)continue
      const left=contactTicks(kind,this.players[this.last].hero==='engineer',this.ball.skill==='engineer',this.ball.skill==='naiwa')
      if(left)this.freeze={left,inputs:[{dir:inputs[0].dir},{dir:inputs[1].dir}]}
    }
  }
}

function copy(m: OnlineState) {
  // Explicit fields also keep remote properties out of the Match prototype.
  const next = new OnlineState(m.server,undefined,m.stormSeed)
  if(m.freeze){
    const {left,inputs}=m.freeze
    next.freeze={left,inputs:[{...inputs[0]},{...inputs[1]}]}
  }
  next.players = m.players.map(p=>({...p}))
  next.zones=m.zones.map(z=>({...z}))
  next.ball = {...m.ball,path:m.ball.path&&{...m.ball.path}}
  next.last = m.last
  next.phase = m.phase
  next.rally = m.rally
  next.best = m.best
  next.reason = m.reason
  next.delay = m.delay
  next.pending = m.pending && {...m.pending}
  next.confirmAfter = WINDOW
  return next
}
function round(m: Match) { return m.players[0].points + m.players[1].points }
function ticks(value:number,max:number){return Number.isInteger(value)&&value>=0&&value<=max}
function validState(m:OnlineState) {
  if(!m || !Array.isArray(m.players) || m.players.length!==2 || !m.ball) return false
  if(m.freeze!==null&&(!m.freeze||m.phase!=='play'||m.pending||m.ball.ticks!==0||
    !ticks(m.freeze.left,m.ball.skill==='naiwa'?LAUGH_STOP:12)||!Array.isArray(m.freeze.inputs)||m.freeze.inputs.length!==2||
    !m.freeze.inputs.every(validInput)))return false
  if(!ticks(m.stormSeed,0xffffffff))return false
  if(![0,1].includes(m.server)||![0,1].includes(m.last)||!['play','ready','point','over'].includes(m.phase))return false
  if(!['','出界','落地','下网'].includes(m.reason)||![m.best,m.rally].every(Number.isSafeInteger))return false
  if(!['normal','perfect','weak','low','placed'].includes(m.ball.quality))return false
  if(m.ball.defence!=null && (m.ball.smash || !['clear','drop'].includes(m.ball.defence)))return false
  if(!Array.isArray(m.zones)||m.zones.length>6||!m.zones.every(z=>z&&
    ticks(z.target,1)&&Number.isFinite(z.x)&&z.x>=24&&z.x<=456&&
    ticks(z.left+FLASH,WARNING+FLASH)&&Number.isSafeInteger(z.id)&&
    (z.radius===RADIUS||z.radius===JUDGMENT_RADIUS)&&(z.hit===undefined||typeof z.hit==='boolean')))return false
  if(m.ball.skill!==null&&!isHero(m.ball.skill))return false
  if(!ticks(m.ball.ticks,1200)||!Number.isFinite(m.ball.duration)||m.ball.duration<0||m.ball.duration>5)return false
  if(typeof m.ball.blackGold!=='boolean'||(m.ball.blackGold&&!m.ball.relay))return false
  if(typeof m.ball.relay!=='boolean'||m.ball.relay&&(
    m.players[m.last]?.hero!=='magician'||m.ball.skill!==null||m.ball.drop||m.ball.defence||
    m.ball.quality!=='normal'||(m.ball.smash?!m.ball.path:m.ball.ticks>=RELAY_TICKS)))return false
  const path=m.ball.path
  if(path!=null&&(!m.ball.smash||!(m.ball.duration>0)||!(m.ball.drag>0)||
    !Number.isFinite(path.startY)||path.startY<0||path.startY>FLOOR-3||
    !Number.isFinite(path.reduction)||path.reduction<0||path.reduction>1))return false
  if(typeof m.ball.judgment!=='boolean'||m.ball.judgment&&
    (m.ball.skill!=='storm'||m.ball.smash!==true||m.ball.quality!=='perfect'))return false
  if(m.ball.skill==='naiwa'&&(m.players[m.last]?.hero!=='naiwa'||m.ball.drop||m.ball.defence||
    m.ball.quality!==(m.ball.smash?'normal':'placed')||!!path!==m.ball.smash))return false
  if(m.ball.skill==='engineer'&&m.ball.smash!==true)return false
  if(typeof m.ball.followUp!=='boolean'||m.ball.followUp&&
    (m.ball.skill!=='engineer'||m.ball.quality!=='perfect'))return false
  if(m.ball.skill==='magician'&&(m.ball.smash||m.ball.duration<.1||m.ball.drag<.1||m.ball.drag>5||!m.ball.vx))return false
  if(![m.ball.x,m.ball.y,m.ball.vx,m.ball.vy,m.ball.drag,m.ball.gravity,m.delay].every(Number.isFinite))return false
  return m.players.every((p,i)=>p && p.side===i && p.facing===(i?-1:1) &&
    (p.hero===undefined||isHero(p.hero)) && ticks(p.rage,chargeLimit(p))&&
    (p.hero==='magician'?['','N','J','B'].includes(p.hand)&&(p.hand!==''||p.rage<chargeLimit(p)):p.hand==='')&&
    ticks(p.duetNotes,p.hero==='naiwa'?DUET:0)&&ticks(p.wave,p.hero==='naiwa'?WAVE_TICKS:0)&&
    typeof p.encore==='boolean'&&(!p.encore||p.hero==='naiwa'&&m.phase==='play'&&
      !p.duetNotes&&!p.freeWave&&(p.side!==m.last||m.ball.skill==='naiwa'&&p.waveSmash===m.ball.smash))&&
    typeof p.freeWave==='boolean'&&(!p.freeWave||p.hero==='naiwa')&&
    typeof p.waveSmash==='boolean'&&Number.isFinite(p.waveX)&&p.waveX>=0&&p.waveX<=480&&
    Number.isFinite(p.waveY)&&p.waveY>=0&&p.waveY<=FLOOR&&
    ticks(p.jokers,p.hero==='magician'?2:0)&&
    ticks(p.misses,4)&&ticks(p.draws,0xffffffff)&&ticks(p.knock,KNOCK)&&ticks(p.slow,SLOW)&&ticks(p.stun,STUN)&&ticks(p.cutIn,CUT_IN_TICKS) &&
    typeof p.pursuit==='boolean'&&(!p.pursuit||p.hero==='engineer'&&p.side!==m.last&&m.phase==='play')&&
    ticks(p.field,FIELD)&&typeof p.judgmentReady==='boolean'&&(!p.judgmentReady||p.field>0)&&
    (!p.field||p.hero==='storm'&&p.rage===0)&&[-1,0,1].includes(p.lastLane)&&
    ticks(p.shockTicks,SHOCK_TICKS)&&ticks(p.shockStacks,MAX_SHOCK)&&(p.shockTicks===0)===(p.shockStacks===0)&&
    Number.isInteger(p.points) && p.points>=0 && p.points<=WIN_SCORE &&
    [p.run,p.vy,p.height,p.x,p.angle,p.swing,p.buffer,p.recovery].every(Number.isFinite) &&
    p.x>=0 && p.x<=480 && p.height>=0 && p.height<=100)
}
function validInput(i:Input) {
  return i && [-1,0,1].includes(i.dir) && (!i.jump||i.jump===true) && (i.ultimate===undefined||typeof i.ultimate==='boolean') &&
    (i.shot===undefined || i.shot==='clear' || i.shot==='drop')
}
function merge(old:Input|undefined, input:Input):Input {
  return {dir:input.dir,ultimate:old?.ultimate||input.ultimate,jump:old?.jump||input.jump,shot:old?.shot||input.shot}
}

// The host owns scoring. The guest predicts locally, then replays actions
// newer than the last host acknowledgement on top of each fresh snapshot.
export class OnlineMatch {
  state:OnlineState
  tick=0
  rtt=0
  // Cumulative host work, outside replayable state. One rewind may replay many ticks.
  rewinds?:number
  readonly side:Side
  readonly game:number
  private send: Send
  private history: Frame[]=[]
  private commands: Command[]=[]
  private seq=0
  private ack=0
  private lastInputTick=-1
  private lastDir=0
  private latest?:Snapshot
  private lastSnapshot=-1
  private deferredAt?:number
  private aligned=false
  private drift=0

  constructor(side:Side,game:number,send:Send,lineup?:Lineup,stormSeed?:number) {
    this.side=side
    if(side===0)this.rewinds=0
    this.game=game
    this.send=send
    this.state=new OnlineState(game%2 as Side,lineup,stormSeed)
    this.state.confirmAfter=WINDOW
  }
  receive(p:Packet) {
    if(!p || p.game!==this.game || !Number.isSafeInteger(p.tick) || p.tick<0)return
    if(this.side===0 && p.type==='input' && validInput(p.input) &&
       Number.isSafeInteger(p.seq) && p.seq>this.seq && this.commands.length<100) {
      this.seq=p.seq
      this.commands.push(p)
    }
    if(this.side===1 && p.type==='state' && p.tick>this.lastSnapshot &&
       Number.isSafeInteger(p.ack) && validState(p.state)) {
      this.lastSnapshot=p.tick
      if(p.rewinds!==undefined&&Number.isSafeInteger(p.rewinds)&&p.rewinds>=(this.rewinds??0)&&p.rewinds<=p.tick)
        this.rewinds=p.rewinds
      // A pre-ack snapshot that has passed an input cannot replay it at its
      // original tick. Re-hitting a later ball can change even the shot type.
      // Wait at most one host rewind window. Never defer a score or a new round.
      const pending=round(p.state)===round(this.state)&&this.commands.some(cmd=>
        cmd.seq>p.ack&&cmd.round===round(p.state)&&cmd.tick<p.tick&&p.tick-cmd.tick<=WINDOW&&
        (cmd.input.shot||cmd.input.jump||cmd.input.ultimate||cmd.input.dir!==(p.state.freeze?.inputs[1].dir??p.state.players[1].run)))
      if(pending){
        this.deferredAt??=p.tick
        // Rapid direction changes must not starve authoritative updates.
        if(p.tick-this.deferredAt<WINDOW)return
      }
      this.deferredAt=undefined
      this.latest=p
    }
  }
  private host(local:Input) {
    const frame:Frame = {tick:this.tick,state:copy(this.state),local:{...local},remote:empty()}
    this.history.push(frame)
    if(this.history.length>WINDOW+1)this.history.shift()
    let from=this.history.length-1
    for(const cmd of this.commands){
      this.ack=cmd.seq
      if(cmd.round!==round(this.state))continue
      const tick=Math.min(this.tick,Math.max(cmd.tick,this.lastInputTick,this.history[0].tick))
      const index=tick-this.history[0].tick
      const past=this.history[index]
      if(round(past.state)!==cmd.round)continue
      past.update=merge(past.update,cmd.input)
      this.lastInputTick=tick
      from=Math.min(from,index)
    }
    this.commands.length=0
    const rewind=from<this.history.length-1
    if(rewind){
      this.rewinds=(this.rewinds??0)+1
      this.state=copy(this.history[from].state)
    }
    // All directions persist until changed. Jump and shot are single-step edges.
    for(let i=from;i<this.history.length;i++) {
      const f=this.history[i]
      if(i>from)f.state=copy(this.state)
      f.remote=f.update ?? {dir:this.state.direction(1)}
      this.state.step([f.local,f.remote])
    }
    this.tick++
    const critical=rewind || frame.state.freeze?.left===1 || this.state.events.length>0 || frame.state.phase!==this.state.phase
    if(critical || this.tick%SNAPSHOT_INTERVAL===0){
      this.send({type:'state',game:this.game,tick:this.tick,ack:this.ack,state:copy(this.state),rewinds:this.rewinds},critical)
    }
  }
  private predictionTarget(tick:number){
    const lead=Math.min(PREDICTION_LIMIT,Math.round(this.rtt/2000/REAL_STEP))
    const target=tick+lead
    const error=target-this.tick
    // Packet arrival times oscillate around the actual host clock. Keep the
    // local clock running between packets; only follow sustained drift.
    if(!this.aligned||!lead||Math.abs(error)>WINDOW){
      this.aligned=lead>0
      this.drift=0
      return target
    }
    this.drift+=(error-this.drift)/8
    // Avoid inserting or skipping a step mid-smash for drift smaller than
    // one regular (four tick) snapshot interval.
    const threshold=this.state.phase==='play'&&this.state.ball.smash?SNAPSHOT_INTERVAL:1.5
    const adjust=Math.abs(this.drift)>=threshold?Math.sign(this.drift):0
    this.drift-=adjust
    return Math.max(tick,Math.min(tick+PREDICTION_LIMIT,this.tick+adjust))
  }
  private predict(local:Input) {
    if(this.latest) {
      const s=this.latest
      this.latest=undefined
      let target=this.predictionTarget(s.tick)
      // On the first eligible frame a clock correction can move L back
      // across the net. Replay to the displayed tick and recheck in Match.
      if(local.ultimate && target<this.tick && this.tick-s.tick<=REPLAY_LIMIT &&
         round(s.state)===round(this.state) && s.state.rally===this.state.rally &&
         canLaugh(this.state,this.state.players[1]))target=this.tick
      this.state=copy(s.state)
      this.commands=this.commands.filter(c=>c.seq>s.ack && c.round===round(this.state))
      this.tick=s.tick
      let i=0
      while(this.tick<target || i<this.commands.length && this.tick<s.tick+REPLAY_LIMIT) {
        let input:Input={dir:this.state.direction(1)}
        while(i<this.commands.length && this.commands[i].tick<=this.tick)
          input=merge(input,this.commands[i++].input)
        this.predictStep(input)
      }
    }
    if(local.dir!==this.lastDir || local.jump || local.ultimate || local.shot || this.tick%12===0){
      const cmd:Command={type:'input',seq:++this.seq,game:this.game,round:round(this.state),
        tick:this.tick,input:{...local}}
      this.lastDir=local.dir
      this.commands.push(cmd)
      if(this.commands.length>100)this.commands.shift()
      this.send(cmd,true)
    }
    this.predictStep(local)
  }
  private predictStep(local:Input){
    // Only a host snapshot can commit the result on the guest.
    if(!this.state.pending)this.state.step([{dir:this.state.direction(0)},local])
    this.tick++
  }
  step(local:Input) {
    const before=this.state
    const phase=before.phase, rally=before.rally, height=before.players.map(p=>p.height)
    const tossing=before.ball.relay&&!before.ball.smash
    const previous=before.players.map(p=>({rage:p.rage,cutIn:p.cutIn,field:p.field}))
    const struck=before.zones.filter(z=>z.left<=0).map(z=>z.id)
    if(this.side===0)this.host(local)
    else this.predict(local)
    const m=this.state
    // Generate sound and animation once from visible transitions, never from replay.
    const events:Event[]=[]
    if(m.phase!==phase && (m.phase==='point'||m.phase==='over'))events.push(m.phase==='over'?'win':'point')
    if(m.phase==='play' && (m.rally>rally||tossing&&m.ball.relay&&m.ball.smash)){
      events.push(m.rally===1?'serve':m.ball.smash?'smash':m.ball.drop?'drop':'clear')
    }
    if(m.players.some((p,i)=>height[i]===0&&p.height>0&&!(m.ball.relay&&m.last===i)))events.push('jump')
    if(m.players.some((p,i)=>p.field&&!previous[i].field))events.push('field')
    if(m.players.some((p,i)=>p.cutIn&&!previous[i].cutIn))events.push('awaken')
    if(m.players.some((p,i)=>p.rage===chargeLimit(p)&&previous[i].rage<p.rage))events.push('charged')
    for(const z of m.zones)if(z.left<=0&&!struck.includes(z.id))events.push(z.hit?'shock':'strike')
    m.events=events
    return m
  }
}
