import {runningArm} from '../common/frames.ts'
import {surface} from '../../client/pixels.ts'

// Source rect, belt axis and floor, then the right palm and resting racket head.
// A stride in flight keeps its virtual baseline below both boots.
export const frames=[
  [  7,  1,255,302,148,299,  78, 165,   3, 119],
  [311,  1,306,262,461,286, 378, 126, 300, 101],
  [650,  1,240,301,782,297, 780, 165, 693, 130],
  [973,  1,218,300,1092,296,1089, 160,1002, 124],
  [  6,312,260,303,145,611,  82, 469,   2, 418],
  [307,313,312,277,458,600, 382, 449, 298, 421],
  [645,313,251,303,780,611, 768, 468, 682, 423],
  [957,313,252,307,1089,614,1081, 478, 996, 441],
  [ 14,627,241,309,147,932,  94, 806,   2, 744],
  [319,665,259,270,448,930, 393, 834, 493, 789],
  [638,630,243,281,766,926, 695, 777, 620, 718],
  [972,623,248,288,1101,916,1049, 648, 969, 614],
  [  7,947,252,303,141,1246, 235, 971, 309, 926],
  [316,949,285,286,447,1243, 579,1054, 663,1058],
  [626,970,247,281,743,1247, 848,1152, 913,1209],
  [930,1007,299,241,1062,1244,1013,1166,1125,1153],
] as const

// Heights of the belt buckle (in 3x canvas pixels), used to keep a moving
// player's original footwork under an independently selected striking pose.
export const waist=[75,68,73,73,73,67,73,73,79,59,82,82,79,76,65,41]
// The same boot supports the body for three frames between airborne steps.
// Move its sole from +8 to -28 as the belt travels 36 court units.
const sole=[-18,0,0,-7,-19,0,-5,-8]
export function strideOffset(id:number,progress:number){
  const phase=(id+2)%4
  if(id>=8)return 0
  // In flight, bring the trailing boot through before the next plant.
  if(phase===3)return -8+10*progress
  return 8-12*(phase+progress)-sole[id]
}

export function strideWidth(id:number,progress:number){
  if(id!==1&&id!==5)return 1
  return .78+.14*Math.sin(Math.PI*progress)-.18*progress
}

// Let the hips rise during flight and settle over the supporting foot.
// The long split poses in the atlas actually have the lowest drawn belt.
export function strideLift(id:number,progress:number){
  if(id>=8)return 0
  return 75+Math.round(4*Math.cos((id+progress-1.5)*Math.PI/2))-waist[id]
}

// Carry the racket in front of the belt throughout the stride. The other
// four arm drawings are sprinter poses with the fist behind the hip.
export function grip(id:number){
  const [,,,,root,foot,hx,hy,rx,ry]=frames[id]
  return {x:(hx-root)/6,y:(hy-foot)/6,dx:(rx-hx)/6,dy:(ry-hy)/6}
}

export function beltOffset(id:number,feet:number|undefined,progress:number){
  return feet===undefined?0:waist[id]-waist[feet]-strideLift(feet,progress)
}

export function runningGrip(feet:number,progress:number){
  const arm=runningArm[feet]
  const hand=grip(arm)
  const angle=-.59+.09*Math.sin((feet+progress)*Math.PI/2)
  return {x:hand.x,y:hand.y+beltOffset(arm,feet,progress)/3,
    dx:19*Math.cos(angle),dy:19*Math.sin(angle)}
}

export function makePose(atlas:CanvasImageSource,index:number){
  const [sx,sy,w,h,root,y]=frames[index]
  const c=surface(206,176)
  c.imageSmoothingEnabled=true
  c.imageSmoothingQuality='high'
  c.drawImage(atlas,sx,sy,w,h,Math.round(102+(sx-root)/2),Math.round(168+(sy-y)/2),Math.round(w/2),Math.round(h/2))
  // Pixel-art alpha test at load time, before tinting or outlining the pose.
  const pixels=c.getImageData(0,0,206,176)
  for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=pixels.data[i]>=119?255:0
  c.putImageData(pixels,0,0)
  return c.canvas
}
