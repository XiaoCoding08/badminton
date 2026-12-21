import type {Swing} from '../../client/impact.ts'

export type BodyMotion={id:number,feet?:number,progress:number,height:number,vy:number,
  age?:number,hit?:Swing,landing?:number}

export function frame(sheet:string,left:number,top:number,right:number,bottom:number,
  root:number,floor:number,unit:number,tipX?:number,tipY?:number,angle=0){
  const tip=tipX===undefined||tipY===undefined?undefined:
    {x:(tipX-root)/unit,y:(tipY-floor)/unit,angle}
  return {sheet,left,top,right,bottom,root,floor,unit,tip}
}

export const runningArm=[3,2,2,3,7,6,6,7]
