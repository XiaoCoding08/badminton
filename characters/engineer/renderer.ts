import {engineerPose,actions,type MechFrame} from './animation'
import {drawCell,indexClips,type Sheets} from '../common/sheet'
import {box} from '../../client/pixels'
import type {DrawBody} from '../common/render'
import {drawPalmTrail} from './palmTrail'

export const slots=indexClips<MechFrame>(actions)
let sheets:Sheets
export function prepare(images:Sheets){sheets=images}

export const draw:DrawBody=(c,p,t,motion)=>{
  const {reduced}=motion
  const action=engineerPose(motion,reduced?0:t)
  if(!reduced&&slots[action.name].sheet==='smash')drawPalmTrail(c,sheets,slots,action.name,action.x,action.y)
  drawCell(c,sheets,slots[action.name],action.x,action.y)
  if(p.charges&&!reduced){
    for(let i=0;i<5;i++){
      const u=(t*2.7+i*.37)%1
      box(c,-23-u*(9+i*3),-29-i*2-10*u*u,2-u,1,i%2?'#ff9125':'#ffe886')
    }
  }
  for(let i=0;i<p.charges;i++){
    box(c,-27-i*4,-40+i*5,5,5,'#391c19')
    box(c,-26-i*4,-39+i*5,3,3,'#ff9d20')
    box(c,-26-i*4,-39+i*5,2,1,'#fffbc4')
  }
}
