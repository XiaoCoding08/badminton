import {LAUGH_STOP} from '../../../characters/naiwa/skill.ts'
import {soundwave,laughFrame,laughter,warmLaugh,laughCue} from './soundwave.mjs'
import {Drill,ticks,clamp,windowFor,shots,start,MIN_SMASH_DEPTH} from './drill.mjs'
import {REAL_STEP,FLOOR,TAPE,NET} from '../../../core/match.ts'
import {arena} from '../../../maps/arena.ts'
import {beach} from '../../../maps/beach.ts'
import {shuttle} from '../../../client/shuttle.ts'
import {drawCell} from '../../../characters/common/sheet.ts'

const $=s=>document.querySelector(s)
const c=$('canvas').getContext('2d'),reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
c.scale(3,3)
c.imageSmoothingEnabled=false
const images={},courts=[arena(),beach()]
let kind='clear',mode='watch',map=0,d,positions,pick,paused=false,rate=1,delay=0,carry=0,now=0
let dir=0,hit=false,hint='',hintUntil=0
const times={clear:36,drop:52,smash:45,perfect:42}
const icons=['M3 9Q30 -9 47 32','M3 5L47 31','M3 4L47 32M3 12L29 29','M3 8Q16 1 24 7T31 32']
const list=Object.keys(shots)
for(const [i,k] of list.entries()){
 const button=document.createElement('button')
 button.dataset.shot=k
 const label=['高低都能试','低球解围','后场救险','网前救险'][i]
 button.innerHTML='<svg viewBox="0 -2 52 40" aria-hidden="true"><path d="M1 35H51 M25 35V20" fill="none" stroke="currentColor" stroke-width="2" opacity=".4"/><path d="'+icons[i]+'" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="3" cy="'+[9,5,4,8][i]+'" r="3" fill="currentColor"/></svg><div>'+shots[k].label+'<span>'+label+'</span></div>'
 button.onclick=()=>{kind=k;reset()}
 $('.scene').append(button)
}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;reset()}
function predict(){
 pick=positions[Math.round((positions.length-1)*times[kind]/100)]
 $('#prediction').textContent=mode==='cast'?'手动':pick.smash?'扣杀':'高远球'
}
function play(value){
 paused=!value;$('#play').textContent=paused?'继续':'暂停'
}
function reset(){
 d=new Drill(kind)
 dir=0;hit=false;carry=0;delay=0;hint=''
 positions=windowFor(kind)
 $('#time').value=times[kind]
 $('#time').disabled=mode==='cast'
 $('#cast').hidden=mode!=='cast'
 for(const sel of ['#left','#moveRight','#hit'])$(sel).hidden=mode!=='receive'
 for(const b of document.querySelectorAll('[data-shot]'))b.setAttribute('aria-pressed',b.dataset.shot===kind)
 for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===mode)
 $('#help').innerHTML=mode==='watch'?(kind==='clear'?'<b>拖动出手时机</b>　刚过网只能挑高，等球圈变金再扣杀。球落低后会重新变青。':
   '<b>低球解围</b>　这记来球过网后高度不足，按 L 会挑到底线。切换高远球试试扣杀。'):
   mode==='cast'?'<b>球过网后按 L</b>　青圈挑高，金圈扣杀。想进攻就等高球飞离网口。':
   '<b>你在右侧</b>　用 ← → 移动，按 J 接回奶蛙的球。'
 predict();play(true)
}
$('#time').oninput=()=>{
 times[kind]=Number($('#time').value)
 predict()
 // While scrubbing, show the actual shuttle at the selected cast step.
 d=new Drill(kind)
 dir=0;hit=false;delay=0;carry=0
 while(d.tick<pick.t)d.step()
 play(false)
 draw()
}
$('#time').onchange=()=>{if(!d.contact&&d.tick===pick.t){d.laugh();play(true)}}
$('#again').onclick=reset
$('#play').onclick=()=>{if(d.done!==null)reset();else play(paused)}
$('#speed').onclick=()=>{rate=rate===1?.5:rate===.5?.25:1;$('#speed').textContent=rate+'×'}
$('#map').onclick=()=>{map=1-map}
function press(){
 if(mode!=='cast'||d.contact||paused)return
 if(!d.laugh()){
   hint=d.done!==null?'球已落地':'等球过网再按 L'
   hintUntil=performance.now()+380
 }
}
$('#cast').onpointerdown=press
$('#cast').onclick=e=>{if(e.detail===0)press()}
$('#hit').onpointerdown=()=>{hit=true}
$('#hit').onclick=e=>{if(e.detail===0)hit=true}
for(const [id,n] of [['left',-1],['moveRight',1]]){
 const el=$('#'+id)
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);dir=n}
 el.onlostpointercapture=()=>{dir=0}
}
window.onblur=()=>{dir=0;hit=false}
window.onkeydown=e=>{
 if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
   if(mode==='receive'){e.preventDefault();dir=e.code==='ArrowLeft'?-1:1}
   return
 }
 if(e.repeat)return
 if(e.code==='KeyL')press()
 if(e.code==='KeyJ'&&mode==='receive')hit=true
 if(e.code==='Space'){e.preventDefault();$('#play').click()}
 if(e.code==='KeyR')reset()
}
window.onkeyup=e=>{if(e.code==='ArrowLeft'||e.code==='ArrowRight')dir=0}

function line(x,y,a,b,w,col){
 c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=col;c.lineWidth=w;c.stroke()
}
function ellipse(x,y,rx,ry,col,stroke=0){
 c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2)
 if(stroke){c.lineWidth=stroke;c.strokeStyle=col;c.stroke()}
 else{c.fillStyle=col;c.fill()}
}
function net(){
 ellipse(NET,FLOOR+3,10,2,'#15354260')
 for(let i=-5;i<=5;i+=2)line(NET+i,TAPE,NET+i,FLOOR,1,'#142139ce')
 for(let i=0;i<13;i++)line(234,TAPE+i*4,246,TAPE+i*4,1,'#182340')
 line(240,TAPE,240,FLOOR,5,'#1b2a47')
 line(239,TAPE,239,FLOOR,2,'#8faeca')
 line(232,TAPE,248,TAPE,6,'#1b2a47')
 line(233,TAPE,247,TAPE,3,'#fffbdf')
}
function figure(p,sheet,index){
 c.save()
 ellipse(p.x,FLOOR+1,18-p.height*.09,3,'#06183165')
 c.translate(p.x,FLOOR-p.height);c.scale(p.facing,1)
 drawCell(c,images,{sheet,index:Math.round(index)})
 c.restore()
}
function frog(age){
 const p=d.frog
 if(d.contact){
   c.save();c.translate(p.x,FLOOR);laughter(c,age,reduced);c.restore()
 }
 figure(p,'laugh',laughFrame(age))
}
function opponent(){
 const p=d.attacker,t=d.tick-d.windup
 if(d.returned!==null){
   const age=(d.tick-d.returned)*REAL_STEP
   return figure(p,'lift',Math.min(15,7+age*24))
 }
 if(d.shot.jump){
   const air=t+d.shot.jump
   if(air<0)return figure(p,'smash',clamp((air+24)/24)*5)
   if(t<=0)return figure(p,'smash',6+15*(air/d.shot.jump)**1.8)
   if(p.height)return figure(p,'smash',21+9*Math.sqrt(clamp(t/(91-d.shot.jump))))
   if(d.tick-d.landed<24)return figure(p,'smash',31+4*(d.tick-d.landed)/24)
 }else if(t<54){
   return figure(p,'ground',t<0?9*clamp((t+32)/32):9+14*clamp(t/54)**.7)
 }
 if(p.run)return figure(p,'run',Math.floor(d.steps/6)%16)
 figure(p,'idle',0)
}
function impact(age){
 if(age>.28)return
 const at=d.contact,life=age/.28
 const color=at.smash?'#ffcf4d':'#73fff1'
 c.save()
 c.globalAlpha=1-life
 if(!reduced){
   for(let j=0;j<12;j++){
     const a=j*Math.PI/6+.22,r=(j%2?15:25)*life+5
     line(at.x+r*Math.cos(a),at.y+r*Math.sin(a),at.x+(r+4)*Math.cos(a),at.y+(r+4)*Math.sin(a),1,color)
   }
 }
 ellipse(at.x,at.y,8+life*19,8+life*19,color,1.2)
 c.restore()
}
function ball(){
 const b=d.m.ball,t=d.tick
 if(t<0){
   const u=t/start,tip=d.shot.jump?17:34
   const y=d.shot.jump?FLOOR-62-(d.shot.jump===46?52:42):FLOOR-52
   const x=d.shot.x-tip
   return shuttle(c,x-120*u,y-44*u-70*u*(1-u),Math.atan2(114-140*u,120),true)
 }
 const path=d.trail
 for(let i=1;i<path.length;i++){
   c.save();c.globalAlpha=(i/path.length)*.7
   const a=path[i-1],z=path[i]
   line(a.x,a.y,z.x,z.y,1.8*i/path.length,d.contact&&!d.returned?(d.contact.smash?'#ffd332':'#66ffe5'):'#fff')
   c.restore()
 }
 if(!d.contact&&b.x<NET&&!d.done){
   const color=positions[d.tick-positions[0].t]?.smash?'#ffdb58':'#7effee'
   ellipse(b.x,b.y,10,10,color,1)
 }
 shuttle(c,b.x,b.y,Math.atan2(b.vy,b.vx),true)
}
function draw(){
 c.drawImage(courts[map],0,0)
 // Keep the last echo moving during the drill's post-landing hold.
 const age=d.contact?(d.tick+delay-d.contact.t)*REAL_STEP:0
 if(d.contact){
   soundwave(c,d.frog.x+9,FLOOR-49,age,d.contact.smash,reduced)
   if(d.windup===LAUGH_STOP)impact(age-LAUGH_STOP*REAL_STEP)
 }
 net();opponent();frog(age)
 if(d.contact&&d.windup<LAUGH_STOP)laughCue(c,d.contact.x,d.contact.y,age,d.contact.smash,reduced)
 ball()
 const x=d.contact,available=d.tick>=positions[0].t&&!d.done&&!x
 $('#meter').textContent=x?'笑意已用':'笑意已满'
 $('#bar i').style.width=x?'0%':'100%'
 $('#right').textContent=d.returned?'成功回球':d.attacker.height?'腾空中':d.attacker.recovery?'落地恢复中':d.tick<0?d.shot.label:'可移动'
 $('#phase').textContent=d.returned?'接回成功':d.done?(mode==='receive'?'未接到':x?(x.smash?'扣杀落地':'高远压底'):'来球落地'):
    x?(x.smash?'大笑 · 扣杀':'大笑 · 高远球'):hint&&performance.now()<hintUntil?hint:
    available?(positions[d.tick-positions[0].t]?.smash?'高球 · 可扣杀':
      NET-d.m.ball.x<MIN_SMASH_DEPTH?'网前 · 可挑高':'低球 · 可挑高'):
    mode==='cast'?'等球过网按 L':d.shot.label
}
function animate(t){
 const elapsed=Math.min(100,t-now)
 now=t
 if(!paused){
   if(mode!=='cast'&&d.tick===pick.t&&!d.contact)d.laugh()
   carry+=elapsed*.001*rate
   while(carry>=REAL_STEP){
     carry-=REAL_STEP
     if(d.done!==null){
       if(++delay>=ticks(.7)){reset();break}
     }else{
       d.step(mode==='receive'?dir:0,hit)
       hit=false
       if(mode!=='cast'&&d.tick===pick.t)d.laugh()
     }
   }
 }
 draw()
 requestAnimationFrame(animate)
}
async function init(){
 await Promise.all(Object.entries(SHEETS).map(async ([key,src])=>{
   const image=new Image()
   image.src='data:image/png;base64,'+src
   await image.decode()
   images[key]=image
 }))
 warmLaugh(images)
 reset();requestAnimationFrame(animate)
}
init()
