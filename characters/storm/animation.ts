import type {BodyMotion} from '../common/frames.ts'

// Sample the strike more densely than the hold and recovery. The pose clock
// is relative to contact, not to the start of a jump.
const before=[-.14,-.12,-.10,-.084,-.068,-.054,-.042,-.030,-.020,-.010]
const swing=[0,.009,.018,.027,.036,.045,.054,.063,.072,.081,.09,.101,.112,.128,.146,.165,.186,.205]
const air=[-.495,-.34,-.31,-.28,-.25,-.22,-.19,-.16,...before,...swing,.235,.27,.305,.34,.365,.4,.44,.48,.525,.575,.615]
const ground=[...before,...swing]
const low=[0,.026,.048,.065,.083,.103,.12,.14,.16,.18,.2]
const run=Array.from({length:32},(_,i)=>i/4)
export const tracks={
  idle:[0],run,load:[0],land:[0],
  ground,drop:ground,drive:ground,smash:air,slice:air,stretch:air,
  lift:low,block:low,behind:low,serve:low
}
export type Track=keyof typeof tracks
export const landingAt=.365

function at(sheet:Track,t=0){
  const times=tracks[sheet]
  let index=0
  while(index+1<times.length&&times[index+1]<=t+1e-7)index++
  return {sheet,index}
}

export function stormPose(m:BodyMotion){
  const {age,hit,feet,id,height,vy,landing}=m
  if(age!==undefined){
    const soft=hit?.kind==='slice'||hit?.kind==='drop'
    if(feet!==undefined)return at(soft?'drop':hit&&(hit.height<48||hit.ahead>=32)?'drive':'ground',age)
    const sheet=soft?'slice':hit&&(hit.height<50||hit.ahead>=32)?'stretch':'smash'
    if(landing!==undefined)return at(sheet,landingAt+landing)
    // Hold the apex through high contacts and approach the landing pose
    // from the simulated altitude, including a miss or an early strike.
    if(age>.205)return at(sheet,vy>0?.205:.205+.135*Math.min(1,Math.max(0,1-(height-2)/37)))
    return at(sheet,age)
  }
  if(hit)return at(hit.ahead< -5?'behind':hit.kind==='serve'?'serve':
    hit.kind==='block'||hit.height>=18?'block':'lift',hit.age)
  if(feet!==undefined&&feet<8)return at('run',feet+Math.min(.999,m.progress))
  if(height>0)return at('smash',id===14?.205+.135*Math.max(0,1-height/39):-.34+.2*Math.min(1,height/48))
  return at(id===15?'land':id===9?'load':'idle')
}
