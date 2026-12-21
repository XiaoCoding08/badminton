import {FLOOR,CUT_IN_TICKS,type Match,type Player} from '../core/match'
import {heroes,type Hero} from '../characters/registry'
import type {Ctx} from './pixels'
import type {Perspective} from './perspective'
import {presentation} from '../characters/presentation'

const clamp=(n:number)=>Math.max(0,Math.min(1,n))

// Positive local X always points into the court. Flip the lettering back
// separately so both players read correctly in the guest's mirrored view.
function portrait(c:Ctx,hero:Hero,p:Player,t:number){
  const art=document.getElementById(hero+'Art') as HTMLImageElement
  const {x,y,zoom,title,ink}=heroes[hero].portrait
  const accent=heroes[hero].color
  const span=151,eye=105,h=16
  const enter=1-(1-clamp(t/.2))**3,exit=clamp((t-.76)/.24)**2
  const w=span-12
  c.save()
  c.translate(p.facing===1?0:480,51)
  c.scale(p.facing,1)
  c.translate(10-span*(1-enter+exit),0)
  c.transform(1,-.036,0,1,0,0)
  c.globalAlpha*=.95
  c.beginPath()
  c.moveTo(-4,-h)
  c.lineTo(w,-h)
  c.lineTo(w-15,h)
  c.lineTo(-4,h)
  c.closePath()
  c.save()
  c.clip()
  c.fillStyle='#081025'
  c.fillRect(-4,-h,span+4,2*h)
  if(art.naturalWidth){
    c.save()
    const k=zoom*(.565-.052*t)
    c.translate(eye,0)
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
  c.fillRect(-4,-h,span+4,2*h)
  c.save()
  c.translate(t*span*1.65-62,0)
  const sheen=c.createLinearGradient(0,0,60,28)
  sheen.addColorStop(0,'#ffffff00')
  sheen.addColorStop(.62,'#fffce34a')
  sheen.addColorStop(1,'#ffffff00')
  c.fillStyle=sheen
  c.fillRect(-40,-h,150,h*2)
  c.restore()
  c.translate(36,0)
  c.scale(p.facing,1)
  c.transform(1,0,-.12,1,0,0)
  c.textAlign='center'
  c.shadowColor='#03071b'
  c.shadowBlur=8
  c.fillStyle=accent
  c.font='bold 4.8px Georgia, serif'
  c.fillText((p.side+1)+'P   /   '+title,0,-6,68)
  c.fillStyle='#fffcee'
  c.font='900 15px "Songti SC","STSong",serif'
  c.fillText(heroes[hero].skill,0,10,67)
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
  c.lineTo(w-5,h*.29)
  c.moveTo(w-16,h+2)
  c.lineTo(w*.38,h+2)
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
  presentation[hero].awaken(c,t,color,pulse)
  c.restore()
}

// Draw behind the court and shuttle. Leave the central scoreboard unobstructed.
export function cutIn(c:Ctx,m:Match,view:Perspective,reduced:boolean){
  for(const player of m.players){
    if(!player.cutIn||!player.hero)continue
    const p=view.player(player)
    const progress=1-player.cutIn/CUT_IN_TICKS
    const t=reduced?.5:progress
    c.save()
    c.globalAlpha=Math.min(1,.2+progress*9,(1-progress)*5)
    if(!reduced)awaken(c,p,player.hero,t)
    portrait(c,player.hero,p,t)
    c.restore()
  }
}
