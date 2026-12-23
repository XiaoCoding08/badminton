import type {Ctx} from '../../client/pixels'

// 3 source pixels to one court unit. Keep the foot origin identical for all
// actions, including when the jump arc lifts the entire sprite off the floor.
export const CELL=336, COLUMNS=6, ORIGIN=168, BASE=282
export type Sheets=Record<string,CanvasImageSource>
export type Slot={sheet:string,index:number}

export function indexClips<T extends string>(clips:Record<string,readonly T[]>){
  const slots={} as Record<T,Slot>
  for(const [sheet,names] of Object.entries(clips)){
    names.forEach((name,index)=>{
      if(Object.hasOwn(slots,name))throw Error('Duplicate pose '+name)
      slots[name]={sheet,index}
    })
  }
  return slots
}

export function drawCell(c:Ctx,sheets:Sheets,{sheet,index}:Slot,x=0,y=0){
  c.drawImage(sheets[sheet],index%COLUMNS*CELL,Math.floor(index/COLUMNS)*CELL,CELL,CELL,
    x-ORIGIN/3,y-BASE/3,CELL/3,CELL/3)
}
