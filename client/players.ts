import {type Player,FLOOR,STUN} from '../core/match'
import type {Swing} from './impact'
import {type Ctx,ink,oval,box,label} from './pixels'
import {runningArm,type RunEdge} from '../characters/common/frames'
import {overheadAge} from '../characters/common/overhead'
import {drawSlow} from '../characters/engineer/effects'
import {presentation} from '../characters/presentation'

const scale=3
const teams=[
  {a:'#2875ff',b:'#153794',light:'#64eaff'},
  {a:'#ff494d',b:'#a01e45',light:'#ff9c76'}
]

type PlayerMotion={
  runEdge?:RunEdge,
  approach?:'left'|'right',
  celebrate?:boolean, tag?:boolean,
  hit?:Swing, feet?:number, freeSwing?:number, progress?:number, turnTime?:number, landing?:number,
  reduced?:boolean
}

export function drawPlayer(c:Ctx,p:Player,id:number,t:number,motion:PlayerMotion={}){
  const {celebrate,tag,hit,freeSwing,progress=.5,reduced}=motion
  let {feet}=motion
  if(id<8){
    feet=id
    id=runningArm[id]
  }
  // The reaching hand on crouch frames is the free left hand. Keep the
  // planted legs but use the right-arm forehand for low and flat returns.
  if(hit&&motion.landing===undefined&&(id===9||id===15)){
    feet??=id
    id=id===15?14:13
  }
  const col=teams[p.side]
  const x=Math.round(p.x*scale)/scale
  const y=FLOOR-Math.round(p.height*scale)/scale
  const r=20-Math.round(p.height*.15)
  oval(c,x,FLOOR+1,r,3,'#0a1e4660')
  oval(c,x,FLOOR,r-4,2,'#07163780')
  box(c,x-7,FLOOR+2,15,1,col.a)
  box(c,x-4,FLOOR+2,9,1,col.light)
  if(p.slow)drawSlow(c,p,x,y,!!reduced)
  c.save()
  c.translate(x,y)
  c.scale(p.facing,1)
  if(p.stun&&!hit&&!reduced){
    // Recoil around the planted foot. Do not displace the hit target.
    const age=1-p.stun/STUN
    const recoil=Math.sin(Math.min(1,age*2.7)*Math.PI)
    c.rotate(-.19*recoil)
    c.translate(Math.sin(age*42)*1.25*(1-age),0)
  }
  if(id===8&&!reduced&&!motion.runEdge){
    const bob=p.hero==='engineer'?0:.012*Math.sin(t*4)
    c.scale(1,(celebrate?1.04:1)+bob)
  }
  presentation[p.hero??'storm'].draw(c,p,t,{
    id,feet,age:overheadAge(motion),hit,progress,height:p.height,vy:p.vy,
    landing:motion.landing,approach:motion.approach,runEdge:motion.runEdge,freeSwing,reduced
  })
  c.restore()
  if(tag){
    const top=y-79
    box(c,x-11,top,22,12,ink)
    box(c,x-10,top-1,20,14,ink)
    box(c,x-10,top,20,11,col.b)
    box(c,x-10,top,20,10,col.a)
    label(c,(p.side+1)+'P',x-5,top+2,'white')
    for(let j=0;j<5;j++)box(c,x-4+j,top+14+j,9-2*j,1,ink)
    for(let j=0;j<3;j++)box(c,x-2+j,top+15+j,5-2*j,1,col.a)
  }
}
