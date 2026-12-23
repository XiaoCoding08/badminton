import {smashPath,smashSample} from '../../core/smash.ts'
import {FLOOR,NET,STEP,TAPE} from '../../core/constants.ts'
import type {Match} from '../../core/match.ts'
import type {Skill} from '../skill.ts'

// The real ball keeps its normal flight. Both visual decoys are derived below.
export const skill:Skill={decoys:{opacity:illusionOpacity,positions:illusions}}

// Keep the real shuttle alone for more than half the flight, even on a drop.
// Smashes need an earlier tell because the receiver has less time to react.
export function illusionOpacity(b:Match['ball']){
  if(b.skill!=='magician'||!b.duration)return 0
  const end=b.smash?.32:.46
  return Math.max(0,Math.min(1,(end-b.ticks*STEP/b.duration)/.22))
}

// Rebuild both decoys from the instant of contact. This keeps rollback,
// mirrored screens, pauses and the practice partner on the same curves.
export function illusions(b:Match['ball']){
  if(b.skill!=='magician'||!b.duration||!b.drag)return []
  const t=b.ticks*STEP,span=b.duration,dir=Math.sign(b.vx)
  const x0=b.x-b.vx*Math.expm1(b.drag*t)/b.drag
  const y0=b.path?.startY??(b.y-b.vy*t+.5*b.gravity*t*t)
  const end=FLOOR-3
  const depth=(b.x-b.vx*Math.expm1(-b.drag*(span-t))/b.drag-NET)*dir
  // Pick two other landing lanes. The real shuttle can be short, long
  // or between the two fakes; it never has a unique tint or shadow.
  const lanes=[36,114,193]
  lanes.splice(depth<75?0:depth<154?1:2,1)
  return lanes.map((lane,i)=>{
    const drag=b.drag*(i?.82:1.3)
    const loss=-Math.expm1(-drag*span)
    const dx=NET+dir*lane-x0
    const net=Math.max(.02,Math.min(.98,-Math.log(1-loss*(NET-x0)/dx)/(drag*span)))
    const clear=(y0+(end-y0)*net-TAPE+10)/(net*(1-net))
    const cap=(Math.sqrt(Math.max(0,y0-45))+Math.sqrt(end-45))**2
    const lift=Math.min(cap,Math.max(clear,b.gravity*span*span*(i?.39:.63)))
    const u=t/span,gravity=2*lift/(span*span)
    const path=b.path?smashPath(x0,y0,dx,drag*span,lift,b.quality==='perfect'?'perfect':'normal'):null
    const sample=path?smashSample(path,drag,span,gravity,t):null
    return {
      x:x0-dx*Math.expm1(-drag*t)/loss,y:sample?.y??(y0+(end-y0)*u-lift*u*(1-u)),
      vx:dx*drag*Math.exp(-drag*t)/loss,vy:sample?.vy??((end-y0-lift*(1-2*u))/span),
      gravity,drag,path,landing:NET+dir*lane
    }
  })
}
