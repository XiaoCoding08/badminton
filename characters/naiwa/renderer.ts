import type {DrawBody} from '../common/render'
import {drawCell,type Sheets} from '../common/sheet'
import {naiwaPose} from './animation'
import {laughFrame,laughter,waveAge,warmLaugh} from './effects'

let sheets:Sheets
export function prepare(images:Sheets){
  sheets=images
  warmLaugh(sheets)
}

export const draw:DrawBody=(c,p,t,motion)=>{
  const age=waveAge(p)
  const laughing=p.wave&&age<.76&&!p.swing&&!p.stun&&!motion.hit
  if(laughing){
    c.save()
    c.scale(p.facing,1)
    if(p.facing<0)c.translate(-42,0)
    laughter(c,age,!!motion.reduced)
    c.restore()
  }
  // Allow immediate footwork and jumps even while the echo is fading.
  const pose=laughing&&!p.height&&motion.id>=8
    ?{sheet:'laugh',index:laughFrame(age)}:naiwaPose(motion)
  drawCell(c,sheets,pose)
}
