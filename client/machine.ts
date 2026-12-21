import {FLOOR} from '../shared/match'
import {muzzleX,type Practice} from '../shared/practice'
import {box,line,oval,ink,type Ctx} from './pixels'

export function machinePreview(canvas:HTMLCanvasElement){
  const c=canvas.getContext('2d')!
  c.translate(canvas.width/2,canvas.height-4)
  machine(c,-56,1,0)
}

// Origin at the axle. Only the shaft stretches when the barrel rises.
function machine(c:Ctx,dy:number,charge:number,kick:number){
  const paint='#16bbca',shade='#126480',light='#96ffff',white='#fffdef',gold='#ffc535'
  c.save()
  oval(c,0,1,32,3,'#08173177')
  // Wheeled base, braces and telescoping lift.
  for(const side of [-1,1]){
    line(c,-2,-28,side*19-2,-9,ink,5)
    line(c,-1,-27,side*19-1,-8,shade,3)
  }
  box(c,-6,dy+9,12,-dy-16,ink)
  box(c,-4,dy+9,8,-dy-16,'#92a1bd')
  box(c,-3,dy+10,3,-dy-18,white)
  box(c,-9,-34,18,24,ink)
  box(c,-7,-32,14,21,shade)
  box(c,-7,-32,9,21,paint)
  box(c,-7,-32,14,3,gold)
  box(c,-26,-13,52,9,ink)
  box(c,-24,-11,48,4,paint)
  box(c,-23,-11,44,1,light)
  for(const wheel of [-18,18]){
    oval(c,wheel,-5,6,6,ink)
    oval(c,wheel,-5,3,3,'#788ba7')
    oval(c,wheel,-5,2,2,white)
  }
  c.translate(Math.round(kick*3),dy)
  // Feather stacks and yellow hopper.
  for(const i of [-6,3,12]){
    for(let j=0;j<3;j++){
      const v=-26-j*4
      box(c,i-4,v,9,6,ink)
      box(c,i-3,v+1,7,3,white)
      box(c,i-2,v+4,5,1,'#8fb2ce')
      box(c,i,v+1,1,3,'#bdddeb')
    }
  }
  box(c,-16,-25,38,7,ink)
  box(c,-14,-23,34,3,gold)
  box(c,-12,-19,30,7,ink)
  box(c,-10,-19,26,6,'#eb8027')
  box(c,-9,-19,18,5,gold)
  // Twin feed rollers, muzzle, enamel casing and vent slots.
  box(c,-33,-7,22,14,ink)
  box(c,-31,-5,19,9,'#506484')
  box(c,-31,-5,18,2,'#c0d5eb')
  box(c,-33,-2,13,4,ink)
  for(const j of [-8,8]){
    oval(c,-19,j,8,8,ink)
    oval(c,-19,j,6,6,'#476086')
    oval(c,-19,j,4,4,ink)
    oval(c,-19,j,2,2,gold)
  }
  box(c,-12,-15,34,32,ink)
  box(c,-15,-12,40,26,ink)
  box(c,-10,-13,30,28,shade)
  box(c,-13,-10,36,22,paint)
  box(c,-10,-13,30,4,light)
  box(c,-12,-10,3,20,light)
  box(c,18,-9,5,21,shade)
  box(c,-8,-7,25,12,ink)
  for(let i=0;i<3;i++){
    const col=charge>=(i+1)/3-.035?'#81ff87':'#374765'
    line(c,-6+7*i,0,-3+7*i,-5,col,3)
    box(c,5+i*4,7,2,4,ink)
  }
  box(c,-8,7,9,3,gold)
  c.restore()
}

export function drawFeeder(c:Ctx,m:Practice,reduced:boolean,y:number){
  const incoming=m.phase==='play'&&m.last===1
  const ready=m.phase==='ready'
  const recoil=incoming&&!reduced?Math.max(0,1-m.ball.ticks/13):0
  c.save()
  c.translate(muzzleX+34*2/3,FLOOR)
  c.scale(2/3,2/3)
  machine(c,Math.round((y-FLOOR)*1.5),ready?m.loaded:0,recoil)
  c.restore()
  if(ready||incoming){
    const {target}=m.profile
    const pulse=reduced?0:Math.round(Math.sin((ready?m.loaded:m.ball.ticks/100)*11))
    oval(c,target,FLOOR+7,16+pulse,4,'#172039aa')
    oval(c,target,FLOOR+7,14+pulse,3,'#ffed36')
    oval(c,target,FLOOR+7,11+pulse,2,'#c46a16')
    oval(c,target,FLOOR+7,6,1,'#fffabb')
  }
}
