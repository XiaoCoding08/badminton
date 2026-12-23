// Each registered rig cell already has the match scale and foot origin.
// Keep the old video and cutout studies in drafts, outside the game build.
import {frame} from '../common/frames.ts'
import {BASE,CELL,COLUMNS,ORIGIN} from '../common/sheet.ts'
import {rig} from './rig.ts'

function registered([sheet,index,u,v]:readonly [string,number,number?,number?]){
  const x=index%COLUMNS*CELL,y=Math.floor(index/COLUMNS)*CELL
  const root=x+ORIGIN,floor=y+BASE
  return frame('rig-'+sheet,x,y,x+CELL,y+CELL,root,floor,3,
    u===undefined?undefined:root+3*u,v===undefined?undefined:floor+3*v)
}

export const engineerFrames=Object.fromEntries(Object.entries(rig).map(([name,cell])=>
  [name,registered(cell)])) as Record<keyof typeof rig,ReturnType<typeof frame>>
export const options={preparedSheets:[...new Set(Object.values(engineerFrames).map(f=>f.sheet))]}
