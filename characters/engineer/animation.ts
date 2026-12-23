import {contactPalms,landingSteps,settleDuration,smashFrames,strikeArc,takeoff,windup} from './smash.ts'
import {groundPose,groundSequence,liftPose,liftSequence} from './ground.ts'
import {runFrame,type BodyMotion} from '../common/frames.ts'
import type {engineerFrames} from './drafts.ts'
import {tips} from './tips.ts'

export type MechFrame=keyof typeof engineerFrames
type Sequence=readonly (readonly [number,MechFrame])[]
// The second half plays the same drawings back more slowly as she exhales.
export const breathDuration=2.4
export const breathCycle=[
  [0,'idle'],[.48,'inhale'],[.76,'liftChest'],[1,'fullBreath'],
  [1.48,'liftChest'],[1.86,'inhale']
] as const satisfies Sequence
const steps:MechFrame[]=[
  'stretch','heelR','plant','compressR','lift','pushR','leap','floatR',
  'split','heelL','step','compressL','pass','pushL','spring','floatL'
]
// Travel follows the simulated jump height. The stroke itself is relative
// to contact, so an early or late hit can still meet the shuttle.
const settle:Sequence=landingSteps.map(([tick,name])=>[tick/60,name])
// The clock stops at zero with the shuttle. On release, give the cork
// one paint to clear the fingers before the ram sweeps down across it.
const smashBeats=[0,.024,.044,.064,.089,.114,.14]
const lightBeats=[0,.03,.05,.07,.09,.11,.13]
function sample(sequence:Sequence,t:number){
  let current=sequence[0][1]
  for(const [at,pose] of sequence){
    if(t<at)break
    current=pose
  }
  return current
}

function closest(ahead:number,height:number){
  const names=contactPalms
  let best:typeof names[number]=names[0],distance=Infinity
  for(const name of names){
    const palm=tips[name]!
    const d=(ahead-palm.x)**2+(height+palm.y)**2
    if(d<distance){distance=d;best=name}
  }
  return best
}

export function engineerPose({id,feet,progress,height,vy,age,hit,landing}:BodyMotion,time=0){
  const air=height>0||landing!==undefined
  let name:MechFrame='idle',x=0,y=0
  const elapsed=hit?.age??age
  const heavy=hit?.kind==='perfect'||hit?.kind==='smash'
  const beats=heavy?smashBeats:lightBeats
  const followEnd=beats[6]
  if(!air&&!hit&&id===10)name='load'
  else if(landing!==undefined&&(hit||elapsed===undefined||elapsed>=followEnd)){
    name=landing>=settleDuration?'idle':sample(settle,landing)
  }else if(hit&&!air){
    name=groundPose(hit.age,hit)
  }else if(air){
    if(elapsed!==undefined&&elapsed>=0&&elapsed<followEnd){
      // Start at the contacted palm. Cross the chest quickly, then
      // let descent control the return of the right hand.
      const start=hit?strikeArc.indexOf(closest(hit.ahead,hit.height)):0
      let tick=0
      while(tick<5&&elapsed>=beats[tick+1])tick++
      name=strikeArc[Math.min(5,start+tick)]
    }else if(id===14||elapsed!==undefined&&elapsed>=followEnd){
      name=vy>=0||height>=(heavy?40:43)?'turn':height>=36?'lower':height>=20?'brake':'toe'
    }else if(elapsed!==undefined&&elapsed>=-.14){
      name=sample(windup,elapsed)
    }else{
      name=sample(takeoff,height)
      // Keep the boots grounded through compression, then release the
      // visual offset as the legs extend. Reverse on an empty descent.
      y=height*Math.min(1,Math.max(0,(38-height)/19))
    }
  }else if(id===15&&age!==undefined&&age<0){
    name=liftPose(age)
  }else if(id===9){
    // A buffered defensive stroke waits at chest height. Its live swing
    // timer is not a cue to wind up for another overhead.
    name=elapsed===undefined?'load':'check'
  }else if(elapsed!==undefined)name=groundPose(elapsed)
  else if(feet!==undefined&&feet<8)name=runFrame(steps,feet,progress)
  else if(id===15)name='sink'

  if(name==='idle')name=sample(breathCycle,time%breathDuration)
  const palm=tips[name]
  // Fade contact alignment out only in flight. Never slide a planted boot.
  if(height>0&&hit&&hit.age<followEnd){
    const target=tips[closest(hit.ahead,hit.height)]!
    const dx=hit.ahead-target.x,dy=-hit.height-target.y
    // A 4-unit contact patch already covers the cork. Only move the
    // sprite for the remaining gap, never pull the boots to centre a hit.
    const align=heavy?Math.max(0,1-4/Math.max(1,Math.hypot(dx,dy))):1
    const weight=Math.min(1,(followEnd-hit.age)/(followEnd-beats[1]))
    x=weight*Math.max(-8,Math.min(8,align*dx))
    y=weight*Math.max(-6,Math.min(6,height,align*dy))
  }
  return {name,x,y,palm:palm&&{x:x+palm.x,y:y+palm.y}}
}

export const actions={
  idle:['idle','inhale','liftChest','fullBreath'],
  run:steps,
  ground:groundSequence,
  smash:smashFrames,
  lift:liftSequence,
  reach:['stepHigh','stepFlat','stepLow','stepFold'],
  defence:['behind','lunge','block','drive','sink','waist','liftOut','check']
} satisfies Record<string,MechFrame[]>
