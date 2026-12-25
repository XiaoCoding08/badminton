import {timing} from './timing.ts'
import type {BodyMotion} from '../common/frames.ts'
import {overheadHit} from '../common/overhead.ts'

const sequence=(prefix:string,count:number)=>Array.from({length:count},(_,i)=>prefix+(i+1))
export const actions={
  ground:sequence('forehand',timing.ground.length),
  lift:sequence('lift',timing.lift.length),
  run:sequence('run',16),
  smash:sequence('jump',timing.smash.length),
  laugh:sequence('laugh',18)
}

function frame(clock:readonly number[],t:number){
  let i=0
  while(i+1<clock.length&&clock[i+1]<=t+.00001)i++
  return i
}

export function naiwaPose(m:BodyMotion){
  const {id,hit,height,landing,vy}=m
  const age=hit?.age??m.age
  if(landing!==undefined)return {sheet:'smash',index:frame(timing.smash,54+landing*62)}
  if(height>0){
    // Track the real jump on the way up. Only an actual hit or a swing
    // may advance beyond the loaded position at the apex.
    let tick=3+23*Math.min(1,height/42)
    if(age!==undefined&&age<0&&age>=-.135&&height>28)tick=Math.max(tick,Math.min(33,34+age*60))
    if((age!==undefined&&age>=0)||id===14){
      const contact=hit&&hit.height<55?36:34
      const elapsed=age??.24
      tick=Math.min(53,contact+elapsed*60)
      // Descent can hurry the landing preparation, never skip the swing.
      if(vy<0&&elapsed>.15)tick=Math.max(tick,53-height*.35)
    }
    return {sheet:'smash',index:frame(timing.smash,tick)}
  }
  if(age!==undefined){
    const low=hit?!overheadHit(hit):id===15&&age<0
    if(low)return {sheet:'lift',index:frame(timing.lift,age*1000)}
    // A lower contact meets the shuttle later in the same forehand arc.
    const ms=hit&&hit.height<61&&age<.18?45+age*750:age*1000
    return {sheet:'ground',index:frame(timing.ground,ms)}
  }
  const feet=m.feet??id
  if(feet<8)return {sheet:'run',index:feet*2+Number(m.progress>=.5)}
  if(id===10||id===15||id===9)return {sheet:'smash',index:id===15?32:2}
  return {sheet:'ground',index:0}
}
