import type {Swing} from '../../client/impact.ts'
import type {engineerFrames} from './drafts.ts'
import {plantedFrame} from '../common/ground.ts'
import {tips} from './tips.ts'

type Pose=keyof typeof engineerFrames
export const groundLead=.19
const load:readonly [number,Pose][]=[
  [-groundLead,'guard'],[-.16,'braceUp'],[-.135,'rock'],[-.109,'point'],
  [-.084,'drawBack'],[-.06,'driveHip'],[-.04,'leadElbow'],[-.021,'reachUp']
]
const overhead=['meet','accelerate','diagonal','level','sweepDown','dipPalm','drawIn','farHip',
  'finishTurn','pivotBack','releaseElbow','unwind','easeBack','lowerArm','restArms','square'] as const
// 16 rig poses, in 60 Hz ticks relative to palm contact.
const lift:readonly [number,Pose][]=[
  [-21,'liftReady'],[-15,'liftLoad'],[-10,'liftDraw'],[-6,'liftDrop'],[-3,'liftSwing'],[-1,'floorSave'],
  [0,'knee'],[1,'liftSend'],[2,'liftExtend'],[4,'liftBend'],[7,'liftCross'],[11,'liftTurn'],
  [19,'liftRelease'],[23,'liftLower'],[27,'liftRelax'],[32,'liftReset']
]
export const liftSequence=lift.map(([,name])=>name)
export const liftLead=-lift[0][0]/60
export function liftPose(age:number,hit?:Swing):Pose{
  // An unconfirmed pickup can load but never swing through the shuttle.
  const tick=hit?age*60+(hit.height<12?-1:hit.height>=29?1:0):Math.min(-1,age*60)
  let pose=lift[0][1]
  for(const [at,name] of lift){
    if(tick<at)break
    pose=name
  }
  return pose
}
const short=['check','easeBack','square'] as const

function closest<T extends Pose>(poses:readonly T[],hit:Swing):T{
  let best=poses[0],distance=Infinity
  for(const name of poses){
    const tip=tips[name]!
    const d=(tip.x-hit.ahead)**2+1.6*(tip.y+hit.height)**2
    if(d<distance){distance=d;best=name}
  }
  return best
}

// Stay on the same arc from the actual contact angle. Shorten the
// finish on blocks and rise from the knee on a scoop. No landing cels.
export function groundPose(age:number,hit?:Swing):Pose{
  if(!hit){
    if(age>=0)return plantedFrame(overhead,age,'finishTurn')
    let pose=load[0][1]
    for(const [time,name] of load){
      if(age<time)break
      pose=name
    }
    return pose
  }
  if(hit.ahead< -5)return plantedFrame(['behind','easeBack','square'],age,'behind')
  if(hit.ahead>=36&&hit.height>=20){
    const start=closest(['stepHigh','stepFlat','stepLow'],hit)
    const path=['stepHigh','stepFlat','stepLow','stepFold','unwind','easeBack','square'] as const
    return plantedFrame(path,age,'stepFold',path.indexOf(start))
  }
  if(hit.kind==='block'){
    const start=closest(['block','check','waist','liftOut'],hit)
    return plantedFrame([start,'easeBack','square'],age,start)
  }
  if(hit.height<32&&hit.kind!=='serve'){
    if(hit.ahead>24&&closest(['floorSave','knee','lunge'],hit)==='lunge'){
      return plantedFrame(['lunge','knee','liftSend','liftExtend','liftLower','liftReset'],age,'liftExtend')
    }
    return liftPose(age,hit)
  }
  if(hit.kind==='serve'||(hit.kind==='drop'&&hit.height<50)){
    const start=closest(['check','block','liftOut','level'],hit)
    return plantedFrame(start==='check'?short:[start,...short],age,start)
  }
  if(hit.height<50){
    const start=closest(['drive','level','sweepDown'],hit)
    const path=['drive','level','sweepDown','drawIn','unwind','easeBack','square'] as const
    return plantedFrame(path,age,'drawIn',path.indexOf(start))
  }
  const start=closest(['meet','accelerate','diagonal'],hit)
  return plantedFrame(overhead,age,'finishTurn',overhead.indexOf(start))
}

export const groundSequence=[...load.map(([,name])=>name),...overhead]
