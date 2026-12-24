import type {Swing} from '../../client/impact.ts'

export type RunEdge={travel:number,phase:number,stopAge?:number}
export type BodyMotion={id:number,feet?:number,progress:number,height:number,vy:number,runEdge?:RunEdge,
  age?:number,hit?:Swing,landing?:number,approach?:'left'|'right'}

export function frame(sheet:string,left:number,top:number,right:number,bottom:number,
  root:number,floor:number,unit:number,tipX?:number,tipY?:number,angle=0){
  const tip=tipX===undefined||tipY===undefined?undefined:
    {x:(tipX-root)/unit,y:(tipY-floor)/unit,angle}
  return {sheet,left,top,right,bottom,root,floor,unit,tip}
}

// A stride is still 96 court units. Split each of the eight distance
// intervals at its midpoint, in both directions of travel.
export const runSubsteps=2
export function runFrame<T>(steps:readonly T[],feet:number,progress:number){
  return steps[feet*runSubsteps+(progress>=.5?1:0)]
}

export const runningArm=[3,2,2,3,7,6,6,7]
