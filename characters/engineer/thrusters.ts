import type {Ctx} from '../../client/pixels'
import type {BodyMotion} from '../common/frames'
import {BASE,ORIGIN} from '../common/sheet.ts'
import type {MechFrame} from './animation'

// Only extend the short takeoff flame. The new sheet has its own braking
// jets and horizontal exhaust aligned with the turning backpack.
const ports:Partial<Record<MechFrame,number[]>>={
  boost:[122,202],pushOff:[122,202],rise:[142,177],raise:[137,167]
}

// Follow actual travel, including empty jumps that reuse rising poses on
// the way down. The atlas already contains the short flame at each port.
export function thrust({height,vy,reduced}:Pick<BodyMotion,'height'|'vy'>&{reduced?:boolean}){
  if(reduced||height<=0||vy===0)return 0
  if(vy>0)return Math.max(0,Math.min(1,(37-height)/25))
  return .78*Math.max(0,Math.min(1,(30-height)/18))
}

export function drawJets(c:Ctx,name:MechFrame,x:number,y:number,power:number){
  const pair=ports[name]
  if(!pair||power<=0)return
  c.save()
  c.translate(x-ORIGIN/3,y-BASE/3)
  c.scale(1/3,1/3)
  for(let i=0;i<pair.length;i+=2){
    const length=Math.round((i?40:47)*power)
    for(let d=0;d<length;d+=3){
      const u=d/length,px=pair[i]-Math.round(d*.46),py=pair[i+1]+d
      const width=Math.ceil(5*(1-u))
      c.fillStyle=u<.7?'#00dcff44':'#00dcff22'
      c.fillRect(px-width-2,py,width*2+4,3)
      c.fillStyle=u<.65?'#16edfa':'#00bde6'
      c.fillRect(px-width,py,width*2,3)
      if(width>1){
        c.fillStyle='#dcffff'
        c.fillRect(px-width+1,py,width*2-2,3)
      }
    }
  }
  c.restore()
}
