import {OnlineMatch} from '../shared/online'
import Phaser from 'phaser'
import {Match, STEP, REAL_STEP, FLOOR, TAPE, NET, empty, type Input, type Side, type Event} from '../shared/match'
import {ink, box, label, oval, line, type Ctx} from './pixels'
import {drawPlayer, preparePlayers, prepareEngineerSprites, prepareMagicianSprites, shuttle} from './players'
import {Footwork} from './footwork'
import idleArt from '../motion/storm-emperor-idle-v3.png?inline'
import playerSheet from '../motion/storm-emperor-sheet-v2.png?inline'
import {Partner, type Level} from '../shared/partner'
import {Practice,type Settings} from '../shared/practice'
import {drawFeeder} from './machine'
import {beach} from './beach'
import {arena} from './arena'
import {views} from './perspective'
import {illusionOpacity,illusions} from '../shared/illusion'
import {stormScene,shockFeedback} from './storm'
import {cutIn} from './ultimate'
import type {Lineup} from '../shared/roster'
import {drawImpact,drawTrail,ending,heavy,impactColor,puff,strikeFor,type Impact,type Strike} from './impact'

const mechSheets=import.meta.glob<string>('./assets/engineer-{dash,stride,spring,rise,coil,snap,strike,wrap,brake,land,brace,pivot,power,carry,reset,scoop,reach,save,aim,turn,elbow}.webp',
  {eager:true,query:'?inline',import:'default'})
const machines=Object.entries(mechSheets).map(([path,url])=>[path.slice(path.lastIndexOf('-')+1,-5),url])
const status=(p:Match['players'][number])=>p.stun?'stun':p.knock?'knock':p.slow?'slow':''

const mageSheets=import.meta.glob<string>('./assets/magician-{guard,run,takeoff,landing,shots,stride,saves,block,aim,float,uncoil,accelerate,scissor,wrap,descent,recover,plant,whip,brush,recenter,flick}.webp',
  {eager:true,query:'?inline',import:'default'})
const sheets=Object.entries(mageSheets).map(([path,url])=>[path.slice(path.lastIndexOf('-')+1,-5),url])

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
  frozen=false
  report:()=>void=()=>{}
  playEffect:(name:Event,impact?:Impact)=>void=()=>{}
  private screen!: Phaser.Textures.CanvasTexture
  private steps=[new Footwork(),new Footwork()]
  private timeLeft=0
  private elapsed=0
  private trail:{x:number,y:number}[]=[]
  private hit?:Impact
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
  private loadingFailed=false
  preload(){
    const status=document.getElementById('loading')!
    this.load.on('progress',(value:number)=>{
      if(!this.loadingFailed)status.textContent='正在加载角色 · '+Math.round(value*100)+'%'
    })
    this.load.on('loaderror',()=>{
      this.loadingFailed=true
      status.textContent='资源加载失败，请刷新页面重试'
    })
    this.load.image('storm-poses',playerSheet)
    this.load.image('storm-idle',idleArt)
    for(const [name,url] of machines)this.load.image('mech-'+name,url)
    for(const [name,url] of sheets)this.load.image('mage-'+name,url)
  }
  create(){
    if(this.loadingFailed)return
    preparePlayers(this.textures.get('storm-poses').getSourceImage() as HTMLImageElement,
      this.textures.get('storm-idle').getSourceImage() as HTMLImageElement)
    prepareEngineerSprites(Object.fromEntries(machines.map(([name])=>
      [name,this.textures.get('mech-'+name).getSourceImage() as HTMLImageElement])))
    prepareMagicianSprites(Object.fromEntries(sheets.map(([name])=>
      [name,this.textures.get('mage-'+name).getSourceImage() as HTMLImageElement])))
    this.textures.addCanvas('arena',arena())
    this.textures.addCanvas('beach',beach())
    this.backdrop=this.add.image(0,0,this.venue).setOrigin(0).setScale(DETAIL)
    this.screen=this.textures.createCanvas('action',480*DETAIL,252*DETAIL)!
    this.screen.context.scale(DETAIL,DETAIL)
    this.screen.context.imageSmoothingEnabled=false
    this.add.image(0,0,'action').setOrigin(0)
    document.getElementById('loading')!.hidden=true
    this.report()
  }
  clearKeys(){ this.inputs=[empty(),empty()] }
  restart(first:Side, level: Level | null = this.partner?.level ?? null,practice?:Settings){
    this.partner = level ? new Partner(level) : null
    this.match=this.online?.state ?? (practice?new Practice(this.lineup,practice):new Match(first,this.lineup))
    if(this.practice)this.barrelY=this.practice.profile.y
    if(!this.online&&!practice&&this.fullRage)for(const p of this.match.players)p.rage=100
    this.clearKeys()
    this.steps=[new Footwork(),new Footwork()]
    this.trail=[]
    this.hit=undefined
    this.lastCue=''
    this.castMask=0
    this.frozen=false
    this.report()
  }
  private impact(e:Event,kind:Strike){
    const m=this.match,b=m.ball
    // Prediction can replay the same return. Only cue it once.
    const key=[m.players[0].points,m.players[1].points,m.rally,ending(kind)].join('/')
    if(key===this.lastCue)return
    this.lastCue=key
    this.trail.length=0
    // Remote snapshots may already be several ticks into the new flight.
    // Reconstruct the contact using the same deceleration as the simulation.
    const swing=m.players[m.last].swing
    const age=this.online&&!ending(kind)&&swing>0?Math.max(0,.21-swing):0
    const x=b.x-b.vx*(b.drag?Math.expm1(b.drag*age)/b.drag:age)
    const y=b.y-b.vy*age+b.gravity*age*age/2
    const striker=m.players[m.last]
    this.contact={ahead:(x-striker.x)*striker.facing,height:FLOOR-striker.height-y}
    const vx=this.view.direction(b.vx*Math.exp(b.drag*age))
    this.hit={kind,side:m.last,x:this.view.x(x),y,t:this.elapsed-age,palm:striker.hero==='engineer',
      direction:Math.atan2(b.vy-b.gravity*age,vx),powered:!!b.skill&&!ending(kind),
      overdrive:b.skill==='engineer'&&!ending(kind),recoil:!!striker.knock&&!ending(kind)}
    this.playEffect(e,this.hit)
    if(!ending(kind))this.trail.push({x:this.hit.x,y})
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
      const phase=m.phase,rally=m.rally,quality=m.ball.quality
      const effects=m.players.map(status)
      if(this.partner)this.inputs[1]=this.partner.input(m)
      if(this.online)m=this.match=this.online.step(this.inputs[0])
      else m.step(this.inputs)
      if(!m.timeStop)this.elapsed+=STEP
      for(const input of this.inputs){input.jump=input.ultimate=false;input.shot=undefined}
      for(const e of m.events){
        if(e==='shock'&&!this.reducedMotion.matches)this.cameras.main.shake(126,.007)
        const kind=strikeFor(e,m)
        if(kind)this.impact(e,kind)
        else this.playEffect(e)
      }
      const castMask=Number(!!m.players[0].transform)+2*Number(!!m.players[1].transform)
      if(castMask!==this.castMask||m.events.length||m.players.some((p,i)=>status(p)!==effects[i])||phase!==m.phase||rally!==m.rally||quality!==m.ball.quality)this.report()
      this.castMask=castMask
      if(m.timeStop)continue
      if(m.phase==='play'){
        this.trail.push({x:this.view.x(m.ball.x),y:m.ball.y})
        if(this.trail.length>16)this.trail.shift()
      } else this.trail.length=0
    }
    const c=this.screen.context,b=m.ball,view=this.view
    c.clearRect(0,0,480,252)
    stormScene(c,m,view,this.elapsed)
    if(m.timeStop)cutIn(c,m,view,this.reducedMotion.matches)
    net(c)
    const hit=this.hit
    const age=hit?this.elapsed-hit.t:Infinity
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
      const visible=step.afterPoint(view.player(p),this.elapsed,finished)
      const swing=!p.stun&&hit&&hit.side===p.side&&age<.21&&!ending(hit.kind)
        ?{kind:hit.kind,...this.contact,age,color:impactColor(hit)}:undefined
      const id=step.pose(visible,this.elapsed,swing,m)
      if(!this.reducedMotion.matches)puff(c,step.dust.x,this.elapsed-step.dust.t,step.dust.small)
      drawPlayer(c,visible,id,this.elapsed,{
        celebrate:finished&&p.side===m.server,tag:!practice&&m.phase==='ready'&&!p.transform,
        hit:swing??step.followThrough,landing:step.landing,turnTime:step.turnTime,
        feet:step.feet,freeSwing:step.freeSwing,progress:step.progress,
        reduced:this.reducedMotion.matches
      })
    }
    shockFeedback(c,m,view,this.elapsed,this.reducedMotion.matches)
    const split=m.phase==='play'&&!m.pending&&b.skill==='magician'
    if(split){
      const fade=illusionOpacity(b)
      for(const ball of fade?[...illusions(b),b]:[b]){
        c.save()
        c.globalAlpha=ball===b?1:fade
        oval(c,Math.round(view.x(ball.x)),FLOOR,5,1,'#135961a0')
        if(hit){
          const path=[]
          for(let i=Math.min(15,b.ticks);i>=0;i--){
            const dt=i*STEP
            path.push({x:view.x(ball.x-ball.vx*Math.expm1(ball.drag*dt)/ball.drag),
              y:ball.y-ball.vy*dt+ball.gravity*dt*dt/2})
          }
          drawTrail(c,path,hit)
        }
        shuttle(c,view.x(ball.x),ball.y,Math.atan2(ball.vy,view.direction(ball.vx)),!!m.timeStop)
        c.restore()
      }
    }else if(m.phase==='play') {
      oval(c,Math.round(view.x(b.x)),FLOOR,5,1,'#135961a0')
      if(hit)drawTrail(c,this.trail,hit)
    }
    if(hit)drawImpact(c,hit,age,this.reducedMotion.matches)
    const angle = m.phase==='ready' ? Math.PI/2-.52*view.direction(m.players[m.server].facing)
      : Math.atan2(b.vy,view.direction(b.vx))
    if(!split&&(!practice||m.phase==='play'))shuttle(c,view.x(b.x),b.y,angle,!!m.timeStop)
    if(!practice)scoreboard(c,this.orderedPlayers)
  }
}
