import {engineerPose,engineerFrames,type MechFrame} from './animation'
import {prepareFrames} from '../common/prepareFrames'
import {box} from '../../client/pixels'
import type {DrawBody} from '../common/render'

let engineer:ReturnType<typeof prepareFrames<MechFrame>>
export function prepare(sheets:Record<string,CanvasImageSource>){
  engineer=prepareFrames(sheets,engineerFrames,{
    thresholds:{stride:244},
    clips:{
      stepHigh:[502,408,engineerFrames.stepHigh.right,engineerFrames.stepHigh.bottom],
      stepFlat:[engineerFrames.stepFlat.left,engineerFrames.stepFlat.top,596,260],
      stepLow:[620,1030,engineerFrames.stepLow.right,engineerFrames.stepLow.bottom],
      stepFold:[engineerFrames.stepFold.left,engineerFrames.stepFold.top,708,1010]
    }
  })
}

export const draw:DrawBody=(c,p,t,motion)=>{
  const {reduced}=motion
  const action=engineerPose(motion)
  const frame=engineer[action.name]
  c.drawImage(frame.image,action.x+frame.x/3,action.y+frame.y/3,frame.image.width/3,frame.image.height/3)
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
