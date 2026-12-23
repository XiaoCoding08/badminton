import {FLOOR,NET,TAPE} from './constants.ts'

// Reduce the vertical gap to the straight chord at the same horizontal position.
// The reference parabola still determines the receiver's timing and shot quality.
export const SMASH_LIFT={normal:60,perfect:34} as const
export const SMASH_REDUCTION={normal:.60,perfect:.80} as const
export type SmashPath=Readonly<{startY:number,reduction:number}>

export function smashPath(x:number,y:number,distance:number,decay:number,lift:number,quality:keyof typeof SMASH_REDUCTION):SmashPath{
  const net=(NET-x)/distance
  let reduction:number=SMASH_REDUCTION[quality]
  if(net>0&&net<1){
    const u=-Math.log1p(net*Math.expm1(-decay))/decay
    const drop=FLOOR-3-y
    const reference=y+drop*u-lift*u*(1-u)
    const gap=y+drop*net-reference
    // Leave the same ten-unit clearance used by Match.launch on deep attacks.
    if(gap>0)reduction=Math.min(reduction,Math.max(0,(TAPE-10-reference)/gap))
  }
  return {startY:y,reduction}
}

export function smashSample(path:SmashPath,drag:number,duration:number,gravity:number,time:number){
  const {startY,reduction}=path
  const u=time/duration, drop=FLOOR-3-startY
  const lift=gravity*duration*duration/2
  const loss=-Math.expm1(-drag*duration)
  const travel=-Math.expm1(-drag*time)/loss
  const receiveY=startY+drop*u-lift*u*(1-u)
  const vy=(drop-lift*(1-2*u))/duration
  return {
    receiveY,
    y:receiveY+reduction*(startY+drop*travel-receiveY),
    vy:vy+reduction*(drop*drag*Math.exp(-drag*time)/loss-vy)
  }
}
