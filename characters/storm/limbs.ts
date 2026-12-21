import {surface,type Ctx} from '../../client/pixels'
import {ease,jumpLeg} from '../common/jump'
import type {Overhead} from '../common/overhead'

// The atlas only contains the front of the cuirass. Draw overlapping
// plates on its reverse once, at the same pixel density as the cutouts.
function backPlate(){
  const c=surface(54,48)
  c.translate(27,44)
  function panel(fill:string,points:number[]){
    c.beginPath()
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    c.closePath()
    c.fillStyle=fill
    c.fill()
  }
  const ink='#120f23'
  panel(ink,[-26,-33,-15,-43,14,-42,26,-31,18,-3,12,3,-15,3,-20,-7])
  for(let i=0;i<3;i++){
    const y=-8*i,w=17+3*i
    panel('#9c5313',[-w,y-12,0,y-6,w,y-12,w-1,y-6,0,y+1,1-w,y-6])
    panel('#ffce42',[-w,y-10,0,y-4,w,y-10,w-2,y-7,0,y,1-w,y-7])
    panel('#252039',[-w,y-16,w,y-16,w-1,y-9,0,y-2,1-w,y-9])
    panel('#4d4162',[2-w,y-14,0,y-9,0,y-4,2-w,y-10])
    panel(ink,[0,y-9,w-2,y-14,w-2,y-10,0,y-4])
  }
  panel(ink,[-14,-32,0,-41,14,-32,11,-22,0,-11,-12,-21])
  panel('#eea21b',[-12,-32,0,-39,12,-32,10,-23,0,-13,-10,-23])
  panel('#14214d',[-10,-31,0,-37,10,-31,8,-24,0,-16,-8,-24])
  panel('#39c8ff',[1,-35,-6,-25,-1,-25,-3,-19,6,-29,1,-29])
  return c.canvas
}

// Cut the articulated parts once, in original atlas coordinates. Each
// piece rotates around its own joint, not the middle of its bounding box.
export function cutter(atlas:CanvasImageSource,unit:number){
  return function part(px:number,py:number,points:number[]){
    const c=surface(180,180)
    c.imageSmoothingEnabled=true
    c.imageSmoothingQuality='high'
    c.translate(90,90)
    c.scale(3/unit,3/unit)
    c.translate(-px,-py)
    c.beginPath()
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    c.closePath()
    c.clip()
    c.drawImage(atlas,0,0)
    const pixels=c.getImageData(0,0,180,180)
    for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=pixels.data[i]>=119?255:0
    c.putImageData(pixels,0,0)
    const image=c.canvas
    return (out:Ctx,x:number,y:number,angle=0,sx=1,sy=1)=>{
      out.save()
      out.translate(x,y)
      out.rotate(angle)
      out.scale(sx,sy)
      out.drawImage(image,-30,-30,60,60)
      out.restore()
    }
  }
}
export function prepareLimbs(atlas:CanvasImageSource){
  const part=cutter(atlas,6)
  return {
    back:backPlate(),
    chest:part(164,771,[116,715,138,696,205,707,207,741,196,772,148,781,117,753]),
    head:part(771,703,[644,627,840,627,840,720,813,718,792,701,776,689,748,678,721,687,702,709,641,750]),
    mane:part(771,703,[663,648,741,642,755,664,772,675,797,681,796,696,775,692,749,679,723,686,694,722,650,752]),
    pad:part(747,705,[710,706,721,690,748,680,775,689,784,707,770,724,749,712,712,714]),
    arm:part(475,1054,[449,1057,456,1043,473,1031,493,1036,512,1037,530,1033,532,1074,507,1073,487,1072,469,1075,455,1070]),
    bracer:part(523,1054,[510,1038,533,1032,569,1035,569,1072,533,1075,510,1067]),
    fist:part(581,1054,[566,1035,601,1031,601,1076,565,1076]),
    belt:part(468,1096,[424,1088,445,1083,487,1085,495,1104,462,1107,441,1135,395,1122]),
    sash:part(457,1098,[313,1105,428,1087,458,1089,458,1102,417,1121,382,1162,312,1162]),
    wrap:part(442,1095,[425,1088,457,1089,459,1101,424,1104]),
    thigh:part(783,189,[751,198,762,195,773,182,797,183,809,190,819,206,823,215,820,231,813,239,797,246,785,240,763,237,755,230,749,216]),
    flap:part(177,806,[158,793,194,791,197,830,179,842,155,831]),
    skirt:part(145,794,[137,794,164,785,148,824,130,844,107,831]),
    shin:part(778,232,[758,234,768,226,787,225,802,234,801,247,792,258,783,271,777,282,754,281,761,256]),
    boot:part(770,277,[754,268,783,266,793,274,812,276,814,298,748,298,747,281])

  }
}
type Limbs=ReturnType<typeof prepareLimbs>

function armor(c:Ctx,parts:Limbs,a:Overhead,belt:number){
  const {back,lean,hipX,shoulders}=a
  c.save()
  c.translate(hipX,-belt)
  c.rotate(lean)
  // The vertical seam travels from the rear outline to the leading
  // shoulder. Both surfaces share the same spine and belt pivot.
  if(back>0)c.drawImage(parts.back,-8-2*back,-14.65,19*back,16)
  if(back<1)parts.chest(c,7*back,0,0,(.98+.19*Math.cos(shoulders))*(1-back))
  c.restore()
}

function waist(c:Ctx,parts:Limbs,a:Overhead,belt:number){
  const {hipX,hips,waistTurn:u}=a
  const angle=.15*Math.sin(hips)
  if(a.jump){
    parts.skirt(c,hipX+2*u,-belt,angle-.48*u,1.05,1.1)
    if(u<1)parts.flap(c,hipX+2+5*u,3-belt,-.2,1-u,1.1)
    if(u>0)parts.skirt(c,hipX+5*u,1-belt,.17,-.83*u,.93)
  }
  parts.wrap(c,hipX,-belt,angle,2.45,1.2)
  if(u<1)parts.belt(c,hipX+2.4*Math.cos(hips)+6*u,-belt,angle,1-u)
  const trail=!a.jump?0:a.jump.landing===undefined?-.0008*a.jump.vy:
    .22*(1-ease(a.jump.landing,0,.14))
  parts.sash(c,hipX-1+3*u,-belt,angle-.54*u+.5*a.back+trail,1+.09*u)
}

// Only the forearm foreshortens. Keep the closed fist centered on
// the grip even as the elbow turns inwards or bends to recover.
function forearm(c:Ctx,parts:Limbs,x:number,y:number,angle:number,length:number,showFist=true){
  parts.bracer(c,x,y,angle,(length-2.1)/7.5)
  if(showFist)parts.fist(c,x+length*Math.cos(angle),y+length*Math.sin(angle),angle)
}

export function drawOverhead(c:Ctx,parts:Limbs,a:Overhead,belt:number){
  const {hipX,hips,lean,shoulders,shoulderX,shoulderY,freeX,freeAngle,turnIn,back}=a
  const tucked=a.tucked
  if(tucked)parts.fist(c,a.bat.x,a.bat.y,a.lower)
  if(a.jump){
    for(const side of [-1,1] as const){
      const leg=jumpLeg(side,a.jump,a.t,hipX,hips,a.waistTurn)
      c.save()
      if(side<0)c.filter='brightness(64%)'
      parts.thigh(c,leg.x,leg.y,-leg.a+.04,.88,1.52)
      parts.shin(c,leg.kx,leg.ky,-leg.b-.18,1,1.43)
      parts.boot(c,leg.ankleX,leg.ankleY,leg.shoe)
      c.restore()
    }
  }
  const farY=-belt-10+2*Math.sin(shoulders)-3*back
  const bend=freeAngle-a.freeBend
  parts.arm(c,freeX,farY,freeAngle,.87,.89)
  forearm(c,parts,freeX+7.2*Math.cos(freeAngle),farY+7.2*Math.sin(freeAngle),bend,8.5)
  if(back>0)parts.pad(c,freeX,farY-1,-.36,back,1)
  armor(c,parts,a,belt)
  waist(c,parts,a,belt)
  const headX=a.chestX-.8*turnIn,headY=-belt-11.3-1.6*turnIn
  const tilt=lean*.5-.27*turnIn
  if(back>0)parts.mane(c,headX,headY+2,tilt-.21,.8*back,1)
  parts.head(c,headX,headY,tilt,1-.27*turnIn)
  parts.mane(c,headX+1+2.8*turnIn,headY+4.1-1.5*turnIn,tilt-.14-.32*turnIn,.83-.05*turnIn,1.1)
  parts.arm(c,shoulderX,shoulderY,a.upper,a.upperLength/8,1.08)
  parts.pad(c,shoulderX-2.7+1.7*back,shoulderY+.5,.19*Math.sin(shoulders)+.4*back,1.1+.1*back,1.13)
  // The near shoulder passes in front of the chin. Keep the elbow
  // visible while the hand disappears around the far side of the waist.
  forearm(c,parts,a.elbowX,a.elbowY,a.lower,a.foreLength,!tucked)
}
