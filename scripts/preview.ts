import Phaser from 'phaser'
import {presentation} from '../characters/presentation'
import {arena} from '../maps/arena'
import {box,oval,surface,type Ctx} from '../client/pixels'
import {shuttle} from '../client/shuttle'
import {drawPlayer} from '../client/players'
import {drawImpact,drawTrail,puff,type Impact} from '../client/impact'
import {playStrike} from '../client/racketAudio'
import {FLOOR,NET,TAPE,Match} from '../core/match'
import {landingDuration} from '../characters/common/jump'
import {groundLead} from '../characters/engineer/ground'
import {engineerPose} from '../characters/engineer/animation'
import {magicianPose} from '../characters/magician/animation'

const node=(id:string)=>document.getElementById(id)!
const buttons=(q:string)=>Array.from(document.querySelectorAll<HTMLButtonElement>(q))
const mech=document.documentElement.dataset.hero==='engineer'
const mage=document.documentElement.dataset.hero==='magician'
const whole=mech||mage
const background=arena()
const actor=new Match(0,[mech?'engineer':mage?'magician':'storm','storm']).players[0]
const names=['蹬地','腾步','前跨','换步','蹬地','腾步','前跨','换步','待机','蓄力','起跳','引拍','扣杀','随挥','收拍','落地']


type Mode='combo'|'run'|'smash'|'ground'
let mode:Mode='combo',time=0,speed=1,wide=false
let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
let audio:AudioContext|undefined,sound=false
let selected=-1
const strip=node('strip')
let ids:number[]=[]
let stamps:number[]=[]
const stride=.075, takeoff=.29, ascent=.345, air=.71
const plant=164,start=plant-8*12,advance=24
const interval=()=>mode==='combo'?.35+8*stride:0
const launch=()=>interval()+takeoff
const contact=()=>launch()+ascent
const landing=()=>launch()+air
const retreat=()=>landing()+.59
const length=()=>mode==='run'?8*stride:mode==='combo'?retreat()+.81:landing()+.77
const target={ahead:17,height:62}
const plantedTarget={ahead:3,height:66}
const shotX=()=>plant+(mode==='combo'?advance*ascent/air:0)+(mode==='ground'?plantedTarget:target).ahead
const shotY=()=>FLOOR-(mode==='ground'?plantedTarget.height:52+target.height)
const clamp=(n:number)=>Math.max(0,Math.min(n,1))
const pad=(n:number)=>String(n).padStart(2,'0')
const jumpFrames=[9,10,11,12,13,14,15]
const mechanical:Record<string,string>={
  boost:'蹬地',rise:'升空',raise:'抬臂',liftArms:'架臂',float:'提膝',aim:'瞄球',sight:'展肩',arch:'蓄力',
  draw:'引臂',pull:'收左臂',coil:'转髋',prepare:'蓄势',lead:'领肘',loadPalm:'屈腕',elbow:'转肩',
  whip:'加速',vertical:'伸臂',roll:'翻掌',strike:'掌击',reach:'前压',press:'下压',wrist:'屈腕',snap:'压腕',
  sweep:'随挥',down:'下摆',fold:'收肘',cross:'转背',tuck:'收掌',finish:'收臂',turn:'换腿',lower:'放腿',
  brake:'减速',toe:'探地',land:'落地',absorb:'缓冲',recover:'回身',ready:'回位',load:'蓄力',
  guard:'预备',rock:'压腿',point:'瞄球',drawBack:'后引',driveHip:'蹬转',leadElbow:'领肘',reachUp:'伸臂',
  meet:'掌击',accelerate:'送掌',diagonal:'下压',level:'前挥',sweepDown:'转肩',drawIn:'收肘',farHip:'转背',
  pivotBack:'随挥',unwind:'回身',easeBack:'收臂',square:'回位'
}
const phases:Record<string,string>={
  pushOff:'蹬地',spring:'离地',rise:'伸展',lift:'提膝',coil:'架拍',float:'展肩',arch:'瞄球',
  lead:'领肘',draw:'引拍',pass:'转髋',cock:'屈肘',whip:'加速',vertical:'竖拍',
  tipForward:'伸臂',reachHigh:'迎球',strikeHigh:'击球',switchKnees:'换腿',driveKnee:'送膝',
  kneeLead:'带膝',relaxAnkle:'垂脚',sweep:'下压',fold:'收腕',cross:'转肩',tuck:'收拍',
  trail:'随挥',lower:'放腿',descend:'下落',toe:'探地',turn:'触地',land:'屈膝',
  absorb:'缓冲',unwind:'回身',level:'提拍',reset:'回位',
  readyStep:'屈膝',openChest:'展肩',pointUp:'瞄球',loadArm:'引拍',elbowUp:'领肘',
  top:'击球',meet:'送拍',press:'压腕',flatArc:'前挥',downArc:'下摆',hipArc:'转肩',
  across:'收拍',returnLow:'回身',returnFlat:'收肘',returnUp:'提拍'
}
let labels:string[]=[]
// Sample the same resolver as the match. A new thumbnail is created only
// when the whole drawing changes, including the short contact poses.
function wholeTimeline(){
  const ground=mode==='ground'
  ids.length=stamps.length=labels.length=ground?1:ids.indexOf(9)+1
  let previous:string|undefined
  for(let ms=0;ms<(ground?ascent+.21:air+landingDuration)*1000;ms++){
    const stamp=launch()+ms/1000,age=stamp-contact()
    if(ground&&age<(mech?-groundLead:-.14))continue
    const id=age<0?(ground?11:10):stamp<landing()?12:15
    const {name}=(mech?engineerPose:magicianPose)({id,age,progress:0,...jumpAt(age),...stroke(id,age)})
    if(name===previous||name==='idle')continue
    previous=name
    ids.push(id)
    stamps.push(stamp)
    labels.push((mech?mechanical:phases)[name]??names[id])
  }
}
function timeline(){
  if(mode==='run'){
    ids=[0,1,2,3,4,5,6,7]
    stamps=ids.map(i=>i*stride)
  }else{
    ids=[8,...(mode==='combo'?[0,1,2,3,4,5,6,7]:[]),...jumpFrames]
    stamps=[0,...(mode==='combo'?Array.from({length:8},(_,i)=>.35+i*stride):[]),
      mode==='combo'?interval():.14,launch(),launch()+.135,contact(),contact()+.078,contact()+.15,landing()]
  }
  labels=ids.map(id=>names[id])
  if(whole&&mode!=='run')wholeTimeline()
  strip.classList.toggle('expanded',ids.length>16)
  strip.style.setProperty('--columns',String(Math.ceil(ids.length/2)))
  selected=-1
  strip.replaceChildren()
  ids.forEach((id,i)=>{
    const btn=document.createElement('button')
    btn.title=pad(i+1)+' · '+labels[i]
    btn.setAttribute('aria-label',btn.title)
    const c=surface(116,148)
    c.imageSmoothingEnabled=true
    const age=whole?stamps[i]-contact():id===11?-.12:id===15?air-ascent+.08:stamps[i]-contact()
    const jump=jumpAt(age)
    // The strip follows the player, not the floor. Keep a small lift
    // in airborne thumbnails and leave the racket inside the frame.
    c.translate(52,131)
    c.scale(1.52,1.52)
    c.translate(0,-FLOOR+Math.max(0,jump.height-9))
    drawPlayer(c,{...actor,x:0,...jump},id,0,stroke(id,age))
    btn.append(c.canvas)
    btn.onclick=()=>seek(i)
    strip.append(btn)
  })
}
function position(){
  let i=0
  while(i+1<stamps.length&&stamps[i+1]<=time)i++
  let id=ids[i],x=plant,height=0,dir=1
  let progress=id<8?(time-stamps[i])/stride:0
  if(mode==='run')x=144
  else if(mode==='ground'){
    if(time>=contact()+.21){id=8;i=0}
  }
  else if(mode==='combo'&&time<interval()){
    x=start+(plant-start)*clamp((time-.35)/(stride*8))
  }else{
    const u=clamp((time-launch())/air)
    height=jumpAt(time-contact()).height
    if(mode==='combo')x+=advance*u
    if(time>=landing()+(whole?.255:landingDuration)){id=8;i=0}
    if(mode==='combo'&&time>=retreat()){
      const q=clamp((time-retreat())/(10*stride))
      x=plant+advance+(start-plant-advance)*q
      if(q<1){
        // Backpedal while facing the net, just like a negative match stride.
        const frame=(16-10*q)%8
        dir=-1
        id=Math.floor(frame)
        progress=frame-id
        i=id+1
      }
    }
  }
  const label=dir<0?'回位':labels[i]
  if(selected!==i||node('phase').textContent!==label){
    node('phase').textContent=label
    node('count').textContent=pad(i+1)+' / '+pad(ids.length)
    for(let j=0;j<ids.length;j++)strip.children[j].setAttribute('aria-pressed',String(j===i))
    selected=i
  }
  return {id,x,height,dir,progress}
}

function paintCourt(c:Ctx){
  c.drawImage(background,0,0)
  const shade=c.createLinearGradient(0,0,0,206)
  shade.addColorStop(0,'#07112d5c')
  shade.addColorStop(.53,'#02082595')
  shade.addColorStop(1,'#030e2b13')
  c.fillStyle=shade;c.fillRect(0,0,480,252)
  if(mode==='run'){
    for(let j=0;j<20;j++){
      const x=(j*32-time*(96/length())+640)%640
      box(c,x,FLOOR+11,18,1,'#9cffd5')
    }
    return
  }
  oval(c,NET,FLOOR+2,10,2,'#06224888')
  box(c,NET-6,TAPE,12,49,'#051129aa')
  for(let i=0;i<5;i++)box(c,NET-6+i*3,TAPE,1,49,'#121f40')
  for(let i=0;i<13;i++)box(c,NET-6,TAPE+i*4,12,1,'#102045')
  box(c,NET-3,TAPE,6,50,'#0b142c')
  box(c,NET-2,TAPE,4,49,'#e49825')
  box(c,NET-2,TAPE,2,49,'#fff090')
  box(c,NET-7,TAPE-2,14,5,'#101932')
  box(c,NET-6,TAPE-1,12,3,'#fffef3')
  box(c,NET-5,FLOOR-2,10,4,'#0a1831')
}
function player(c:Ctx,p:ReturnType<typeof position>){
  const {x,height,id,dir}=p
  if(id<8){
    const lap=mode==='run'?time:dir===1?time-.35:time-retreat()
    puff(c,x-dir*11,(lap+2*stride)%(4*stride),true)
  }
  if(mode==='combo'||mode==='smash'){
    puff(c,plant,time-launch())
    puff(c,plant+(mode==='smash'?0:advance),time-landing())
  }
  const age=time-contact()
  drawPlayer(c,{...actor,x,height,vy:jumpAt(age).vy},id,time,{...stroke(id,age),progress:p.progress})
}
function jumpAt(age:number){
  if(mode==='ground')return {height:0,vy:0}
  const u=clamp((age+ascent)/air)
  return {height:208*u*(1-u),vy:208*(1-2*u)/air}
}
function stroke(id:number,age:number){
  if(mode==='run'||age< -ascent-.0001||age>=air-ascent+landingDuration||id===8)return {}
  if(mode==='ground'){
    const hit=age>=0?{kind:'clear' as const,...plantedTarget,age,color:'#9adfff'}:undefined
    return {hit,turnTime:age,feet:8}
  }
  const hit=age>=0?{kind:'perfect' as const,...target,age,color:'#ff5424'}:undefined
  return {hit,turnTime:age,landing:age>=air-ascent-.0001?Math.max(0,age-air+ascent):undefined}
}
const flight=()=>mode==='ground'?.96:.525
function outgoing(s:number){
  const u=clamp(s/flight())
  return {x:shotX()+(382-shotX())*(1-Math.exp(-u*.52))/(1-Math.exp(-.52)),y:shotY()+(FLOOR-3-shotY())*u-(mode==='ground'?255:34)*u*(1-u)}
}
function rally(c:Ctx){
  if(mode==='run')return
  const age=time-contact(),x=shotX()
  if(age<0){
    const u=-age
    if(u>.92)return
    const slope=114-350*u
    shuttle(c,x+144*u+68*u*u,shotY()-114*u+175*u*u,Math.atan2(slope,-144-136*u))
    return
  }
  const ground=mode==='ground'
  const hit:Impact={kind:ground?'clear':'perfect',x,y:shotY(),direction:ground?-.6:.3,powered:false,palm:mech,t:0,side:0}
  const q=outgoing(age)
  if(age<=flight()){
    const path=[]
    for(let i=15;i>=0;i--)if(age>=i/150)path.push(outgoing(age-i/150))
    drawTrail(c,path,hit)
    const prev=outgoing(age-.01)
    if(playing)drawImpact(c,hit,age,true)
    const angle=age<.01?Math.atan2(114,-144):Math.atan2(q.y-prev.y,q.x-prev.x)
    shuttle(c,q.x,q.y,angle)
  }else if(age<flight()+.35){
    drawImpact(c,{...hit,...q,kind:'floor'},age-flight(),false)
    shuttle(c,q.x,q.y,1.1)
  }
}

function render(c:Ctx){
  c.save()
  const pose=position()
  // Render in match coordinates with a higher-resolution sprite layer.
  const zoom=wide?3:mode==='run'||mode==='ground'?6.8:4.55
  c.scale(zoom,zoom)
  if(wide)c.translate(0,-22)
  else{
    const center=mode==='run'?144:mode==='smash'?169:160
    c.translate(720/zoom-center,642/zoom-FLOOR-12)
  }
  paintCourt(c)
  player(c,pose)
  rally(c)
  c.restore()
}
let dirty=true
function toggle(on:boolean){
  playing=on
  dirty=true
  const icon=on?'M4 3h4v14H4zm8 0h4v14h-4z':'M5 2l13 8-13 8z'
  node('toggle').innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="'+icon+'"/></svg>'+(on?'暂停':'播放')
}
function seek(i:number){
  const index=(i+ids.length)%ids.length
  time=stamps[index]+(whole?0:ids[index]===11?.09:ids[index]===15?.08:0)
  toggle(false)
}
function bind(){
  buttons('[data-mode]').forEach(btn=>btn.onclick=()=>{
    mode=btn.dataset.mode as Mode
    buttons('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))
    timeline()
    time=0
    toggle(true)
  })
  buttons('[data-speed]').forEach(btn=>btn.onclick=()=>{
    speed=Number(btn.dataset.speed)
    buttons('[data-speed]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))
  })
  node('toggle').onclick=()=>toggle(!playing)
  node('prev').onclick=()=>seek(selected-1)
  node('next').onclick=()=>seek(selected+1)
  node('zoom').onclick=()=>{
    wide=!wide
    node('zoom').setAttribute('aria-pressed',String(wide))
    node('zoom').textContent=wide?'近景预览':'实战比例'
    dirty=true
  }
  node('sound').onclick=()=>{
    sound=!sound
    if(sound){
      audio??=new AudioContext()
      void audio.resume()
      playStrike(audio,'serve',240)
    }
    node('sound').setAttribute('aria-pressed',String(sound))
    node('sound').textContent=sound?'音效开':'音效关'
  }
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return
    if(!['Space','ArrowRight','ArrowLeft','KeyR'].includes(e.code))return
    e.preventDefault()
    if(e.repeat&&e.code!=='ArrowRight'&&e.code!=='ArrowLeft')return
    if(e.code==='Space')toggle(!playing)
    if(e.code==='KeyR'){time=0;toggle(true)}
    if(e.code==='ArrowRight')seek(selected+1)
    if(e.code==='ArrowLeft')seek(selected-1)
  })
}
class Motion extends Phaser.Scene{
  private screen!:Ctx
  create(){
    const texture=this.textures.createCanvas('motion',1440,642)!
    this.screen=texture.context
    this.screen.imageSmoothingEnabled=false
    this.add.image(0,0,'motion').setOrigin(0)
    presentation[actor.hero!].prepare(Object.fromEntries(images.map(i=>[i.dataset.sheet!,i])))
    timeline()
    bind()
    toggle(playing)
    node('load').hidden=true
  }
  update(_now:number,dt:number){
    if(!playing&&!dirty)return
    if(playing){
      const previous=time
      time+=Math.min(.05,dt/1000)*speed
      if(mode!=='run'&&audio&&sound){
        if(previous<contact()&&time>=contact())playStrike(audio,mode==='ground'?'clear':'perfect',shotX())
        if(previous<contact()+flight()&&time>=contact()+flight())playStrike(audio,'floor',382)
      }
      time%=length()
    }
    render(this.screen)
    dirty=false
  }
}
const images=Array.from(document.querySelectorAll<HTMLImageElement>('#load img'))
Promise.all(images.map(i=>i.decode())).then(()=>new Phaser.Game({
  type:Phaser.CANVAS,width:1440,height:642,parent:'scene',pixelArt:true,scene:[Motion],
  audio:{noAudio:true},input:{keyboard:false,touch:false,mouse:false},banner:false
})).catch(()=>{node('load').textContent='动作帧加载失败，请重新打开文件。'})
