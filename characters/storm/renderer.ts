import {heavy,type Swing} from '../../client/impact'
import {mantle} from './effects'
import {type Ctx, surface} from '../../client/pixels'
import {frames,makePose,grip,waist,runningGrip,strideOffset,strideLift,strideWidth,beltOffset} from './animation'
import {jumpBelt} from '../common/jump'
import {overhead} from '../common/overhead'
import {prepareLimbs,drawOverhead} from './limbs'
import {sweep,type DrawBody} from '../common/render'

let sprites:HTMLCanvasElement[]=[]
let champion:HTMLCanvasElement
let limbs:ReturnType<typeof prepareLimbs>
const center=102,base=168,scale=3

export function prepare(sheets:Record<string,CanvasImageSource>){
  const atlas=sheets['emperor-sheet-v2'], idle=sheets['emperor-idle-v3']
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

export const draw:DrawBody=(c,p,t,motion)=>{
  const {id,feet,hit,age,progress,freeSwing,reduced}=motion
  const offset=beltOffset(id,feet,progress)/scale
  const [sx,sy,width,,root,foot]=frames[id]
  const crownX=(sx+width/2-root)/6
  // The ceremonial stance already includes its racket and halo.
  const proud=id===8&&!p.stun&&!hit&&freeSwing===undefined
  const pose=sprites[id]
  if(age!==undefined){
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
}
