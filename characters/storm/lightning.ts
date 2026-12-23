import type {Ctx} from '../../client/pixels.ts'

type Point={x:number,y:number}

// Fleeting side branches ride the same stroke as the leader. Offsets are
// perpendicular to the flight, so the lightning also mirrors on the guest.
export function drawJudgment(c:Ctx,trail:Point[],ticks:number,reduced:boolean){
  const n=trail.length-1
  if(n<1)return
  const tail=trail[0],head=trail[n]
  const dx=head.x-tail.x,dy=head.y-tail.y,length=Math.hypot(dx,dy)
  if(length<1)return
  const scale=Math.min(1,length/95)
  const amplitude=scale*(reduced?.32:1)
  const phase=reduced?0:Math.floor(ticks/5)
  const point=(u:number,offset:number):Point=>{
    const f=n*u,i=Math.min(n-1,Math.floor(f)),a=trail[i],b=trail[i+1]
    const shift=offset*amplitude/length
    return {x:a.x+(b.x-a.x)*(f-i)-dy*shift,y:a.y+(b.y-a.y)*(f-i)+dx*shift}
  }
  // Long, angled strokes with a short backward step at each break.
  const sign=phase%2?-1:1
  const main=[tail,point(.22,sign*5),point(.34,-sign*3),point(.31,sign*7),
    point(.58,-sign*6),point(.55,sign*2),point(.78,-sign*3),point(.9,0),head]
  const draw=(points:Point[],width:number,color:string|CanvasGradient)=>{
    c.beginPath()
    c.moveTo(points[0].x,points[0].y)
    for(let i=1;i<points.length;i++)c.lineTo(points[i].x,points[i].y)
    c.lineWidth=width
    c.strokeStyle=color
    c.stroke()
  }
  c.save()
  c.lineJoin='bevel'
  const glow=c.createLinearGradient(tail.x,tail.y,head.x,head.y)
  glow.addColorStop(0,'#346dff00')
  glow.addColorStop(.6,'#247fff88')
  glow.addColorStop(1,'#7affffdc')
  draw(trail,5+8*scale,glow)
  if(!reduced&&length>32){
    for(const side of [-1,1]){
      const u=side===sign?.78:.58
      const fork=[point(u,side*2),point(u-.18,side*13),point(u-.21,side*9),
        point(u-.30,side*(14+phase%3)),point(u-.50,side*18)]
      draw(fork,2.4,'#3e99ffb5')
      draw(fork,.95,'#b3fdff')
      draw([fork[2],point(u-.24,side*17),point(u-.34,side*22)],.85,'#ffde83')
    }
  }
  const core=c.createLinearGradient(tail.x,tail.y,head.x,head.y)
  core.addColorStop(0,'#73cbff00')
  core.addColorStop(.32,'#71eaff')
  core.addColorStop(1,'#ffffff')
  draw(main,2+4*scale,glow)
  draw(main,1+1.5*scale,core)
  if(!reduced){
    const spark=point(.95,0)
    const halo=c.createRadialGradient(spark.x,spark.y,1,spark.x,spark.y,14)
    halo.addColorStop(0,'#edffff')
    halo.addColorStop(.45,'#40faffac')
    halo.addColorStop(1,'#335bff00')
    c.fillStyle=halo
    c.fillRect(spark.x-14,spark.y-14,28,28)
  }
  c.restore()
}
