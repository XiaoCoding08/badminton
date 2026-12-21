import {type Player, FLOOR, STUN, KNOCK, SLOW} from '../shared/match'
import {heavy,type Swing} from './impact'
import {mantle} from './storm'
import {type Ctx, ink, surface, oval, box, line, label} from './pixels'
import {frames,makePose,grip,waist,runningArm,runningGrip,strideOffset,strideLift,strideWidth,beltOffset} from '../motion/poses'
import {jumpBelt} from '../motion/jump'
import {overhead,overheadAge} from '../motion/overhead'
import {prepareLimbs,drawOverhead} from '../motion/limbs'
import {magicianPose} from '../motion/magicianPose'
import {drawMagician,prepareMagician} from '../motion/magician'

import {engineerPose,engineerFrames,type MechFrame} from '../motion/engineerPose'
import {prepareFrames} from '../motion/prepareFrames'

let engineer:ReturnType<typeof prepareFrames<MechFrame>>|undefined
export function prepareEngineerSprites(sheets:Record<string,CanvasImageSource>){
  engineer=prepareFrames(sheets,engineerFrames,{stride:244})
}

const teams=[
  {a:'#2875ff',b:'#153794',light:'#64eaff'},
  {a:'#ff494d',b:'#a01e45',light:'#ff9c76'}
]
let sprites:HTMLCanvasElement[]=[]
let champion:HTMLCanvasElement
let limbs:ReturnType<typeof prepareLimbs>
let magician:ReturnType<typeof prepareMagician>|undefined
const center=102,base=168,scale=3

export function prepareMagicianSprites(sheets:Record<string,CanvasImageSource>){
  magician=prepareMagician(sheets)
}

export function preparePlayers(atlas:CanvasImageSource,idle:CanvasImageSource){
  const king=surface(180,180)
  king.imageSmoothingEnabled=true
  king.imageSmoothingQuality='high'
  king.drawImage(idle,0,0,180,180)
  limbs=prepareLimbs(atlas)
  champion=king.canvas
  sprites=frames.map((_,i)=>{
    const pose=makePose(atlas,i)
    const c=surface(pose.width,pose.height)
    c.drawImage(pose,-2,-1)
    c.globalCompositeOperation='source-in'
    c.fillStyle='#78ebffbd'
    c.fillRect(0,0,pose.width,pose.height)
    c.globalCompositeOperation='source-over'
    c.drawImage(pose,0,0)
    return c.canvas
  })
}

// A hit can combine a lunging upper body with planted or running legs.
// The new atlas has empty hands, so preserve the entire front gauntlet.
function torso(c:Ctx,pose:HTMLCanvasElement,id:number,feet:number|undefined,progress:number,legsOnly=false){
  if(feet===undefined){
    c.drawImage(pose,-center/scale,-base/scale,pose.width/scale,pose.height/scale)
    return
  }
  const lift=strideLift(feet,progress)
  const top=base-waist[feet]
  c.save()
  c.scale(1/scale,1/scale)
  c.translate(-center,-base)
  c.save()
  // Pin the belt seam while the supporting leg passes underneath it.
  const slope=strideOffset(feet,progress)*scale/waist[feet]
  const stretch=lift/waist[feet]
  const width=strideWidth(feet,progress)
  c.transform(width,0,slope,1+stretch,center*(1-width)-top*slope,-base*stretch)
  c.beginPath()
  // The free hand overlaps the front knee at a different height in each
  // stance. In particular, a long stride brings the boot above the shin.
  const knee=feet===15?34:feet===8?25:feet===9?11:12
  c.moveTo(0,top)
  c.lineTo(center+24,top)
  if(knee>12)c.lineTo(center+35,top+12)
  c.lineTo(center+35,top+knee)
  c.lineTo(206,top+knee)
  c.lineTo(206,176)
  c.lineTo(0,176)
  c.clip()
  c.drawImage(sprites[feet],0,0)
  c.restore()
  c.translate(0,-lift)
  // Borrow the unobstructed sash from the overhead frame. On the planted
  // poses the resting fist is drawn into the fabric below the belt.
  if(feet===8||feet===9||feet===0||feet===4||feet===15){
    c.save()
    c.beginPath()
    c.moveTo(center-43,top+2)
    c.lineTo(center-10,top+2)
    c.lineTo(center-17,top+24)
    c.lineTo(center-43,top+26)
    c.clip()
    c.drawImage(sprites[12],0,waist[12]-waist[feet])
    c.restore()
  }
  if(legsOnly){
    c.restore()
    return
  }
  c.beginPath()
  c.moveTo(0,0)
  c.lineTo(206,0)
  const sleeve=id===14?31:20
  c.lineTo(206,top+sleeve)
  c.lineTo(center+42,top+sleeve)
  c.lineTo(center+30,top+4)
  // The running fist crosses the belt. Keep its knuckles attached to
  // the sleeve even when the legs underneath use a different frame.
  if(id<8){
    const hand=grip(id)
    const x=center+hand.x*scale,y=top+waist[id]+hand.y*scale
    c.lineTo(x+12,y+4)
    c.lineTo(x+7,y+10)
    c.lineTo(x-7,y+10)
    c.lineTo(x-13,y+4)
  }
  c.lineTo(center-24,top+5)
  c.lineTo(center-35,top+13)
  c.lineTo(0,top+13)
  c.clip()
  c.drawImage(pose,0,waist[id]-waist[feet])
  c.restore()
}

// A single taper from the wind-up to the sweet spot. Draw it behind the
// body so a close contact never paints a white stripe over the face.
function sweep(c:Ctx,x:number,y:number,angle:number,reach:number,hit:Swing,span:number){
  if(hit.age>=.15)return
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.globalAlpha=.86*(1-hit.age/.15)
  for(const [r,width,col] of [[reach+2.5,heavy(hit.kind)?3.1:1.9,hit.color],[reach,.92,'#fffbe1']] as const){
    c.fillStyle=col
    c.beginPath()
    c.arc(0,0,r,-span,0,span<0)
    for(let j=0;j<=16;j++){
      const u=j/16,a=-span*u,d=r-width*(1-u)
      c.lineTo(d*Math.cos(a),d*Math.sin(a))
    }
    c.fill()
  }
  c.restore()
}

function strike(c:Ctx,id:number,hit:Swing,feet:number|undefined,progress:number){
  const hand=grip(id)
  const x=hand.x,y=hand.y+beltOffset(id,feet,progress)/scale
  const strong=heavy(hit.kind)
  const soft=hit.kind==='slice'||hit.kind==='drop'||hit.kind==='block'
  const overhead=hit.height>=36
  const hold=strong?.048:soft?.052:.028
  const t=Math.max(0,Math.min(1,(hit.age-hold)/(.21-hold)))
  const f=t*t*(3-2*t)
  if(id===10){
    const dx=Math.min(-3,hit.ahead-x)
    const dy=-hit.height-y
    // Unwrap around the back shoulder, so a low lift goes up behind
    // the player instead of turning through the entire body.
    const start=-Math.PI-Math.atan2(dy,-dx)
    const angle=start+(-2.14-start)*f
    const reach=Math.max(10,Math.min(23,Math.hypot(dx,dy)))*(1-f)+14*f
    sweep(c,x,y,angle,reach,hit,.78)
    return {x,y,angle,reach}
  }
  // Use the original wrist as the reference, including after a change in
  // pose. The hand moves through the shot instead of re-aiming every frame.
  const airborne=feet===undefined&&id>=12&&id<=14
  const first=airborne?(strong||(!soft&&hit.height>37)?12:13):
    overhead?12:hit.height<16?14:13
  const wrist=grip(first)
  const shift=beltOffset(first,feet,progress)/scale
  const u=hit.ahead-wrist.x,v=-hit.height-wrist.y-shift
  const start=Math.max(-2.25,Math.min(1.25,Math.atan2(v,Math.max(overhead?-6:4,u))))
  const finish=strong?.76:soft?(overhead?.19:-.22):overhead?.12:-.98
  const angle=start+(finish-start)*f
  const length=Math.max(10,Math.min(22,Math.hypot(u,v)))
  const reach=length+(11-length)*f
  const direction=strong||overhead?1:-1
  sweep(c,x,y,angle,reach,hit,direction*(strong?1.85:soft?.53:1.12))
  return {x,y,angle,reach}
}

// Gold rim and crossed strings are baked once for both sides.
// The shaft pivots through the fist and reaches the actual contact point.
const strings='#44edff'
const racketHead=makeRacketHead()
function makeRacketHead(){
  const c=surface(42,32)
  c.translate(21,16)
  for(const [r,h,col] of [[20,15,'#0b0819'],[18,13,'#ffb024'],[16,11,'#fff4ac'],[15,10,'#0b1b39']] as const){
    c.fillStyle=col
    c.beginPath()
    c.ellipse(0,0,r,h,0,0,Math.PI*2)
    c.fill()
  }
  c.clip()
  c.beginPath()
  for(let i=-25;i<=25;i+=6){
    c.moveTo(i-10,-10);c.lineTo(i+10,10)
    c.moveTo(i+10,-10);c.lineTo(i-10,10)
  }
  c.lineWidth=1.25
  c.strokeStyle=strings
  c.stroke()
  return c.canvas
}
function racket(c:Ctx,x:number,y:number,angle:number,reach:number,depth?:number){
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  const grip=depth===undefined?1.3:2.2
  c.fillStyle='#100d1c'
  c.fillRect(grip,-1.07,reach-grip,2.14)
  c.fillStyle='#ffce4e'
  c.fillRect(grip,-.53,reach-grip,1.06)
  if(depth===undefined)c.fillRect(-3.5,-.96,1.35,1.92)
  c.translate(reach,0)
  if(depth)c.scale(1-.32*depth,1-.5*depth)
  c.drawImage(racketHead,-6,-4.5,12,9)
  c.restore()
}

function carry(id:number,feet:number|undefined,progress:number,height:number){
  const {x,y,dx,dy}=feet===undefined?grip(id):runningGrip(feet,progress)
  let angle=Math.atan2(dy,dx)
  if(id===10)angle=-1.54-.88*Math.min(1,height/30)
  if(id===11)angle+=.39*Math.max(0,(height-30)/23)
  return {x,y,angle,reach:Math.hypot(dx,dy)}
}

// The orange timer tracks the actual debuff, including freezes and replay.
function drawSlow(c:Ctx,p:Player,x:number,y:number,reduced:boolean){
  const left=Math.ceil(30*p.slow/SLOW)
  box(c,x-16,FLOOR+5,32,4,'#391d29')
  box(c,x-15,FLOOR+6,left,2,'#ff8b26')
  box(c,x-16+left,FLOOR+6,1,2,'#fff6ac')
  const fall=reduced?0:Math.floor((SLOW-p.slow)%36/9)
  for(const sign of [-1,1]){
    const u=x+sign*19
    for(const top of [-15,-10]){
      const v=y+fall+top
      for(const dir of [-1,1]){
        line(c,u-1,v+3,u+4*dir-1,v,ink,3)
        line(c,u,v+3,u+4*dir,v,'#ffbc42',2)
      }
    }
  }
  if(!p.knock||reduced)return
  const f=p.knock/KNOCK
  // Hot streaks trail the retreat, with a short skid along the floor.
  for(let i=0;i<5;i++){
    const u=x+p.facing*(8+i%2*6),v=y-12-i*7
    const length=(25+i%3*9)*f
    line(c,u,v,u+p.facing*length,v,'#f67425',2)
    line(c,u,v,u+p.facing*length*.65,v,'#fff7bd')
  }
  if(!p.height){
    for(let i=0;i<6;i++){
      const u=x+p.facing*(1-f)*(22+i*7)
      const v=FLOOR-1-Math.sin(f*Math.PI)*(i%3*4+1)
      line(c,u,v,u+p.facing*(3+i),v-1,i%2?'#ff9e24':'#fff6bc',2)
    }
  }
}

type PlayerMotion={
  celebrate?:boolean, tag?:boolean,
  hit?:Swing, feet?:number, freeSwing?:number, progress?:number, turnTime?:number, landing?:number,
  reduced?:boolean
}

export function drawPlayer(c:Ctx,p:Player,id:number,t:number,motion:PlayerMotion={}){
  const {celebrate,tag,hit,freeSwing,progress=.5,reduced}=motion
  let {feet}=motion
  if(id<8){
    feet=id
    id=runningArm[id]
  }
  // The reaching hand on crouch frames is the free left hand. Keep the
  // planted legs but use the right-arm forehand for low and flat returns.
  if(hit&&motion.landing===undefined&&(id===9||id===15)){
    feet??=id
    id=id===15?14:13
  }
  const col=teams[p.side]
  const x=Math.round(p.x*scale)/scale
  const y=FLOOR-Math.round(p.height*scale)/scale
  const r=20-Math.round(p.height*.15)
  oval(c,x,FLOOR+1,r,3,'#0a1e4660')
  oval(c,x,FLOOR,r-4,2,'#07163780')
  box(c,x-7,FLOOR+2,15,1,col.a)
  box(c,x-4,FLOOR+2,9,1,col.light)
  if(p.slow)drawSlow(c,p,x,y,!!reduced)
  c.save()
  c.translate(x,y)
  c.scale(p.facing,1)
  if(p.stun&&!hit&&!reduced){
    // Recoil around the planted foot. Do not displace the hit target.
    const age=1-p.stun/STUN
    const recoil=Math.sin(Math.min(1,age*2.7)*Math.PI)
    c.rotate(-.19*recoil)
    c.translate(Math.sin(age*42)*1.25*(1-age),0)
  }
  if(id===8&&!reduced)c.scale(1,(celebrate?1.04:1)+.012*Math.sin(t*4))
  const offset=beltOffset(id,feet,progress)/scale
  const [sx,sy,width,,root,foot]=frames[id]
  const crownX=(sx+width/2-root)/6
  // The ceremonial stance already includes its racket and halo.
  const proud=id===8&&!p.stun&&!hit&&freeSwing===undefined
  const pose=sprites[id]
  const mage=p.hero==='magician'&&magician
  const age=overheadAge(motion)
  if(p.hero==='engineer'&&engineer){
    const action=engineerPose({id,feet,age,hit,progress,height:p.height,vy:p.vy,landing:motion.landing})
    const frame=engineer[action.name]
    c.drawImage(frame.image,action.x+frame.x/3,action.y+frame.y/3,frame.image.width/3,frame.image.height/3)
    if(p.charges&&!reduced){
      for(let i=0;i<5;i++){
        const u=(t*2.7+i*.37)%1
        box(c,-23-u*(9+i*3),-29-i*2-10*u*u,2-u,1,i%2?'#ff9125':'#ffe886')
      }
    }
    for(let i=0;i<p.charges;i++){
      box(c,-27-i*4,-40+i*5,5,5,'#391c19')
      box(c,-26-i*4,-39+i*5,3,3,'#ff9d20')
      box(c,-26-i*4,-39+i*5,2,1,'#fffbc4')
    }
  }else if(mage){
    const frame=magicianPose({id,feet,age,hit,progress,height:p.height,vy:p.vy,landing:motion.landing})
    const {bat}=frame
    if(hit&&bat)sweep(c,bat.x,bat.y,bat.angle,bat.reach,hit,heavy(hit.kind)?1.85:hit.height>36?.78:-.95)
    drawMagician(c,mage,reduced?0:t,frame,p.charges)
  }else if(age!==undefined){
    const jump=feet===undefined?{height:p.height,vy:p.vy,landing:motion.landing}:undefined
    const belt=feet!==undefined?(waist[feet]+strideLift(feet,progress))/scale:jumpBelt(jump)
    const action=overhead(age,belt,hit,jump)
    const bat=action.bat
    mantle(c,p,reduced?0:t,action.chestX-1,-belt-22,strings,false)
    if(hit)sweep(c,bat.x,bat.y,bat.angle,bat.reach,hit,(heavy(hit.kind)?1.85:.86)*(1-bat.depth))
    if(bat.behind)racket(c,bat.x,bat.y,bat.angle,bat.reach,bat.depth)
    if(feet!==undefined)torso(c,pose,id,feet,progress,true)
    drawOverhead(c,limbs,action,belt)
    if(!bat.behind)racket(c,bat.x,bat.y,bat.angle,bat.reach,bat.depth)
  }else{
    mantle(c,p,reduced?0:t,crownX,(sy-foot)/6+offset,strings,proud)
    if(proud)c.drawImage(champion,-31,-178/3,60,60)
    else{
      const bat=hit?strike(c,id,hit,feet,progress):carry(id,feet,progress,p.height)
      torso(c,pose,id,feet,progress)
      racket(c,bat.x,bat.y,bat.angle,bat.reach)
    }
  }
  c.restore()
  if(tag){
    const top=y-79
    box(c,x-11,top,22,12,ink)
    box(c,x-10,top-1,20,14,ink)
    box(c,x-10,top,20,11,col.b)
    box(c,x-10,top,20,10,col.a)
    label(c,(p.side+1)+'P',x-5,top+2,'white')
    for(let j=0;j<5;j++)box(c,x-4+j,top+14+j,9-2*j,1,ink)
    for(let j=0;j<3;j++)box(c,x-2+j,top+15+j,5-2*j,1,col.a)
  }
}

const feather=[
  'kkk.kkk.kkk','kwwkwwwkwwk','kwwwwwwwwwk','.kwdwwwdwk.',
  '.kwdwwwdwk.','..kwdwdwk..','..kwwwwwk..','...kkkkk...',
  '..kyyyyyk..','..kwwwwwk..','..kwwwwdk..','...kdddk...','....kkk....'
]
const featherColors:Record<string,string>={k:ink,w:'#fffef6',d:'#b8d5ea',y:'#ffb819'}
// Sample at pixel centers, with the cork leading the direction of travel.
export function shuttle(c:Ctx,x:number,y:number,angle:number,contrast=false) {
  if(contrast){
    const shade=c.createRadialGradient(x,y,2,x,y,16)
    shade.addColorStop(0,'#07122ceb')
    shade.addColorStop(1,'#07122c00')
    c.fillStyle=shade
    c.fillRect(x-16,y-16,32,32)
  }
  const u=Math.sin(angle),v=-Math.cos(angle)
  for(let j=-13;j<=13;j++)for(let i=-13;i<=13;i++){
    const row=feather[10+Math.round(j*u-i*v)]
    const color=row && featherColors[row[5+Math.round(i*u+j*v)]]
    if(color)box(c,x+i,y+j,1,1,color)
  }
}
