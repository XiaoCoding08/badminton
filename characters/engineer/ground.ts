import {frame} from '../common/frames.ts'
import type {Swing} from '../../client/impact.ts'

// Register the front boot, not the hip. The shoulder bearing and both
// thrusters travel with the torso as weight passes from heel to toe.
// Each cell is a complete pose. Palm centres are in source pixels.
function planted(sheet:string,cell:number,toe:number,floor:number,unit:number,x?:number,y?:number){
  const split=sheet==='pivot'?581:627
  const left=cell%2*627
  return frame(sheet,left,cell<2?0:split,left+627,cell<2?split:1254,toe-12.7*unit,floor,unit,x,y)
}

export const groundFrames={
  guard:planted('brace',0,458,594,10.02),
  check:planted('brace',1,1034,594,10.05,1056,141),
  rock:planted('brace',2,486,1219,10.2),
  point:planted('brace',3,1074,1219,10.1),
  drawBack:planted('pivot',0,495,573,9.38),
  driveHip:planted('pivot',1,1084,573,9.26),
  leadElbow:planted('pivot',2,489,1225,9.32),
  reachUp:planted('pivot',3,1096,1225,9.28,898,627),
  meet:planted('power',0,449,619,8.56,370,54),
  accelerate:planted('power',1,1055,619,8.56,1098,77),
  diagonal:planted('power',2,454,1222,8.68,528,769),
  level:planted('power',3,1059,1221,8.75,1161,858),
  drive:planted('carry',0,460,593,9.77,544,90),
  sweepDown:planted('carry',1,1065,593,9.95,1151,327),
  drawIn:planted('carry',2,495,1222,10.05),
  farHip:planted('carry',3,1110,1221,10.05),
  pivotBack:planted('reset',0,470,589,9.95),
  unwind:planted('reset',1,1077,589,9.92,1073,378),
  easeBack:planted('reset',2,470,1218,9.94,442,969),
  square:planted('reset',3,1092,1218,9.99),
  floorSave:planted('scoop',0,448,572,10.18,491,513),
  knee:planted('scoop',1,1068,572,10.12,1110,386),
  waist:planted('scoop',2,445,1210,10.16,489,904),
  liftOut:planted('scoop',3,1064,1214,10.08,1150,802),
  // A long intercept changes the support foot. Register the rear boot
  // through extension and let the front foot step out with the palm.
  stepHigh:frame('reach',0,0,580,627,151,589,8.96,520,152),
  stepFlat:frame('reach',512,0,1254,627,746,589,9.07,1202,268),
  stepLow:frame('reach',0,627,672,1254,187,1173,9.07,624,904),
  stepFold:frame('reach',640,627,1254,1254,879,1173,9.07,1154,915),
  behind:frame('save',627,627,1254,1254,962,1210,9.88,705,1104),
  lunge:frame('save',627,0,1254,627,878,580,9.88,1172,536),
  block:frame('save',0,627,627,1254,260,1210,9.91,558,909)
}
type Pose=keyof typeof groundFrames
export const groundLead=.19
const load:readonly [number,Pose][]=[
  [-groundLead,'guard'],[-.162,'rock'],[-.132,'point'],[-.104,'drawBack'],
  [-.079,'driveHip'],[-.052,'leadElbow'],[-.023,'reachUp']
]
const overhead=['meet','accelerate','diagonal','level','sweepDown','drawIn','farHip',
  'pivotBack','unwind','easeBack','square'] as const
const lift=['floorSave','knee','waist','liftOut','check','square'] as const
const short=['check','easeBack','square'] as const

function closest<T extends Pose>(poses:readonly T[],hit:Swing):T{
  let best=poses[0],distance=Infinity
  for(const name of poses){
    const tip=groundFrames[name].tip!
    const d=(tip.x-hit.ahead)**2+1.6*(tip.y+hit.height)**2
    if(d<distance){distance=d;best=name}
  }
  return best
}

// Stay on the same arc from the actual contact angle. Shorten the
// finish on blocks and rise from the knee on a scoop. No landing cels.
function follow(path:readonly Pose[],age:number,first=0):Pose{
  const i=first+Math.floor(Math.max(0,age)*(path.length-first)/.21)
  return path[Math.min(i,path.length-1)]
}
export function groundPose(age:number,hit?:Swing):Pose{
  if(!hit){
    if(age>=0)return follow(overhead,age)
    let pose=load[0][1]
    for(const [time,name] of load){
      if(age<time)break
      pose=name
    }
    return pose
  }
  if(hit.ahead< -5)return follow(['behind','easeBack','square'],age)
  if(hit.ahead>=36&&hit.height>=20){
    const start=closest(['stepHigh','stepFlat','stepLow'],hit)
    const path=['stepHigh','stepFlat','stepLow','stepFold','unwind','easeBack','square'] as const
    return follow(path,age,path.indexOf(start))
  }
  if(hit.kind==='block'){
    const start=closest(['block','check','waist','liftOut'],hit)
    return follow([start,'easeBack','square'],age)
  }
  if(hit.height<32){
    const start=closest(['floorSave','knee','waist','lunge'],hit)
    if(start==='lunge')return follow(['lunge','knee','waist','liftOut','check','square'],age)
    return follow(lift,age,lift.indexOf(start))
  }
  if(hit.kind==='serve'||(hit.kind==='drop'&&hit.height<50)){
    const start=closest(['check','block','liftOut','level'],hit)
    return start==='check'?follow(short,age):follow([start,...short],age)
  }
  if(hit.height<50){
    const start=closest(['drive','level','sweepDown'],hit)
    const path=['drive','level','sweepDown','drawIn','unwind','easeBack','square'] as const
    return follow(path,age,path.indexOf(start))
  }
  const start=closest(['meet','accelerate','diagonal'],hit)
  return follow(overhead,age,overhead.indexOf(start))
}
