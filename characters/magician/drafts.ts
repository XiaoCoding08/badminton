import {frame} from '../common/frames.ts'
import {BASE,CELL,COLUMNS,ORIGIN} from '../common/sheet.ts'
import {rig} from './rig.ts'
import type {Frame} from './clips.ts'

// Crop only transparent rows. Keep the original hat height for orbiting
// cards and the actual projection of the grip for racket trails.
function register([sheet,index,top,bottom,u,v,angle,reach]:readonly [string,number,number,number,number?,number?,number?,number?]){
  const x=index%COLUMNS*CELL,y=Math.floor(index/COLUMNS)*CELL
  const f=frame('rig-'+sheet,x,y+top,x+CELL,y+bottom,x+ORIGIN,y+BASE,3,
    u===undefined?undefined:x+u,v===undefined?undefined:y+v,angle)
  return {...f,tip:f.tip&&{...f.tip,reach:reach!}}
}
export const gallery=Object.fromEntries(Object.entries(rig).map(([name,cell])=>
  [name,register(cell)])) as Record<Frame,ReturnType<typeof register>>
export const options={preparedSheets:[...new Set(Object.values(gallery).map(f=>f.sheet))]}
