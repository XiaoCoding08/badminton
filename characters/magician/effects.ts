import {flightTrail} from '../../client/flight'
import {box,oval,type Ctx} from '../../client/pixels'
import {FLOOR,type Match,type Player} from '../../core/match'
import {drawTrail,type Impact} from '../../client/impact'
import type {Perspective} from '../../client/perspective'
import {shuttle} from '../../client/shuttle'
import {illusionOpacity,illusions} from './skill'
import {cards} from './renderer'
import {warpX,WARP_TICK} from './cards'
import {ease,mix} from '../common/jump'

const violetTrail=[[7,'#9b4aff55'],[3,'#e4acff'],[1,'#ffe596']] as const
const goldTrail=[[9,'#ffb12e66'],[5,'#1d112b'],[2,'#ffc435'],[1,'#fff7c3']] as const

export function drawCardTrail(c:Ctx,b:Match['ball'],view:Perspective,reduced:boolean){
  const life=reduced?18:30
  const path=flightTrail(b,b,view,life)
  const last=path.length-1
  if(!last)return
  const ball=path[last],dir=Math.sign(ball.x-path[0].x)
  c.save()
  c.lineCap='round'
  for(const [width,color] of b.blackGold?goldTrail:violetTrail){
    c.strokeStyle=color
    for(let i=last;i>0;i--){
      const fade=1-(last-i)/life
      c.globalAlpha=fade**2*(reduced?.48:1)
      c.lineWidth=width*fade
      c.beginPath()
      c.moveTo(path[i].x,path[i].y)
      c.lineTo(path[i-1].x,path[i-1].y)
      c.stroke()
    }
  }

  // Emit at fixed simulation ticks so rewind and fractional renders reproduce
  // the same fan of cards without retaining particles across strokes.
  const interval=reduced?8:4
  for(let n=Math.max(0,Math.ceil((b.ticks-life)/interval));n*interval<b.ticks;n++){
    const age=b.ticks-n*interval
    const i=last-Math.floor(age)
    if(i<0)continue
    const t=age%1
    const x=path[i].x+(path[Math.max(0,i-1)].x-path[i].x)*t
    const y=path[i].y+(path[Math.max(0,i-1)].y-path[i].y)*t
    const gap=Math.hypot(x-ball.x,y-ball.y)
    if(gap<11)continue
    const side=n%2?1:-1
    const progress=age/life
    const spread=reduced?2:side*(2+progress*(10+n%3*3))
    const flip=reduced?1:Math.cos(age*.14+n*1.9)
    const size=1-progress*.32
    c.save()
    c.globalAlpha=Math.min(1,(gap-11)/9,(1-progress)*2)
    c.translate(x,y+spread)
    c.scale(dir,1)
    c.rotate(reduced?-.28:side*(age*.065+.35)-.45)
    if(!reduced){
      box(c,-1,7,2,4,'#ffcd63')
      box(c,-2,8,4,1,'#fff5bc')
    }
    c.scale(size*(.23+.77*Math.abs(flip)),size)
    const face=b.blackGold?(flip<0?3:5):(flip<0?3+n%2:n%3)
    c.drawImage(cards[face],-5,-7,10,14)
    c.restore()
  }
  c.restore()
}

const tau=Math.PI*2

// A single silhouette disappears from the boots up. The deck travels
// to the strike position before the hat and racket come back into view.
export function drawWarp(c:Ctx,p:Player,b:Match['ball'],view:Perspective,reduced:boolean,body:()=>void){
  const tick=b.ticks
  if(tick<7||tick>=51)return body()
  const arriving=tick>=WARP_TICK
  const visible=arriving?ease(tick,WARP_TICK+1,46):1-ease(tick,8,22)
  const foot=FLOOR-p.height
  const silhouette=()=>{
    if(!visible)return
    c.save()
    c.beginPath()
    const edge=foot+6-90*(1-visible)
    for(let i=-13;i<=13;i++){
      const y=edge+(i*7%5)*Math.sin(visible*Math.PI)
      c.rect(p.x+i*5,0,5,Math.round(y))
    }
    c.clip()
    body()
    c.restore()
  }
  if(!arriving)silhouette()

  const travel=ease(tick,18,WARP_TICK)
  const target=view.x(warpX(b,view.direction(p.facing)))
  const cx=mix(p.x,target,travel)
  const cy=arriving?foot-31:mix(FLOOR-31,FLOOR-63,travel)
  const pulse=ease(tick,7,18)*(1-ease(tick,35,51))
  const count=reduced?6:18
  c.save()
  c.translate(cx,cy)
  c.scale(p.facing,1)
  const glow=c.createRadialGradient(0,0,1,0,0,34)
  glow.addColorStop(0,'#fff7c9')
  glow.addColorStop(.36,b.blackGold?'#ffbd44ce':'#da95ff9a')
  glow.addColorStop(1,'#944bff00')
  c.globalAlpha=pulse*.84
  c.fillStyle=glow
  c.fillRect(-34,-34,68,68)
  for(let i=0;i<count;i++){
    const u=(i+.5)/count
    const angle=i*2.4+(reduced?0:tick*.105)
    const width=6+14*pulse+6*Math.cos(i*3)+(arriving&&!reduced?visible*17:0)
    const y=(u-.5)*(63-21*travel+(arriving?18*visible:0))
    const x=Math.cos(angle)*width-4
    const gap=Math.hypot(cx+p.facing*x-view.x(b.x),cy+y-b.y)
    c.save()
    c.globalAlpha=Math.min(1,pulse*1.5)*ease(gap,10,20)
    c.translate(x,y+5*Math.sin(angle))
    c.rotate(reduced?-.3:angle*.8)
    c.scale(reduced?1:.32+.68*Math.abs(Math.cos(angle)),1)
    c.drawImage(cards[b.blackGold?(i%3?5:3):i%5],-4.5,-6,9,12)
    c.restore()
  }
  c.restore()
  if(arriving)silhouette()
}

export function awaken(c:Ctx,t:number,color:string,pulse:number){
  for(let i=0;i<10;i++){
    const a=i*tau/10+t*3.4
    const r=23+34*pulse
    c.save()
    c.translate(Math.cos(a)*r,Math.sin(a)*r*.74-(1-t)*23)
    c.rotate(a+Math.PI*.36)
    c.scale(.35+.65*Math.abs(Math.sin(a*2)),1)
    c.drawImage(cards[i%2?5:3],-4,-5.5,8,11)
    c.restore()
  }
}

export function drawIllusions(c:Ctx,m:Match,view:Perspective,hit?:Impact,b=m.ball){
  const fade=illusionOpacity(b)
  for(const ball of fade?[...illusions(b),b]:[b]){
    c.save()
    c.globalAlpha=ball===b?1:fade
    oval(c,Math.round(view.x(ball.x)),FLOOR,5,1,'#135961a0')
    if(hit)drawTrail(c,flightTrail(ball,b,view),hit)
    shuttle(c,view.x(ball.x),ball.y,Math.atan2(ball.vy,view.direction(ball.vx)),m.players.some(p=>p.cutIn))
    c.restore()
  }
}
