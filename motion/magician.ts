import {surface,type Ctx} from '../client/pixels'
import {gallery,type magicianPose} from './magicianPose'

import {prepareFrames} from './prepareFrames'

export function prepareMagician(sheets:Record<string,CanvasImageSource>){
  const frames=prepareFrames(sheets,gallery)
  return {frames,cards:[card(0),card(1),card(2)]}
}

export function card(index:number){
  const c=surface(17,23)
  for(const [inset,fill] of ['#100d28','#edb84b','#fffde8'].entries()){
    c.fillStyle=fill
    c.fillRect(inset,inset,17-inset*2,23-inset*2)
  }
  c.fillStyle=index===1?'#d72e55':'#221854'
  const rows=[
    ['  ###  ','  ###  ',' # # # ','#######','## # ##','   #   ','  ###  '],
    ['   #   ','  ###  ',' ##### ','#######',' ##### ','  ###  ','   #   '],
    ['   #   ','  ###  ',' ##### ','#######','### ###','   #   ','  ###  ']
  ][index]
  rows.forEach((row,y)=>[...row].forEach((p,x)=>{if(p==='#')c.fillRect(x+5,y+8,1,1)}))
  c.fillRect(3,3,2,2)
  c.fillRect(12,18,2,2)
  return c.canvas
}

export function drawMagician(c:Ctx,p:ReturnType<typeof prepareMagician>,t:number,pose:ReturnType<typeof magicianPose>,charges:number){
  const {x,y,name}=pose
  const frame=p.frames[name]
  c.drawImage(frame.image,x+frame.x/3,y+frame.y/3,frame.image.width/3,frame.image.height/3)
  for(let i=0;i<charges;i++){
    const phase=t*3+i*.82
    c.save()
    c.translate(x-16-i*7,y+frame.y/3+5+i*3+1.15*Math.sin(phase))
    c.rotate(-.17-i*.17+.14*Math.sin(phase))
    c.drawImage(p.cards[i],-2.83,-3.83,17/3,23/3)
    c.restore()
  }
}
