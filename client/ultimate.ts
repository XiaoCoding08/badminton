import {FLOOR,TRANSFORM,type Match,type Player} from '../shared/match'
import {heroes,type Hero} from '../shared/roster'
import {card} from '../motion/magician'
import {bolt} from './storm'
import type {Ctx} from './pixels'
import type {Perspective} from './perspective'

// Eye positions in the 480 × 240 previews of the draft panoramas.
const portraits={
  storm:{x:308,y:73,zoom:3.12,title:'THUNDER PRISON',ink:'#142977'},
  magician:{x:347,y:65,zoom:4.2,title:'TRIPLE MIRAGE',ink:'#51268c'},
  engineer:{x:239,y:70,zoom:3.5,title:'OVERDRIVE',ink:'#b1390c'}
}
const cards=[0,1,2].map(card)
const clamp=(n:number)=>Math.max(0,Math.min(1,n))
const tau=Math.PI*2

// Positive local X always points into the court. Flip the lettering back
// separately so both players read correctly in the guest's mirrored view.
function portrait(c:Ctx,hero:Hero,p:Player,dual:boolean,t:number){
  const art=document.getElementById(hero+'Art') as HTMLImageElement
  const {x,y,zoom,title,ink}=portraits[hero]
  const accent=heroes[hero].color
  const span=dual?239:348,eye=dual?151:208
  const enter=1-(1-clamp(t/.16))**3,exit=clamp((t-.65)/.34)**2
  const w=(span+30)*enter-30
  const airborne=clamp(p.height/48)
  const h=((dual?32:37)-6*airborne)*(1-exit)
  c.save()
  c.translate(p.facing===1?0:480,93-12*airborne)
  c.scale(p.facing,1)
  c.transform(1,-.065+.034*airborne,0,1,0,0)
  c.globalAlpha*=clamp((1-t)/.3)*.94
  c.beginPath()
  c.moveTo(-4,-h)
  c.lineTo(w,-h)
  c.lineTo(w-36,h)
  c.lineTo(-4,h)
  c.closePath()
  c.save()
  c.clip()
  c.fillStyle='#081025'
  c.fillRect(0,-h,span,2*h)
  if(art.naturalWidth){
    c.save()
    const k=zoom*(dual?.82:1)*(1.09-.13*t)
    c.translate(eye-32*(1-enter),0)
    c.scale(-k,k)
    c.imageSmoothingEnabled=true
    c.drawImage(art,-x,-y,480,240)
    c.restore()
  }
  const shade=c.createLinearGradient(0,0,span,0)
  shade.addColorStop(0,'#040920')
  shade.addColorStop(.26,ink+'eb')
  shade.addColorStop(.52,ink+'26')
  shade.addColorStop(.69,'#00000000')
  shade.addColorStop(1,ink+'db')
  c.fillStyle=shade
  c.fillRect(0,-h,span,2*h)
  c.save()
  c.translate(t*span*1.65-62,0)
  const sheen=c.createLinearGradient(0,0,60,28)
  sheen.addColorStop(0,'#ffffff00')
  sheen.addColorStop(.62,'#fffce34a')
  sheen.addColorStop(1,'#ffffff00')
  c.fillStyle=sheen
  c.fillRect(-40,-h,150,h*2)
  c.restore()
  c.translate((dual?54:74)*enter,-3*airborne)
  c.scale(p.facing,1)
  c.transform(1,0,-.12,1,0,0)
  c.textAlign='center'
  c.shadowColor='#03071b'
  c.shadowBlur=8
  c.fillStyle=accent
  c.font='bold '+(dual?6:7)+'px Georgia, serif'
  c.fillText((p.side+1)+'P   /   '+title,0,-10)
  c.fillStyle='#fffcee'
  c.font='900 '+(dual?21:28)+'px "Songti SC","STSong",serif'
  c.fillText(heroes[hero].skill,0,dual?13:18)
  c.restore()
  c.strokeStyle=accent
  c.lineWidth=1.6
  c.shadowBlur=10
  c.shadowColor=accent
  c.stroke()
  c.strokeStyle='#fffde7'
  c.lineWidth=.52
  c.stroke()
  c.beginPath()
  c.moveTo(w+6,-h)
  c.lineTo(w-16,h*.29)
  c.moveTo(w-37,h+4)
  c.lineTo(w*.38,h+4)
  c.strokeStyle=accent
  c.lineWidth=.85
  c.stroke()
  c.restore()
}

function awaken(c:Ctx,p:Player,hero:Hero,t:number){
  const color=heroes[hero].color
  const pulse=Math.sin(t*Math.PI)
  c.save()
  c.translate(p.x,FLOOR-p.height-28)
  c.scale(p.facing,1)
  const glow=c.createRadialGradient(0,0,5,0,0,58)
  glow.addColorStop(0,'#fffbe6')
  glow.addColorStop(.48,color+'cb')
  glow.addColorStop(1,color+'00')
  c.globalAlpha*=pulse
  c.fillStyle=glow
  c.fillRect(-58,-58,116,116)
  c.shadowBlur=7
  c.shadowColor=color
  if(hero==='storm'){
    const seed=Math.floor(t*6)
    if(t>.32){
      c.shadowBlur=0
      bolt(c,14,-86,0,17,seed,color,4)
      for(const d of [-1,1])bolt(c,0,-48,35*d,11,d+seed,color,2)
    }
    c.shadowBlur=7
    for(let i=0;i<5;i++){
      const a=i*tau/5+t*3
      c.beginPath()
      c.arc(0,-5,37+8*(1-t),a,a+.84)
      c.strokeStyle=color
      c.lineWidth=1.6
      c.stroke()
    }
  }else if(hero==='magician'){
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
  }else{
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
  c.restore()
}

// Pull the last streaks of the portrait down to the caster's shoulders.
function converge(c:Ctx,p:Player,hero:Hero,t:number,dual:boolean){
  const u=clamp((t-.53)/.44)
  const edge=p.facing===1?0:480
  const end=FLOOR-p.height-30
  c.save()
  c.globalAlpha*=Math.sin(Math.PI*u)*.84
  c.shadowColor=heroes[hero].color
  c.shadowBlur=8
  for(let i=-2;i<=2;i++){
    const x=edge+p.facing*((dual?151:208)+i*31)
    const y=90-.21*p.height
    const at=(v:number):[number,number]=>[
      x+(p.x-x)*v+p.facing*(i*8-17)*Math.sin(v*Math.PI),
      y+(end-y)*v*v+Math.sin(v*Math.PI)*12
    ]
    c.beginPath()
    const head=clamp(u*1.44-.08*Math.abs(i))
    for(let j=0;j<=10;j++)c.lineTo(...at(clamp(head-.032*j)))
    c.strokeStyle=i%2?'#fffde9':heroes[hero].color
    c.lineWidth=i%2?1.2:.72
    c.stroke()
  }
  c.restore()
}

// Render on the match clock, behind the net, athletes and all shuttle images.
// A simultaneous cast shares a playhead but each half keeps its own artwork.
export function cutIn(c:Ctx,m:Match,view:Perspective,reduced:boolean){
  const progress=1-m.timeStop/TRANSFORM
  const t=reduced?.5:progress
  const dual=m.players.every(p=>p.transform)
  c.save()
  c.globalAlpha=Math.min(1,.18+progress*9,(1-progress)*5)
  c.fillStyle='#05091eb5'
  c.fillRect(0,0,480,252)
  for(const player of m.players){
    if(!player.transform||!player.hero)continue
    const p=view.player(player)
    awaken(c,p,player.hero,t)
    portrait(c,player.hero,p,dual,t)
    if(t>.53)converge(c,p,player.hero,t,dual)
  }
  c.restore()
}
