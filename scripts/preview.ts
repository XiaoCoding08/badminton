import {SMASH_LIFT,smashPath,smashSample} from '../core/smash'
import {settleDuration} from '../characters/engineer/smash'
import {OVERDRIVE} from '../characters/engineer/skill'
import Phaser from 'phaser'
import {presentation} from '../characters/presentation'
import {arena} from '../maps/arena'
import {box,oval,surface,type Ctx} from '../client/pixels'
import {shuttle} from '../client/shuttle'
import {drawPlayer} from '../client/players'
import {drawLaunchRing,drawSonicBoom} from '../client/sonicBoom'
import {drawImpact,drawTrail,HitStop,puff,type Impact} from '../client/impact'
import {playStrike} from '../client/racketAudio'
import {FLOOR,NET,TAPE,Match,SMASH_DECAY} from '../core/match'
import {landingDuration} from '../characters/common/jump'
import {runSubsteps} from '../characters/common/frames'
import {groundEnd} from '../characters/common/ground'
import {groundLead,liftLead} from '../characters/engineer/ground'
import {breathCycle,breathDuration,engineerPose} from '../characters/engineer/animation'
import {magicianPose,liftLead as magicianLiftLead} from '../characters/magician/animation'

import {slots as engineerSlots} from '../characters/engineer/renderer'
import {slots as magicianSlots} from '../characters/magician/renderer'
import {naiwaPose} from '../characters/naiwa/animation'
import {stormPose} from '../characters/storm/animation'
import {CELL,COLUMNS,type Slot} from '../characters/common/sheet'

const node=(id:string)=>document.getElementById(id)!
const buttons=(q:string)=>Array.from(document.querySelectorAll<HTMLButtonElement>(q))
const mech=document.documentElement.dataset.hero==='engineer'
const mage=document.documentElement.dataset.hero==='magician'
const frog=document.documentElement.dataset.hero==='naiwa'
const storm=!mech&&!mage&&!frog
const plantedEnd=storm?.21:groundEnd
const background=arena()
const actor=new Match(0,[frog?'naiwa':mech?'engineer':mage?'magician':'storm','storm']).players[0]
const names=['蹬地','腾步','前跨','换步','蹬地','腾步','前跨','换步','待机','蓄力','起跳','引拍','扣杀','随挥','收拍','落地']


type Mode='combo'|'run'|'smash'|'ground'|'lift'|'idle'
let mode:Mode='combo',time=0,speed=1,wide=false
let stop=new HitStop()
let powered=false
const canBoost=()=>mech&&(mode==='smash'||mode==='combo')
const overdrive=()=>powered&&canBoost()
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let playing=!reduced.matches
let audio:AudioContext|undefined,sound=false
let selected=-1
const strip=node('strip')
let ids:number[]=[]
let stamps:number[]=[]
const stride=.075, takeoff=.29, ascent=.345, air=.71
const plant=164,start=plant-8*12,advance=24
const interval=()=>mode==='combo'?.35+8*stride:0
const movingJump=()=>mage&&mode==='combo'
const launch=()=>interval()+(movingJump()?0:takeoff)
const planted=()=>mode==='ground'||mode==='lift'
const lead=()=>mode==='lift'?(frog?.35:mage?magicianLiftLead:liftLead):ascent
const contact=()=>launch()+lead()
const landing=()=>launch()+air
const landingEnd=mech?settleDuration:landingDuration
const retreat=()=>landing()+(mech?landingEnd+.12:.59)
const length=()=>mode==='idle'?breathDuration:mode==='run'?8*stride:mode==='combo'?retreat()+.81:landing()+(mech&&!planted()?landingEnd+.4:.77)
const hasShot=()=>mode!=='run'&&mode!=='idle'
const target=frog?{ahead:24,height:80}:{ahead:17,height:62}
function plantedTarget(){
  if(frog)return mode==='lift'?{ahead:43,height:11}:{ahead:16,height:82}
  if(mode==='lift')return {ahead:20,height:mage?17:18}
  return storm?{ahead:15,height:60}:mage?{ahead:16,height:65}:{ahead:3,height:66}
}
const shotX=()=>plant+(mode==='combo'?advance*ascent/air:0)+(planted()?plantedTarget():target).ahead
const shotY=()=>FLOOR-(planted()?plantedTarget().height:52+target.height)
const clamp=(n:number)=>Math.max(0,Math.min(n,1))
const pad=(n:number)=>String(n).padStart(2,'0')
const perStep=storm?4:runSubsteps
const strides=Array.from({length:8*perStep},(_,i)=>Math.floor(i/perStep))
// Start the displayed cycle one step later so it ends on heel contact.
// Fit the braking pose inside the existing preparation time.
const approach=()=>mech&&mode==='combo'
const strideOffset=()=>approach()?1:mage&&mode==='combo'?5:0
const slotAt=(id:number,age:number,progress:number)=>{
  const motion=stroke(id,age)
  const body={id,progress,...jumpAt(age),...motion,
    age:id<=9?undefined:motion.turnTime??age,feet:id<8?id:planted()&&id!==8?8:undefined}
  if(frog)return naiwaPose(body)
  if(mech)return engineerSlots[engineerPose(body).name]
  if(mage)return magicianSlots[magicianPose(body).name]
  return stormPose(body)
}
let slots:Slot[]=[]
const mechanical:Record<string,string>={
  dip:'下沉',ignite:'点火',driveUp:'伸膝',compress:'屈膝',pushOff:'蹬伸',leftUp:'左脚离地',leftSwing:'左脚前摆',leftPass:'左脚跟进',leftThrough:'左脚迈过',
  leftReach:'左脚前伸',leftPlant:'左脚落地',transfer:'移重心',rightHeel:'右脚提踵',rightUp:'右脚离地',
  rightPass:'右脚后撤',rightBack:'右脚后摆',rightDown:'右脚下落',rightPlant:'右脚踩实',
  boost:'助推',rise:'升空',raise:'抬臂',liftArms:'架臂',float:'提膝',aim:'瞄球',sight:'展肩',arch:'蓄力',
  draw:'引臂',pull:'收左臂',coil:'转髋',prepare:'蓄势',lead:'领肘',loadPalm:'屈腕',elbow:'转肩',
  cock:'送肘',driveThrough:'贯穿',whip:'加速',vertical:'伸臂',roll:'翻掌',strike:'掌击',reach:'前压',press:'下压',wrist:'屈腕',snap:'压腕',
  sweep:'随挥',down:'下摆',fold:'收肘',cross:'转背',tuck:'收掌',finish:'收臂',turn:'换腿',lower:'放腿',
  stretchBack:'展胸',brake:'减速',toe:'探地',land:'落地',cushion:'屈膝',absorb:'缓冲',rebound:'起身',
  recover:'回身',relax:'收臂',reset:'回位',load:'蓄力',
  braceUp:'抬臂',dipPalm:'压掌',finishTurn:'保持随挥',releaseElbow:'松肘',lowerArm:'落臂',restArms:'放松',
  guard:'预备',rock:'压腿',point:'瞄球',drawBack:'后引',driveHip:'蹬转',leadElbow:'领肘',reachUp:'伸臂',
  meet:'掌击',accelerate:'送掌',diagonal:'下压',level:'前挥',sweepDown:'转肩',drawIn:'收肘',farHip:'转背',
  pivotBack:'随挥',unwind:'回身',easeBack:'收臂',square:'回位',
  liftReady:'预备',liftLoad:'压低',liftDraw:'后引',liftDrop:'蹬转',liftSwing:'加速',floorSave:'翻掌',
  knee:'挑球',liftSend:'送掌',liftExtend:'伸展',liftBend:'屈肘',liftCross:'转肩',liftTurn:'保持随挥',
  liftRelease:'卸力',liftLower:'落臂',liftRelax:'放松',liftReset:'回位'
}
const phases:Record<string,string>={
  gather:'落脚',closeStride:'收步',setHeel:'落跟',plantStep:'制动',
  dip:'屈膝',shift:'后移',brake:'制动',coil:'蓄力',pushOff:'蹬地',spring:'伸膝',rise:'离地',
  raise:'抬臂',open:'展肩',rack:'架拍',aim:'瞄球',stretchUp:'拉开',float:'蓄满',arch:'滞空',
  lead:'收左臂',draw:'转髋',pass:'领肘',cock:'引拍',whip:'挥臂',vertical:'加速',
  strikeHigh:'击球',switchKnees:'压拍',driveKnee:'穿过',kneeLead:'随挥',relaxAnkle:'内收',
  cross:'卸力',tuck:'定势',descend:'下落',toe:'准备落地',turn:'左脚着地',land:'右脚落稳',
  absorb:'缓冲',unwind:'回身',level:'提拍',reset:'回位',
  raiseHead:'侧身',unfold:'领肘',snapForward:'送拍',swingDown:'转肩',turnWrist:'卸力',
  finishTurn:'保持随挥',releaseElbow:'松肘',guideGrip:'回拍',liftGrip:'抬腕',
  readyStep:'预备',openChest:'抬左手',pointUp:'引拍',loadArm:'蓄力',elbowUp:'蹬转',
  top:'击球',meet:'穿过',press:'随挥',flatArc:'下压',downArc:'入髋',hipArc:'收拍',
  returnLow:'回身',returnFlat:'回正',returnUp:'立拍',square:'回稳',
  liftReady:'预备',loosen:'松握',drawBack:'后引',fullyDrawn:'引拍到位',sendArm:'前送',lag:'拍头滞后',
  liftLow:'挑球',liftSend:'送拍',liftFlat:'随挥',liftUp:'内旋',bend:'屈肘',liftHold:'定势',
  liftRelease:'卸力',liftLower:'放松',liftRelax:'回正',liftReset:'回稳'
}
let labels:string[]=[]
// Sample the same resolver as the match. A new thumbnail is created only
// when the whole drawing changes, including the short contact poses.
function wholeTimeline(){
  const ground=planted()
  let previous:string|undefined=ground?undefined:storm||frog?'0':'load'
  for(let ms=0;ms<(ground?lead()+plantedEnd:air+landingEnd)*1000;ms++){
    const stamp=launch()+ms/1000,age=stamp-contact()
    if(ground&&mode!=='lift'&&age<(frog?-.19:mech?-groundLead:-.14))continue
    const id=age<0?(mode==='lift'?15:ground?11:10):stamp<landing()?12:15
    const body={id,age,progress:0,...jumpAt(age),...stroke(id,age)}
    const name=storm||frog?String(slotAt(id,age,0).index):(mech?engineerPose:magicianPose)(body).name
    if(name===previous||name==='idle')continue
    previous=name
    ids.push(id)
    stamps.push(stamp)
    labels.push(frog&&ground?(age<0?'引拍':age<.045?'击球':age<.18?'随挥':age<.36?'定势':'收拍'):storm||frog?(age<-.14?'起跳':age<0?'引拍':age<.045?'击球':age<.15?'随挥':stamp<landing()?'收拍':'落地'):
      (mech?mechanical:phases)[name]??names[id])
  }
}
function timeline(){
  node('overdrive').hidden=!canBoost()
  const run=mode==='run'||mode==='combo'
  const approachSteps=run?strides.map(step=>(step+strideOffset())%8):[]
  ids=mode==='run'?approachSteps:planted()?[8]:movingJump()?[8,...approachSteps]:[8,...approachSteps,9]
  stamps=ids.map((id,i)=>id===8?0:id===9?(run?interval():.14):
    (mode==='run'?0:.35)+stride*(mode==='run'?i:i-1)/perStep)
  labels=ids.map((id,i)=>{
    if(mage&&id<8){
      const step=id*2+(mode==='run'?i:i-1)%2
      return (step<8?'右':'左')+['前伸','落脚','承重','移髋','提跟','蹬地','离地','后摆'][step%8]
    }
    return mage&&id===9?'预备':names[id]
  })
  if(approach()){
    stamps[stamps.length-1]+=.07
    ids.splice(-1,0,11)
    stamps.splice(-1,0,interval())
    labels.splice(-1,0,'落脚')
  }
  if(mode==='idle'){
    ids=breathCycle.map(()=>8)
    stamps=breathCycle.map(([t])=>t)
    labels=['放松','吸气','展肩','停顿','呼气','回落']
    slots=breathCycle.map(([,name])=>engineerSlots[name])
  }else{
    if(hasShot())wholeTimeline()
    slots=ids.map((id,i)=>slotAt(id,stamps[i]-contact(),((mode==='run'?i:i-1)%perStep)/perStep))
  }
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
    const age=stamps[i]-contact()
    const jump=jumpAt(age)
    // The strip follows the player, not the floor. Keep a small lift
    // in airborne thumbnails and leave the racket inside the frame.
    c.translate(52,131)
    c.scale(1.52,1.52)
    c.translate(0,-FLOOR+Math.max(0,jump.height-9))
    drawPlayer(c,{...actor,x:0,...jump},id,mode==='idle'?stamps[i]:0,{...stroke(id,age),progress:((mode==='run'?i:i-1)%perStep)/perStep})
    btn.append(c.canvas)
    btn.onclick=()=>{
      seek(i)
      if(picking){
        included[i]=!included[i]
        updatePack()
      }
    }
    strip.append(btn)
  })
  // Idle is shown for context. By default export just the actual stroke.
  included=ids.map(id=>mode==='idle'||id!==8)
  picking=false
  updatePack()
}

let picking=false
let included:boolean[]=[]
function updatePack(){
  const count=included.filter(Boolean).length
  node('pack').hidden=false
  node('choose').setAttribute('aria-pressed',String(picking))
  node('choose').textContent=picking?'完成':'选帧'
  node('all').hidden=!picking
  node('all').textContent=count===ids.length?'清空':'全选'
  const save=node('export') as HTMLButtonElement
  save.disabled=!count
  save.textContent='导出帧图 · '+count
  strip.classList.toggle('picking',picking)
  Array.from(strip.children).forEach((btn,i)=>{
    if(picking){
      btn.setAttribute('role','checkbox')
      btn.setAttribute('aria-checked',String(included[i]))
      btn.removeAttribute('aria-pressed')
    }else{
      btn.removeAttribute('role')
      btn.removeAttribute('aria-checked')
      btn.setAttribute('aria-pressed',String(selected===i))
    }
  })
}

// Copy selected game cells without any scaling, effects or court shadows.
function exportSheet(){
  const selected=slots.filter((_,i)=>included[i])
  if(!selected.length)return
  const cols=Math.min(COLUMNS,selected.length)
  const atlas=surface(cols*CELL,Math.ceil(selected.length/cols)*CELL)
  const sources=new Map(images.map(image=>[image.dataset.sheet,image]))
  selected.forEach(({sheet,index},i)=>{
    atlas.drawImage(sources.get(sheet)!,index%COLUMNS*CELL,Math.floor(index/COLUMNS)*CELL,CELL,CELL,
      i%cols*CELL,Math.floor(i/cols)*CELL,CELL,CELL)
  })
  const link=document.createElement('a')
  const label=document.querySelector('[data-mode="'+mode+'"]')!.textContent
  link.download=document.title.split(' · ')[0]+'-'+label+'-'+selected.length+'帧.png'
  atlas.canvas.toBlob(blob=>{
    if(!blob)return
    link.href=URL.createObjectURL(blob)
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  })
}

function position(){
  let i=0
  while(i+1<stamps.length&&stamps[i+1]<=time)i++
  let id=ids[i],x=plant,height=0,dir=1
  let progress=id<8?((mode==='run'?i:i-1)%perStep)/perStep+(time-stamps[i])/stride:0
  if(mode==='run')x=144
  else if(mode==='idle')x=160
  else if(planted()){
    if(time>=contact()+plantedEnd){id=8;i=0}
  }
  else if(mode==='combo'&&time<interval()){
    x=start+(plant-start)*clamp((time-.35)/(stride*8))
  }else{
    const u=clamp((time-launch())/air)
    height=jumpAt(time-contact()).height
    if(mode==='combo')x+=advance*u
    if(time>=landing()+landingEnd){id=8;i=0}
    if(mode==='combo'&&time>=retreat()){
      const q=clamp((time-retreat())/(10*stride))
      x=plant+advance+(start-plant-advance)*q
      if(q<1){
        // Backpedal while facing the net, just like a negative match stride.
        const frame=(16+strideOffset()-10*q)%8
        dir=-1
        id=Math.floor(frame)
        progress=frame-id
        i=Math.floor(((frame+8-strideOffset())%8)*perStep)+1
      }
    }
  }
  const label=dir<0?'回位':labels[i]
  if(selected!==i||node('phase').textContent!==label){
    node('phase').textContent=label
    node('count').textContent=pad(i+1)+' / '+pad(ids.length)
    if(!picking)for(let j=0;j<ids.length;j++)strip.children[j].setAttribute('aria-pressed',String(j===i))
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
  if(planted()||!hasShot())return {height:0,vy:0}
  const u=clamp((age+ascent)/air)
  return {height:208*u*(1-u),vy:208*(1-2*u)/air}
}
function stroke(id:number,age:number){
  if(movingJump()&&id===10)return {approach:'left' as const,turnTime:age}
  if(approach()&&id===11)return {turnTime:-groundLead,feet:8}
  if(mode==='run'||age< -lead()-.0001||id===8)return {}
  if(planted()){
    const hit=age>=0?{kind:'clear' as const,...plantedTarget(),age,color:'#9adfff'}:undefined
    return {hit,turnTime:age,feet:8}
  }
  if(age>=air-ascent+landingEnd)return {}
  const hit=age>=0?{kind:'perfect' as const,...target,age,color:'#ff5424'}:undefined
  return {hit,turnTime:age,landing:age>=air-ascent-.0001?Math.max(0,age-air+ascent):undefined}
}
const flight=()=>mode==='lift'?1.14:planted()?.96:.525/(overdrive()?1+OVERDRIVE.speedBonus/100:1)
function previewShot(){
  const x=shotX()
  const ground=planted()
  const span=flight(),decay=ground?.52:SMASH_DECAY.perfect
  const lift=mode==='lift'?460:ground?255:SMASH_LIFT.perfect
  const path=ground?null:smashPath(x,shotY(),382-x,decay,lift,'perfect')
  function outgoing(s:number){
    const u=clamp(s/span)
    const y=path?smashSample(path,decay/span,span,2*lift/span**2,u*span).y
      :shotY()+(FLOOR-3-shotY())*u-lift*u*(1-u)
    return {x:x+(382-x)*Math.expm1(-u*decay)/Math.expm1(-decay),y}
  }
  const start=outgoing(.001)
  const hit:Impact={kind:ground?'clear':'perfect',x,y:shotY(),direction:ground?-.6:Math.atan2(start.y-shotY(),start.x-x),
    powered:overdrive(),overdrive:overdrive(),palm:mech,t:0,side:0}
  return {hit,outgoing}
}
function rally(c:Ctx,shot?:ReturnType<typeof previewShot>){
  if(!hasShot())return
  const age=time-contact(),x=shotX()
  if(age<0){
    const u=-age
    if(u>.92)return
    if(mode==='lift'){
      shuttle(c,x+65*u+100*u*u,shotY()-196*u+146*u*u,Math.atan2(196-292*u,-65-200*u))
      return
    }
    const slope=114-350*u
    shuttle(c,x+144*u+68*u*u,shotY()-114*u+175*u*u,Math.atan2(slope,-144-136*u))
    return
  }
  if(!shot)return
  const {hit,outgoing}=shot
  const q=outgoing(age)
  if(age<=flight()){
    const path=[]
    for(let i=15;i>=0;i--)if(age>=i/150)path.push(outgoing(age-i/150))
    drawTrail(c,path,hit)
    const prev=outgoing(age-.01)
    if(playing)drawImpact(c,hit,stop.age,reduced.matches||planted())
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
  const zoom=wide?3:!hasShot()||planted()?6.8:4.55
  c.scale(zoom,zoom)
  if(wide)c.translate(0,planted()||!hasShot()?-22:-6)
  else{
    const center=mode==='run'?144:mode==='smash'?169:160
    c.translate(720/zoom-center,642/zoom-FLOOR-12)
  }
  paintCourt(c)
  const shot=hasShot()&&time>=contact()?previewShot():undefined
  if(shot&&playing){
    drawSonicBoom(c,shot.hit,stop.age,time-contact(),reduced.matches)
    drawLaunchRing(c,shot.hit,time-contact(),reduced.matches)
  }
  player(c,pose)
  rally(c,shot)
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
  stop=new HitStop()
  stop.age=Math.max(0,stamps[index]-contact())
  time=stamps[index]
  toggle(false)
}
function bind(){
  node('choose').onclick=()=>{
    picking=!picking
    if(picking)toggle(false)
    updatePack()
  }
  node('all').onclick=()=>{
    included.fill(!included.every(Boolean))
    updatePack()
  }
  node('export').onclick=exportSheet
  buttons('[data-mode]').forEach(btn=>btn.onclick=()=>{
    mode=btn.dataset.mode as Mode
    stop=new HitStop()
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
  node('overdrive').onclick=()=>{
    powered=!powered
    node('overdrive').setAttribute('aria-pressed',String(powered))
    time=0
    stop=new HitStop()
    toggle(true)
  }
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
    if(e.code==='KeyR'){time=0;stop=new HitStop();toggle(true)}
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
      const delta=Math.min(.05,dt/1000)*speed
      if(hasShot()&&previous<contact()&&previous+delta>=contact()){
        stop.start(planted()?'clear':'perfect',0,{palm:mech,overdrive:overdrive()})
        time=contact()+stop.advance(previous+delta-contact())
      }else time+=stop.advance(delta)
      if(hasShot()&&audio&&sound){
        if(previous<contact()&&time>=contact())playStrike(audio,planted()?'clear':'perfect',shotX(),mech,overdrive())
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
