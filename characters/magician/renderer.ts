import {tops} from './tips'
import {CUT_IN_TICKS} from '../../core/match'
import {sweep,type DrawBody} from '../common/render'
import {heavy} from '../../client/impact'
import {surface,type Ctx} from '../../client/pixels'
import {actions,magicianPose,type Frame} from './animation'
import {drawCell,indexClips,type Sheets} from '../common/sheet'

export const slots=indexClips<Frame>(actions)
let sheets:Sheets
const cards=[0,1,2].map(card)
export function prepare(images:Sheets){sheets=images}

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

function drawMagician(c:Ctx,t:number,pose:ReturnType<typeof magicianPose>,charges:number){
  const {x,y,name}=pose
  drawCell(c,sheets,slots[name],x,y)
  for(let i=0;i<charges;i++){
    const phase=t*3+i*.82
    c.save()
    c.translate(x-16-i*7,y+(tops[name]??-55)+5+i*3+1.15*Math.sin(phase))
    c.rotate(-.17-i*.17+.14*Math.sin(phase))
    c.drawImage(cards[i],-2.83,-3.83,17/3,23/3)
    c.restore()
  }
}

export const draw:DrawBody=(c,p,t,motion)=>{
  const {hit,reduced}=motion
  const frame=magicianPose(motion)
  if(p.cutIn&&!reduced){
    const phase=1-p.cutIn/CUT_IN_TICKS
    const spread=Math.sin(Math.PI*phase)
    for(const side of [-1,1]){
      c.save()
      c.globalAlpha*=.28*spread
      c.translate(side*spread*18,-3*spread)
      drawMagician(c,t,frame,0)
      c.restore()
    }
  }
  const {bat}=frame
  if(hit&&bat)sweep(c,bat.x,bat.y,bat.angle,bat.reach,hit,heavy(hit.kind)?1.85:hit.height>36?.78:-.95)
  drawMagician(c,reduced?0:t,frame,p.charges)
}
