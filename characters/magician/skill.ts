import {FLOOR,NET,STEP,TAPE} from '../../core/constants.ts'
import type {Match} from '../../core/match.ts'
import type {Skill} from '../skill.ts'

// The real ball keeps its normal flight. One visual decoy is derived below.
export const skill:Skill={decoys:{opacity:illusionOpacity,positions:illusions}}

// Reveal short attacking drops earlier. Defensive blocks also set b.drop.
export function illusionOpacity(b:Match['ball']){
  if(b.skill!=='magician'||b.smash||!b.duration)return 0
  const progress=b.ticks*STEP/b.duration
  const drop=b.drop&&!b.defence
  const start=drop?.15:.24,end=drop?.32:.46
  return Math.max(0,Math.min(1,(end-progress)/(end-start)))
}

// Rebuild the decoy from the instant of contact. This keeps rollback,
// mirrored screens, pauses and the practice partner on the same curves.
export function illusions(b:Match['ball']){
  if(b.skill!=='magician'||b.smash||!b.duration||!b.drag)return []
  const t=b.ticks*STEP,span=b.duration,dir=Math.sign(b.vx)
  const x0=b.x-b.vx*Math.expm1(b.drag*t)/b.drag
  const y0=b.y-b.vy*t+.5*b.gravity*t*t
  const end=FLOOR-3
  const depth=(b.x-b.vx*Math.expm1(-b.drag*(span-t))/b.drag-NET)*dir
  // A short return feints deep, a long return feints short.
  const lane=depth<114?193:36
  const drag=b.drag*(lane===193?.82:1.3)
  const loss=-Math.expm1(-drag*span)
  const dx=NET+dir*lane-x0
  const net=Math.max(.02,Math.min(.98,-Math.log(1-loss*(NET-x0)/dx)/(drag*span)))
  const clear=(y0+(end-y0)*net-TAPE+10)/(net*(1-net))
  const cap=(Math.sqrt(Math.max(0,y0-45))+Math.sqrt(end-45))**2
  const lift=Math.min(cap,Math.max(clear,b.gravity*span*span*(lane===193?.39:.63)))
  const u=t/span,gravity=2*lift/(span*span)
  return [{
    x:x0-dx*Math.expm1(-drag*t)/loss,y:y0+(end-y0)*u-lift*u*(1-u),
    vx:dx*drag*Math.exp(-drag*t)/loss,vy:(end-y0-lift*(1-2*u))/span,
    gravity,drag,path:null,landing:NET+dir*lane
  }]
}
