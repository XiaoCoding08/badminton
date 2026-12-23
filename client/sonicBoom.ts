import {heavy,type Impact} from './impact.ts'
import type {Ctx} from './pixels.ts'

// Length, half-width, lateral spread and ignition delay in seconds.
// A clean hit has a tight core. Perfect contact opens the outer fan.
const core=[[87,10,-3,0],[57,8,10,.005],[64,7,-11,.003]] as const
const fan=[...core,[86,3,12,.012],[54,3,-19,.018],[46,4,21,.014]] as const
const normal={size:.44,after:.24,sparks:5,jets:core}
const perfect={size:.56,after:.29,sparks:8,jets:fan}
const boosted={size:.53,after:.31,sparks:9,jets:[...core,[75,4,-16,.037],[68,4,16,.042]]} as const
const fullPower={size:.63,after:.35,sparks:12,jets:[...fan,[91,5,4,.045],[72,4,-17,.052]]} as const

const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const fade=(t:number)=>1-t*t*(3-2*t)

// Ignition continues through hit stop. Only start losing brightness and
// shedding sparks once the shuttle has actually left the contact point.
export function drawSonicBoom(c:Ctx,hit:Impact,age:number,flightAge:number,reduced:boolean){
  if(reduced||!heavy(hit.kind)||age<0)return
  const best=hit.kind==='perfect'
  const {size,after,sparks,jets}=hit.overdrive?(best?fullPower:boosted):(best?perfect:normal)
  if(flightAge>=after)return
  const t=clamp(flightAge/after)
  const opacity=c.globalAlpha
  c.save()
  c.translate(hit.x,hit.y)
  c.rotate(hit.direction)
  c.scale(-size,Math.cos(hit.direction)<0?-size:size)
  const cool=hit.powered&&!hit.overdrive
  const color=cool?'#34dfff':hit.overdrive?'#ff4916':best?'#ff681c':'#ff9329'
  const light=cool?'#bcffff':hit.overdrive?'#ffe764':'#ffce49'
  const glow=c.createRadialGradient(14,0,1,14,0,29)
  glow.addColorStop(0,light)
  glow.addColorStop(1,color+'00')
  c.globalAlpha=opacity*fade(clamp(t*1.6))*(hit.overdrive?.85:best?.62:.4)
  c.fillStyle=glow
  c.fillRect(-15,-29,58,58)
  const layers=[[1,color],[.72,light],[hit.overdrive?.56:best?.48:.32,'#fffcef']] as const
  for(const [distance,width,drift,delay] of jets){
    if(age<delay)continue
    const reach=1-.92*(1-clamp((age-delay)/.065))**3
    // Fine edges break away first. Keep the bright middle legible even
    // when the game renders only a few frames during the contact pause.
    const u=clamp(t/(.64+width*.024))
    if(u>=1)continue
    const tail=distance*reach*(1+.16*u),root=tail*u**1.6
    const r=width*(1-.72*u*u),y=drift*reach*(.9+u)
    const mid=root+(tail-root)*.38,base=y*u*u
    const center=base+(y-base)*.38
    c.globalAlpha=opacity*fade(u)
    for(const [ratio,tint] of layers){
      c.fillStyle=tint
      c.beginPath()
      c.moveTo(root,base)
      c.lineTo(mid,center-r*ratio)
      c.lineTo(mid+(tail-mid)*ratio,center+(y-center)*ratio)
      c.lineTo(mid,center+r*ratio)
      c.closePath()
      c.fill()
    }
  }
  const spread=1-(1-clamp(.5*age/.09+.65*t))**2
  c.globalAlpha=opacity*fade(t)
  for(let i=0;i<sparks;i++){
    const x=(49+(i*29)%69)*spread
    const y=((i*17)%73-36)*spread+13*t*t
    const w=(1-.65*t)*((i%4)+1)*.46
    const d=Math.min(x,w*(5+(i%5)))
    c.fillStyle=i%3===0?'#fff5cd':i%3===1?color:light
    c.beginPath()
    c.moveTo(x-d,y*(1-d/(x+1)))
    c.lineTo(x,y-w)
    c.lineTo(x+w*2,y)
    c.lineTo(x-w,y+w)
    c.fill()
  }
  c.restore()
}

// A single pressure ring leaves the cork as it flies away. Its
// centre settles near contact, independent of the trail and any decoys.
export function drawLaunchRing(c:Ctx,hit:Impact,flightAge:number,reduced:boolean){
  if(reduced||!heavy(hit.kind)||flightAge<=0)return
  const perfect=hit.kind==='perfect'
  const t=flightAge/((perfect?.285:.225)+(hit.overdrive?.025:0))
  if(t>=1)return
  // Keep expanding through the fade. The rim thins as the air spreads,
  // while the perfect smash holds its highlight a little longer.
  const open=1-(1-t)**2
  const radius=5+open*((perfect?23:14)+(hit.overdrive?3:0))
  const width=radius*(.46-.1*open)
  const opacity=c.globalAlpha*(perfect?1:.48)*fade(t)
  c.save()
  c.translate(hit.x,hit.y)
  c.rotate(hit.direction)
  c.translate(36*(1-Math.exp(-23*flightAge)),0)
  // The two sides thin and break up as the air expands.
  const gap=.07+1.32*t*t
  for(const side of [-1,1]){
    c.save()
    c.scale(side,side)
    c.beginPath()
    c.ellipse(0,0,width,radius,0,Math.PI/2+gap,Math.PI*1.5-gap)
    c.lineCap='round'
    c.globalAlpha=opacity*(perfect?.42:.26)
    c.strokeStyle=hit.overdrive?'#ffce60':'#91ebff'
    c.lineWidth=(perfect?4:2.8)*(1-.6*t)
    c.stroke()
    c.globalAlpha=opacity*(side===1?.78:1)
    c.strokeStyle='#f6ffff'
    c.lineWidth=(perfect?1.8:1.1)*(1-.65*t)
    c.stroke()
    // The faster edge sheds a thin sliver of condensation.
    if(perfect){
      c.beginPath()
      c.ellipse(0,0,width+1.5+2*open,radius*1.08,0,2+gap*.6,3.52)
      c.globalAlpha=opacity*.78*open
      c.lineWidth=1.15*(1-.55*t)
      c.stroke()
    }
    c.restore()
  }
  c.restore()
}
