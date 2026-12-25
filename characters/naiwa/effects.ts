import {surface,type Ctx} from '../../client/pixels.ts'
import {drawCell,type Sheets} from '../common/sheet.ts'
import type {Player} from '../../core/match'
import {FLOOR,NET,REAL_STEP} from '../../core/constants'
import {WAVE_TICKS,LAUGH_STOP} from './skill'

// Presentation only. Coordinates are in 480 × 252 court units.
const full=Math.PI*2
const waveOpacity=.76
const gold={edge:'#ff9226',light:'#ffdb53',core:'#fff9cb',ink:'#743012'}
const aqua={edge:'#088bcc',light:'#57ffe7',core:'#e2ffff',ink:'#083765'}
const unit=(x:number)=>Math.min(1,Math.max(0,x))

function stroke(c:Ctx,path:Path2D,color:string,width:number,alpha:number){
 c.globalAlpha=alpha
 c.lineWidth=width
 c.strokeStyle=color
 c.stroke(path)
}

function halo(c:Ctx,r:number,color:typeof gold,strength:number){
 const g=c.createRadialGradient(0,0,0,0,0,r)
 g.addColorStop(0,color.core)
 g.addColorStop(.28,color.light+'bc')
 g.addColorStop(1,color.edge+'00')
 c.globalAlpha=strength
 c.fillStyle=g
 c.fillRect(-r,-r,r*2,r*2)
}

// A broad pressure band with a fine, open waveform along its inside edge.
// Use the same phase on both sides of the seam so the outline closes cleanly.
function crest(c:Ctx,r:number,phase:number,color:typeof gold,alpha:number){
 const band=c.createRadialGradient(0,0,Math.max(0,r-44),0,0,r+11)
 band.addColorStop(0,color.edge+'00')
 band.addColorStop(.55,color.edge+'3a')
 band.addColorStop(.76,color.light+'9a')
 band.addColorStop(.81,color.core+'cc')
 band.addColorStop(.87,color.light+'44')
 band.addColorStop(1,color.edge+'00')
 c.fillStyle=band
 c.globalAlpha=alpha
 c.fillRect(-r-12,-r-12,2*r+24,2*r+24)

 const arc=new Path2D(),echo=new Path2D(),rays=new Path2D()
 const count=Math.ceil(Math.max(120,r*1.4))
 const gain=unit(r/84)
 for(let i=0;i<count;i++){
   const a=i*full/count,x=Math.cos(a),y=Math.sin(a)
   const w=Math.sin(a*13+phase)+.55*Math.sin(a*23-phase)+.32*Math.cos(a*37+phase)
   const outer=r+gain*(1.6*Math.sin(a*7-phase)+.65*w)
   const inner=outer-gain*(12+3.3*w+2*Math.cos(a*6+phase))
   arc.lineTo(outer*x,outer*y)
   echo.lineTo(inner*x,inner*y)
 }
 arc.closePath();echo.closePath()
 // Short unequal marks form a circular audio spectrum. Keep their angular
 // positions stable as the radius grows, including on a slow-motion replay.
 const bars=180
 for(let i=0;i<bars;i++){
   const a=i*full/bars,x=Math.cos(a),y=Math.sin(a)
   const note=.5+.5*Math.sin(a*9+phase)
   const h=1.6+note**3*(7+6*Math.cos(a*39-phase))
   const base=r-5*gain
   rays.moveTo(x*base,y*base)
   rays.lineTo(x*(base-h*gain),y*(base-h*gain))
 }
 stroke(c,echo,color.light,1.3,.75*alpha)
 stroke(c,rays,color.core,1.1,.85*alpha*gain)
 stroke(c,arc,color.ink,4,.42*alpha)
 stroke(c,arc,color.light,2.8,.94*alpha)
 stroke(c,arc,color.core,1.05,alpha)
 c.setLineDash([r*.34,r*.062,r*.06,r*.12])
 const over=new Path2D()
 over.arc(0,0,r+6*gain,phase,phase+full)
 stroke(c,over,color.light,1,.85*alpha)
 c.setLineDash([])
}

export function soundwave(c:Ctx,sourceX:number,sourceY:number,age:number,smash:boolean,reduced:boolean){
 if(age<0||age>.86)return
 const color=smash?gold:aqua
 c.save()
 c.translate(sourceX,sourceY)
 const far=Math.hypot(Math.max(sourceX,480-sourceX),Math.max(sourceY,252-sourceY))
 if(reduced){
   // One gentle field-wide tint, no moving rings or pulse train.
   halo(c,far*1.35,color,.16*unit(age/.1)*unit((.58-age)/.4))
   c.restore()
   return
 }
 const fade=unit((.86-age)/.24)
 c.globalAlpha=.14*unit(age/.06)*fade
 c.fillStyle='#07132e'
 c.fillRect(-sourceX,-sourceY,480,252)
 let glow=0
 for(const beat of [0,.145,.34]){
   const u=(age-beat)/.52
   if(u<0||u>=1)continue
   const r=5+(far+32)*u*(1.21-.21*u)
   const alpha=waveOpacity*unit(u*15)*unit((1-u)*7)*(beat===0?1:.85)
   glow=Math.max(glow,unit(1-u*2.6))
   crest(c,r,u*7+beat*18,color,alpha)
 }
 halo(c,48,color,waveOpacity*(.25+glow*.64)*fade)
 c.restore()
}

export const waveAge=(p:Player)=>(WAVE_TICKS-p.wave)*REAL_STEP

export function laughFrame(age:number){
  if(age<.15)return Math.round(age*60)
  if(age<.58)return Math.round(9+6*Math.sin((age-.15)/.43*Math.PI*2)**2)
  return Math.round(9*unit(1-(age-.58)/.18))
}

export function laughter(c:Ctx,age:number,reduced:boolean){
  if(age>=.48)return
  c.save()
  c.globalAlpha=unit(1-(age-.29)*6)
  const offset=reduced?0:Math.sin(age*32)*2
  c.fillStyle='#ffe57a';c.font='italic 900 10px system-ui'
  c.strokeStyle='#482a0c';c.lineWidth=1.6
  c.strokeText('哈',11,-54+offset);c.fillText('哈',11,-54+offset)
  if(age>.12){c.strokeText('哈',22,-62-offset);c.fillText('哈',22,-62-offset)}
  c.restore()
}

// The shrinking ring shows both sides which return is about to leave.
export function laughCue(c:Ctx,x:number,y:number,age:number,smash:boolean,reduced:boolean){
  const color=smash?gold:aqua
  const progress=unit(age/(LAUGH_STOP*REAL_STEP))
  c.save()
  c.beginPath()
  c.arc(x,y,reduced?11:9+10*(1-progress),0,full)
  c.strokeStyle=color.ink
  c.lineWidth=2.6
  c.stroke()
  c.strokeStyle=color.light
  c.lineWidth=1.35
  c.stroke()
  c.restore()
}

function note(c:Ctx,x:number,y:number,s:number){
  c.save()
  c.translate(x,y)
  c.scale(s,s)
  c.rotate(-.17)
  const shape=new Path2D()
  shape.ellipse(-1.8,4,4,2.8,-.35,0,full)
  shape.moveTo(.2,4)
  shape.lineTo(.2,-8)
  shape.bezierCurveTo(3,-6,10,-6,6,0)
  shape.quadraticCurveTo(6,-3,2,-3)
  shape.lineTo(2,4)
  shape.closePath()
  c.strokeStyle='#70320c'
  c.lineWidth=2.3
  c.stroke(shape)
  c.fillStyle='#fff396'
  c.fill(shape)
  c.restore()
}

// The staff passes behind the net and players. The persistent note stays
// near the head, independently of the short portrait and wave timers.
export function encoreStaff(c:Ctx,x:number,y:number,dir:number,age:number){
  const t=unit((age-.1)/.68)
  if(!t||t===1)return
  const end=(dir===1?480-x:x)+60
  const reach=end*(1-(1-t)**2)
  const alpha=unit(t*5)*unit((1-t)*4)
  c.save()
  c.translate(x,y)
  c.scale(dir,1)
  const curve=(d:number)=>12+18*Math.sin(.025*d-3*t)-d*.07
  c.strokeStyle='#ffdf79'
  c.lineWidth=.65
  c.globalAlpha=.57*alpha
  c.beginPath()
  for(let j=-2;j<=2;j++){
    c.moveTo(0,curve(0)+3*j)
    for(let d=5;d<reach;d+=5)c.lineTo(d,curve(d)+3*j)
  }
  c.stroke()
  for(let i=0;i<12;i++){
    const d=reach-39*i
    if(d<0)break
    c.globalAlpha=alpha*unit(d/44)*unit(1-i/12)
    note(c,d,curve(d)+Math.sin(i*2.4)*5,.65)
  }
  c.restore()
}

// Keep both captions on their own half even when the frogs meet at the net.
export function encoreText(c:Ctx,x:number,height:number,text:string,ready:boolean){
  const half=x<NET?0:NET
  const cx=Math.max(half+34,Math.min(half+NET-34,x))
  c.save()
  c.translate(Math.round(cx),Math.round(FLOOR-height-77))
  c.font='italic 900 9.6px system-ui'
  c.textAlign='center'
  c.textBaseline='middle'
  c.lineJoin='round'
  c.lineWidth=1.65
  c.strokeStyle='#101632'
  c.strokeText(text,0,0,60)
  c.fillStyle=ready?'#ffda46':'#fffdf4'
  c.fillText(text,0,0,60)
  c.restore()
}

export function encoreMark(c:Ctx,x:number,height:number,time:number,burstAge:number|null,reduced:boolean){
  c.save()
  c.translate(x,FLOOR-height-84)
  if(burstAge===null){
    if(!reduced)c.translate(0,1.6*Math.cos(time*6))
    halo(c,13,gold,.72)
    c.globalAlpha=1
    note(c,0,0,1)
  }else if(!reduced&&burstAge<.24){
    const f=burstAge/.24
    c.globalAlpha=1-f
    for(let i=0;i<8;i++){
      c.rotate(full/8)
      c.fillStyle=i%2?'#ffbb43':'#fff4a9'
      c.fillRect(-1,3+18*(1-(1-f)**2),2,5*(1-f))
    }
  }
  c.restore()
}

// Submit the same sheet, CJK glyphs, paths and gradients at match scale
// while loading. Keep the temporary canvas out of the live scene.
export function warmLaugh(sheets:Sheets){
  const c=surface(480*3,252*3)
  c.scale(3,3)
  soundwave(c,120,157,.27,true,false)
  soundwave(c,360,157,.18,false,false)
  laughCue(c,180,100,.08,true,false)
  encoreStaff(c,120,157,1,.4)
  encoreMark(c,120,0,0,null,false)
  encoreText(c,120,0,'免费再笑一次',false)
  encoreText(c,360,0,'按 L 再笑一次',true)
  c.translate(110,206)
  drawCell(c,sheets,{sheet:'laugh',index:9})
  laughter(c,.2,false)
  if(typeof createImageBitmap==='function'){
    void createImageBitmap(c.canvas).then(bitmap=>bitmap.close()).catch(()=>{})
  }
}

export function awaken(c:Ctx,t:number,color:string){
  c.strokeStyle=color
  for(let i=0;i<3;i++){
    c.beginPath()
    c.ellipse(0,24-i*3,14+20*t+i*6,4+i,0,0,full)
    c.lineWidth=1.5-i*.36
    c.stroke()
  }
}
