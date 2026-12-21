import type {Player} from '../../core/match'
import {heavy,type Swing} from '../../client/impact'
import type {Ctx} from '../../client/pixels'
import type {BodyMotion} from './frames'

export type DrawBody=(c:Ctx,p:Player,t:number,body:BodyMotion & {
  freeSwing?:number,reduced?:boolean
})=>void

// A single taper from the wind-up to the sweet spot. Draw it behind the
// body so a close contact never paints a white stripe over the face.
export function sweep(c:Ctx,x:number,y:number,angle:number,reach:number,hit:Swing,span:number){
  if(hit.age>=.15)return
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.globalAlpha=.86*(1-hit.age/.15)
  for(const [r,width,col] of [[reach+2.5,heavy(hit.kind)?3.1:1.9,hit.color],[reach,.92,'#fffbe1']] as const){
    c.fillStyle=col
    c.beginPath()
    c.arc(0,0,r,-span,0,span<0)
    for(let j=0;j<=16;j++){
      const u=j/16,a=-span*u,d=r-width*(1-u)
      c.lineTo(d*Math.cos(a),d*Math.sin(a))
    }
    c.fill()
  }
  c.restore()
}
