import {smashSample} from '../../core/smash'
import {oval,type Ctx} from '../../client/pixels'
import {FLOOR,STEP,type Match} from '../../core/match'
import {drawTrail,type Impact} from '../../client/impact'
import type {Perspective} from '../../client/perspective'
import {shuttle} from '../../client/shuttle'
import {illusionOpacity,illusions} from './skill'
import {card} from './renderer'

const cards=[0,1,2].map(card)

const tau=Math.PI*2
export function awaken(c:Ctx,t:number,color:string,pulse:number){
  for(let i=0;i<10;i++){
    const a=i*tau/10+t*3.4
    const r=23+34*pulse
    c.save()
    c.translate(Math.cos(a)*r,Math.sin(a)*r*.74-(1-t)*23)
    c.rotate(a+Math.PI*.36)
    c.scale(.35+.65*Math.abs(Math.sin(a*2)),1)
    c.drawImage(cards[i%3],-4,-5.5,8,11)
    c.restore()
  }
}

export function drawIllusions(c:Ctx,m:Match,view:Perspective,hit?:Impact){
  const b=m.ball
  const fade=illusionOpacity(b)
  for(const ball of fade?[...illusions(b),b]:[b]){
    c.save()
    c.globalAlpha=ball===b?1:fade
    oval(c,Math.round(view.x(ball.x)),FLOOR,5,1,'#135961a0')
    if(hit){
      const path=[]
      for(let i=Math.min(15,b.ticks);i>=0;i--){
        const dt=i*STEP
        path.push({x:view.x(ball.x-ball.vx*Math.expm1(ball.drag*dt)/ball.drag),
          y:ball.path?smashSample(ball.path,ball.drag,b.duration,ball.gravity,(b.ticks-i)*STEP).y
            :ball.y-ball.vy*dt+ball.gravity*dt*dt/2})
      }
      drawTrail(c,path,hit)
    }
    shuttle(c,view.x(ball.x),ball.y,Math.atan2(ball.vy,view.direction(ball.vx)),m.players.some(p=>p.cutIn))
    c.restore()
  }
}
