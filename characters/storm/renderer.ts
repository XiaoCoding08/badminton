import {heavy} from '../../client/impact'
import {sweep,type DrawBody} from '../common/render'
import {drawCell,type Sheets} from '../common/sheet'
import {mantle} from './effects'
import {stormPose} from './animation'
import {anchors} from './anchors'

let sheets:Sheets
export function prepare(images:Sheets){sheets=images}

export const draw:DrawBody=(c,p,t,motion)=>{
  const slot=stormPose(motion)
  const [cx,cy,x,y,angle,reach,depth]=anchors[slot.sheet][slot.index]
  const {hit,reduced}=motion
  c.save()
  if(hit&&hit.age<.085){
    // Keep contact close to the strings without moving the planted feet vertically.
    const weight=Math.min(1,(.085-hit.age)/.065)
    const limit=(d:number)=>Math.max(-6,Math.min(6,d))*weight
    c.translate(limit(hit.ahead-x-reach*Math.cos(angle)),
      p.height>0?limit(-hit.height-y-reach*Math.sin(angle)):0)
  }
  mantle(c,p,reduced?0:t,cx,cy,'#44edff',slot.sheet==='idle')
  if(hit)sweep(c,x,y,angle,reach,hit,(heavy(hit.kind)?1.85:.86)*(1-depth))
  drawCell(c,sheets,slot)
  c.restore()
}
