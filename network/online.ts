import { FLOOR, WIN_SCORE, WARNING, KNOCK, SLOW, FLASH, STUN, CUT_IN_TICKS, Match, REAL_STEP, empty, type Input, type Side, type Event } from '../core/match.ts'
import {isHero, type Lineup} from '../characters/registry.ts'

// Network compensation is measured in wall time, independent of game speed.
const WINDOW = Math.round((1/12)/REAL_STEP)
const PREDICTION_LIMIT = Math.round(.125/REAL_STEP)
const REPLAY_LIMIT = Math.round(.15/REAL_STEP)
type Command = {type:'input', game:number, round:number, seq:number, tick:number, input:Input}
type Snapshot = {type:'state', game:number, tick:number, ack:number, state:Match}
export type Packet = Command | Snapshot
type Frame = {tick:number, state:Match, local:Input, remote:Input, update?:Input}
type Send = (packet:Packet, reliable:boolean)=>void

function copy(m: Match) {
  // Explicit fields also keep remote properties out of the Match prototype.
  const next = new Match(m.server,undefined,m.stormSeed)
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
function validState(m:Match) {
  if(!m || !Array.isArray(m.players) || m.players.length!==2 || !m.ball) return false
  if(!ticks(m.stormSeed,0xffffffff))return false
  if(![0,1].includes(m.server)||![0,1].includes(m.last)||!['play','ready','point','over'].includes(m.phase))return false
  if(!['','出界','落地','下网'].includes(m.reason)||![m.best,m.rally].every(Number.isSafeInteger))return false
  if(!['normal','perfect','weak','low','placed'].includes(m.ball.quality))return false
  if(!Array.isArray(m.zones)||m.zones.length>6||!m.zones.every(z=>z&&
    ticks(z.target,1)&&Number.isFinite(z.x)&&z.x>=24&&z.x<=456&&
    ticks(z.left+FLASH,WARNING+FLASH)&&Number.isSafeInteger(z.id)&&
    (z.quick===undefined||typeof z.quick==='boolean')&&(z.hit===undefined||typeof z.hit==='boolean')))return false
  if(m.ball.skill!==null&&!isHero(m.ball.skill))return false
  if(!ticks(m.ball.ticks,1200)||!Number.isFinite(m.ball.duration)||m.ball.duration<0||m.ball.duration>5)return false
  const path=m.ball.path
  if(path!=null&&(!m.ball.smash||!(m.ball.duration>0)||!(m.ball.drag>0)||
    !Number.isFinite(path.startY)||path.startY<0||path.startY>FLOOR-3||
    !Number.isFinite(path.reduction)||path.reduction<0||path.reduction>1))return false
  if(m.ball.skill==='engineer'&&m.ball.smash!==true)return false
  if(m.ball.skill==='magician'&&(m.ball.duration<.1||m.ball.drag<.1||m.ball.drag>5||!m.ball.vx))return false
  if(![m.ball.x,m.ball.y,m.ball.vx,m.ball.vy,m.ball.drag,m.ball.gravity,m.delay].every(Number.isFinite))return false
  return m.players.every((p,i)=>p && p.side===i && p.facing===(i?-1:1) &&
    (p.hero===undefined||isHero(p.hero)) && ticks(p.rage,100)&&ticks(p.charges,3)&&ticks(p.knock,KNOCK)&&ticks(p.slow,SLOW)&&ticks(p.stun,STUN)&&ticks(p.cutIn,CUT_IN_TICKS) &&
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
  state:Match
  tick=0
  rtt=0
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

  constructor(side:Side,game:number,send:Send,lineup?:Lineup,stormSeed?:number) {
    this.side=side
    this.game=game
    this.send=send
    this.state=new Match(game%2 as Side,lineup,stormSeed)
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
      // A pre-ack snapshot can already be past the guest's cast. Replaying
      // L + shot on that newer ball would produce a different trajectory.
      // Keep predicting until the host rewinds, at most one rollback window.
      const pendingCast=this.commands.some(cmd=>cmd.seq>p.ack&&cmd.input.ultimate&&
        cmd.round===round(p.state)&&cmd.tick<p.tick&&p.tick-cmd.tick<=WINDOW)
      if(!pendingCast)this.latest=p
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
    if(rewind)this.state=copy(this.history[from].state)
    // All directions persist until changed. Jump and shot are single-step edges.
    for(let i=from;i<this.history.length;i++) {
      const f=this.history[i]
      if(i>from)f.state=copy(this.state)
      f.remote=f.update ?? {dir:this.state.players[1].run}
      this.state.step([f.local,f.remote])
    }
    this.tick++
    const critical=rewind || this.state.events.length>0 || frame.state.phase!==this.state.phase
    if(critical || this.tick%4===0){
      this.send({type:'state',game:this.game,tick:this.tick,ack:this.ack,state:copy(this.state)},critical)
    }
  }
  private predict(local:Input) {
    if(this.latest) {
      const s=this.latest
      this.latest=undefined
      this.state=copy(s.state)
      this.commands=this.commands.filter(c=>c.seq>s.ack && c.round===round(this.state))
      this.tick=s.tick
      const target=s.tick+Math.min(PREDICTION_LIMIT,Math.round(this.rtt/2000/REAL_STEP))
      let i=0
      while(this.tick<target || i<this.commands.length && this.tick<s.tick+REPLAY_LIMIT) {
        let input:Input={dir:this.state.players[1].run}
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
    if(!this.state.pending)this.state.step([{dir:this.state.players[0].run},local])
    this.tick++
  }
  step(local:Input) {
    const before=this.state
    const phase=before.phase, rally=before.rally, height=before.players.map(p=>p.height)
    const previous=before.players.map(p=>({rage:p.rage,cutIn:p.cutIn}))
    const struck=before.zones.filter(z=>z.left<=0).map(z=>z.id)
    if(this.side===0)this.host(local)
    else this.predict(local)
    const m=this.state
    // Generate sound and animation once from visible transitions, never from replay.
    const events:Event[]=[]
    if(m.phase!==phase && (m.phase==='point'||m.phase==='over'))events.push(m.phase==='over'?'win':'point')
    if(m.phase==='play' && m.rally>rally){
      events.push(m.rally===1?'serve':m.ball.smash?'smash':m.ball.drop?'drop':'clear')
    }
    if(m.players.some((p,i)=>height[i]===0&&p.height>0))events.push('jump')
    if(m.players.some((p,i)=>p.cutIn&&!previous[i].cutIn))events.push('awaken')
    if(m.players.some((p,i)=>p.rage===100&&previous[i].rage<100))events.push('charged')
    for(const z of m.zones)if(z.left<=0&&!struck.includes(z.id))events.push(z.hit?'shock':'strike')
    m.events=events
    return m
  }
}
