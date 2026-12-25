import {smashPath,smashSample} from './smash.ts'
import {empty,FLOOR,Match,SMASH_DECAY,STEP,type Input,type Side} from './match.ts'
import type {Lineup} from '../characters/registry.ts'

export const feeds={clear:'高远球',drop:'网前球',smash:'杀球',random:'随机'}
export const speeds={slow:'慢速',normal:'标准',fast:'快速'}
export type Settings={feed:keyof typeof feeds,speed:keyof typeof speeds}
type Feed=Exclude<Settings['feed'],'random'>
const profiles={
  clear:{target:100,y:150,time:1.42,drag:.65,lift:486},
  drop:{target:204,y:150,time:.97,drag:2.4,lift:137},
  smash:{target:106,y:108,time:.67,drag:SMASH_DECAY.normal/.67,lift:38}
}
const power={slow:.8,normal:1,fast:1.18}
export const muzzleX=348, machineX=muzzleX+34*2/3

// Keep normal movement, contact windows and returns. Only the machine's
// launch and the end of a rally differ from a match.
export class Practice extends Match {
  readonly settings:Settings
  private next:Feed='clear'
  private wait=1.55
  total=0
  good=0
  streak=0
  record=0
  result=''

  constructor(lineup:Lineup,settings:Settings){
    super(1,lineup)
    this.players[1].x=machineX
    this.settings={...settings}
    this.delay=this.wait
    this.queue()
  }

  get feed(){return this.next}
  get profile(){return profiles[this.next]}
  get loaded(){return this.phase==='ready'?1-this.delay/this.wait:0}

  private queue(){
    const {feed}=this.settings
    const mix:Feed[]=['clear','drop','smash']
    this.next=feed==='random'?mix[Math.floor(Math.random()*mix.length)]:feed
  }

  configure(settings:Settings){
    const changed=this.settings.feed!==settings.feed
    Object.assign(this.settings,settings)
    if(changed&&this.phase==='ready')this.queue()
  }

  private fire(){
    const {target,y,time,drag,lift}=this.profile
    const rate=power[this.settings.speed]
    const duration=time/rate
    // Scaling drag and gravity with the clock keeps each landing spot fixed.
    Object.assign(this.ball,{
      x:muzzleX,y,duration,drag:drag*rate,gravity:2*lift/duration**2,
      vx:(target-muzzleX)*drag*rate/-Math.expm1(-drag*time),
      vy:(FLOOR-3-y-lift)/duration,ticks:0,relay:false,blackGold:false,skill:null,judgment:false,followUp:false,quality:'normal',defence:null,
      path:this.next==='smash'?smashPath(muzzleX,y,target-muzzleX,drag*time,lift,'normal'):null,
      smash:this.next==='smash',drop:this.next==='drop'
    })
    const b=this.ball
    if(b.path)b.vy=smashSample(b.path,b.drag,duration,b.gravity,0).vy
    this.last=1
    this.rally=1
    this.phase='play'
    this.events.push('serve')
  }

  protected override point(winner:Side,reason:string){
    this.total++
    if(winner===0){
      this.good++
      this.record=Math.max(this.record,++this.streak)
      this.result='回球成功'
    }else{
      // The next feed stands in for the opponent’s return. A miss ends it.
      this.players[0].encore=false
      this.streak=0
      this.players[0].lastLane=0
      this.result=this.last===1?'漏接':reason
    }
    // A fast smash can land before the lightning. Let its warning finish
    // through reload, but discard threats from a failed return.
    if(winner!==0)this.zones=[]
    this.reason=reason
    this.events.push('point')
    this.rally=0
    this.phase='ready'
    this.delay=this.wait=.78/power[this.settings.speed]
    this.queue()
  }

  // Machine feeds stand in for rally shots, including the first feed.
  override isReceivingServe(){return false}

  // One continuous session, including reloads. Only the human has inputs.
  protected override canStartField(){return true}

  override step(inputs:Input[]){
    const loading=this.phase==='ready'
    super.step([inputs[0],empty()])
    if(loading&&(this.delay-=STEP)<=0)this.fire()
  }
}
