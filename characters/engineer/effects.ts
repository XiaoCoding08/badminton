import {FLOOR,KNOCK,SLOW,type Player} from '../../core/match'
import {box,line,ink,type Ctx} from '../../client/pixels'

// The orange timer tracks the actual debuff, including during cut-ins and replay.
export function drawSlow(c:Ctx,p:Player,x:number,y:number,reduced:boolean){
  const left=Math.ceil(30*p.slow/SLOW)
  box(c,x-16,FLOOR+5,32,4,'#391d29')
  box(c,x-15,FLOOR+6,left,2,'#ff8b26')
  box(c,x-16+left,FLOOR+6,1,2,'#fff6ac')
  const fall=reduced?0:Math.floor((SLOW-p.slow)%36/9)
  for(const sign of [-1,1]){
    const u=x+sign*19
    for(const top of [-15,-10]){
      const v=y+fall+top
      for(const dir of [-1,1]){
        line(c,u-1,v+3,u+4*dir-1,v,ink,3)
        line(c,u,v+3,u+4*dir,v,'#ffbc42',2)
      }
    }
  }
  if(!p.knock||reduced)return
  const f=p.knock/KNOCK
  // Hot streaks trail the retreat, with a short skid along the floor.
  for(let i=0;i<5;i++){
    const u=x+p.facing*(8+i%2*6),v=y-12-i*7
    const length=(25+i%3*9)*f
    line(c,u,v,u+p.facing*length,v,'#f67425',2)
    line(c,u,v,u+p.facing*length*.65,v,'#fff7bd')
  }
  if(!p.height){
    for(let i=0;i<6;i++){
      const u=x+p.facing*(1-f)*(22+i*7)
      const v=FLOOR-1-Math.sin(f*Math.PI)*(i%3*4+1)
      line(c,u,v,u+p.facing*(3+i),v-1,i%2?'#ff9e24':'#fff6bc',2)
    }
  }
}

export function awaken(c:Ctx,t:number,color:string,pulse:number){
  // Paired exhaust jets open outwards, then break into cooling sparks.
  for(const d of [-1,1]){
    c.save()
    c.scale(d,1)
    for(let i=0;i<3;i++){
      const x=15+i*6,y=-13+i*7
      c.beginPath()
      c.moveTo(x,y-3)
      c.lineTo(x+(19+i*4)*pulse,y-22*pulse)
      c.lineTo(x+3,y+3)
      c.fillStyle=i===1?'#fff8bd':'#ff961c'
      c.fill()
    }
    for(let i=0;i<13;i++){
      const u=(t+i*.37)%1,a=i*1.75-1.2
      const x=19+u*(30+Math.cos(a)*19),y=-6+u*Math.sin(a)*35+u*u*14
      c.beginPath()
      c.moveTo(x,y)
      c.lineTo(x+5,y+Math.sin(a)*4)
      c.strokeStyle=i%2?'#ff7916':'#fff7bd'
      c.lineWidth=i%3?.9:1.5
      c.stroke()
    }
    c.restore()
  }
}
