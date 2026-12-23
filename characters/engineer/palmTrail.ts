import type {Ctx} from '../../client/pixels.ts'
import {drawCell,type Sheets,type Slot} from '../common/sheet.ts'
import type {MechFrame} from './animation.ts'
import {trailPoses as poses} from './smash.ts'
import {trailJoints} from './rig.ts'

// Right elbow pivots and palm centres in court units, from the smash rig.
// The forearm axis also gives the outward normal of the fingertip arc.
const arc=poses.map(name=>{
  const [[ex,ey],[x,y]]=trailJoints[name]
  const length=Math.hypot(x-ex,y-ey)
  return {x,y,dx:(x-ex)/length,dy:(y-ey)/length}
})

type Point={x:number,y:number}
function edge(c:Ctx,points:Point[]){
  c.lineTo(points[0].x,points[0].y)
  for(let i=1;i<points.length-1;i++){
    const a=points[i],b=points[i+1]
    if(i===points.length-2)c.quadraticCurveTo(a.x,a.y,b.x,b.y)
    else c.quadraticCurveTo(a.x,a.y,(a.x+b.x)/2,(a.y+b.y)/2)
  }
}

// Precompute both sides of each taper. Bend the fast overhead section up
// between whip and contact, where a straight interpolation cuts into the hair.
const trails=poses.map((name,end)=>{
  // The last palm is already behind the body. Let the existing fan
  // dissipate rather than pulling the whole highlight back into the hip.
  const last=name==='cross'?end-1:end
  const start=Math.max(0,end-4)
  const path=arc.slice(start,last+1)
  const rail=(offset:number,width:number)=>path.map(({x,y,dx,dy},i)=>{
    const u=i/Math.max(1,path.length-1)
    const r=offset-width*(1-(1-u)**2)
    return {x:x+dx*r,y:y+dy*r-(start+i===1?5:0)}
  })
  const band=(offset:number,width:number,color:string,alpha:number)=>({
    color,alpha,outer:rail(offset,0),inner:rail(offset,width).reverse()
  })
  return [
    band(6.5,22.5,'#ff5016',.32),
    band(6.5,16,'#ff7518',.44),
    band(6.5,9,'#ffa01b',.64),
    band(6.5,3,'#fff4af',.95),
    band(9,.85,'#ffcb56',.87)
  ]
})

// Sample by pose, not the last paint: dropped frames, seeks and mirrored
// players must all see the same short exposure.
export function drawPalmTrail(c:Ctx,sheets:Sheets,slots:Record<MechFrame,Slot>,name:MechFrame,x:number,y:number){
  const end=poses.findIndex(p=>p===name)
  if(end<2)return
  const fade=c.globalAlpha*(name==='cross'?.26:1)
  c.save()
  c.translate(x,y)
  // Expose only the previous two gauntlets, stopping short of the hair
  // during the wind-up. The opaque body is painted over the trail.
  for(let i=end-2;i<end;i++){
    const {x,y,dx,dy}=arc[i]
    const inset=i<2?0:3
    c.save()
    c.globalAlpha=fade*(i===end-1?.57:.24)
    c.beginPath()
    c.ellipse(x-inset*dx,y-inset*dy,i<2?8.2:13.4,8.4,Math.atan2(dy,dx),0,2*Math.PI)
    c.clip()
    drawCell(c,sheets,slots[poses[i]])
    c.restore()
  }
  for(const {color,alpha,outer,inner} of trails[end]){
    c.globalAlpha=fade*alpha
    c.fillStyle=color
    c.beginPath()
    edge(c,outer)
    edge(c,inner)
    c.fill()
  }
  c.restore()
}
