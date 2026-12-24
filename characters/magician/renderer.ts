import {sweep,type DrawBody} from '../common/render'
import {heavy} from '../../client/impact'
import {surface,type Ctx} from '../../client/pixels'
import {tops} from './tips'
import {actions,magicianPose,type Frame} from './animation'
import {drawCell,indexClips,type Sheets} from '../common/sheet'

export const slots=indexClips<Frame>(actions)
let sheets:Sheets
export const cards=[0,1,2,3,4,5].map(card)
export function prepare(images:Sheets){sheets=images}

function card(index:number){
  const c=surface(17,23)
  for(const [inset,fill] of ['#100d28','#edb84b','#fffde8'].entries()){
    c.fillStyle=fill
    c.fillRect(inset,inset,17-inset*2,23-inset*2)
  }
  c.fillStyle=index===1?'#d72e55':'#221854'
  if(index>=3){
    c.fillStyle=index===5?'#130f21':index===3?'#ffc746':'#412773'
    c.fillRect(2,2,13,19)
    c.fillStyle=index===5?'#ffda73':index===3?'#46225b':'#bca2ff'
    for(let j=-4;j<=4;j++)c.fillRect(8-Math.floor((4-Math.abs(j))*.75),11+j,1+2*Math.floor((4-Math.abs(j))*.75),1)
    if(index===5){
      c.fillRect(3,3,3,2)
      c.fillRect(11,18,3,2)
      c.fillStyle='#fffadd'
      c.fillRect(7,9,2,3)
    }
    return c.canvas
  }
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

export const draw:DrawBody=(c,p,t,motion)=>{
  const {hit,reduced}=motion
  const {x,y,name,bat}=magicianPose(motion)
  if(hit&&bat)sweep(c,bat.x,bat.y,bat.angle,bat.reach,hit,heavy(hit.kind)?1.85:hit.height>36?.78:-.95)
  drawCell(c,sheets,slots[name],x,y)
  // Keep the remaining hand off the racket during the reveal and swing.
  if(p.cutIn>=12)return
  if(p.hand){
    const phase=reduced?0:t*3
    const visible=p.hand!=='?'
    const black=p.hand==='B',joker=black||p.hand==='J'
    c.save()
    c.globalAlpha*=1-p.cutIn/12
    c.translate(x-16,y+(tops[name]??-55)+5+1.15*Math.sin(phase)-(visible?2:0))
    c.rotate(-.17+.14*Math.sin(phase))
    if(visible){
      c.scale(1.1,1.1)
      c.shadowColor=joker?'#ffd632':'#d6afff'
      c.shadowBlur=9
    }
    if(black)c.scale(1.22,1.22)
    c.drawImage(cards[black?5:joker?3:p.hand==='?'?4:0],-3,-4,6,8)
    c.restore()
  }
}
