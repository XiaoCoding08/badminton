import {FLOOR,CUT_IN_TICKS,REAL_STEP,type Match,type Player} from '../core/match'
import encoreUrl from '../characters/naiwa/assets/highlights/encore.webp'
import judgmentUrl from '../characters/storm/assets/highlights/judgment.png'
import finaleUrl from '../characters/magician/assets/highlights/grand-finale.png'
import overdriveUrl from '../characters/engineer/assets/highlights/overdrive.png'
import {heroes,type Hero} from '../characters/registry'
import {surface,type Ctx} from './pixels'
import type {Perspective} from './perspective'
import {presentation} from '../characters/presentation'
import {mix} from '../characters/common/jump'

const illustrations={
  naiwa:{url:encoreUrl,x:.69,y:.435,title:'STARRY DUET'},
  storm:{url:judgmentUrl,x:.70,y:.5,title:'DIVINE JUDGMENT'},
  magician:{url:finaleUrl,x:.69,y:.55,title:'GRAND FINALE'},
  engineer:{url:overdriveUrl,x:.74,y:.56,title:'FULL THROTTLE'}
}
const images:Partial<Record<Hero,HTMLImageElement>>={}
const prepared=new Map<Hero,Promise<void>>()
type Caster=Pick<Player,'side'|'x'|'height'|'facing'>

// Decode alone doesn't warm the scaled image, glyphs or shadow passes.
// Exercise the same drawing path offscreen without firing a match event.
async function warmHighlight(hero:Hero,detail:number){
  let image:HTMLImageElement|undefined=new Image()
  image.decoding='async'
  image.src=illustrations[hero].url
  try{await image.decode()}catch{image=undefined}

  const c=surface(364*detail,192*detail)
  c.scale(detail,detail)
  const p:Caster={side:0,facing:1,x:110,height:55}
  awaken(c,p,hero,.4)
  portrait(c,hero,p,0,.4,image)
  // Snapshot to submit deferred canvas commands without a synchronous pixel read.
  if(typeof createImageBitmap==='function'){
    try{(await createImageBitmap(c.canvas)).close()}catch{/* Optional warm-up. */}
  }
  if(image)images[hero]=image
  else prepared.delete(hero) // Retry on the next selection.
}

export function prepareHighlight(hero:Hero,detail:number){
  const pending=prepared.get(hero)
  if(pending)return pending
  const job=warmHighlight(hero,detail).catch(()=>{prepared.delete(hero)})
  prepared.set(hero,job)
  return job
}

const clamp=(n:number)=>Math.max(0,Math.min(1,n))

// Keep the original wipe and fade speeds. Spend the extra time at full width
// with the portrait, sheen and particles still moving.
const motionTicks=Math.round(.6/REAL_STEP)
function progress(ticks:number){
  const elapsed=CUT_IN_TICKS-ticks
  const enter=motionTicks*.16,exit=motionTicks*.35
  if(elapsed<=enter)return elapsed/motionTicks
  if(ticks<=exit)return 1-ticks/motionTicks
  return .16+.49*(elapsed-enter)/(CUT_IN_TICKS-enter-exit)
}

// Positive local X always points into the court. Flip the lettering back
// separately so both players read correctly in the guest's mirrored view.
function portrait(c:Ctx,hero:Hero,p:Caster,shared:number,t:number,dedicated=images[hero]){
  const judgment=hero==='storm'
  const special=illustrations[hero]
  const art=dedicated??document.getElementById(hero+'Art') as HTMLImageElement
  const {x,y,zoom,ink}=heroes[hero].portrait
  const accent=judgment||hero==='magician'?'#ffda7a':heroes[hero].color
  // Scale the frame and portrait together. Jumping only moves the strip up.
  const fullSpan=348,span=mix(fullSpan,239,shared),eye=span*.7
  const enter=1-(1-clamp(t/.16))**3,exit=clamp((t-.65)/.34)**2
  const w=(span+30)*enter-30
  const airborne=clamp(p.height/48)
  const h=span*.14*(1-exit)
  c.save()
  // The concert artwork has a higher eyeline. Clear the centre scoreboard
  // even in midair, keeping shared portraits aligned with the other hero.
  const inset=hero==='naiwa'?(1-shared)*(14+6*airborne):0
  c.translate(p.facing===1?0:480,93-12*airborne+inset)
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
    const width=span*(1-.07*t)
    c.translate(eye-32*(1-enter),0)
    c.imageSmoothingEnabled=true
    if(dedicated){
      c.drawImage(art,-width*special.x,-width*special.y/3,width,width/3)
    }else{
      const k=zoom*width/fullSpan
      c.scale(-k,k)
      // Extend the mirrored poster's edge under the title gradient.
      c.drawImage(art,art.naturalWidth-1,0,1,art.naturalHeight,480-x,-y,span/k,240)
      c.drawImage(art,-x,-y,480,240)
    }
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
  c.translate(mix(74,54,shared)*enter,-3*airborne)
  c.scale(p.facing,1)
  c.transform(1,0,-.12,1,0,0)
  c.textAlign='center'
  c.shadowColor='#03071b'
  c.shadowBlur=8
  c.fillStyle=accent
  c.font='bold '+mix(7,6,shared)+'px Georgia, serif'
  c.fillText((p.side+1)+'P   /   '+special.title,0,-10)
  c.fillStyle='#fffcee'
  c.font='900 '+(hero==='naiwa'?mix(24,18,shared):mix(28,21,shared))+'px "Songti SC","STSong",serif'
  c.fillText(heroes[hero].highlight,0,mix(18,13,shared))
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
  return eye
}

function awaken(c:Ctx,p:Caster,hero:Hero,t:number){
  const color=heroes[hero].color
  const pulse=Math.sin(t*Math.PI)
  c.save()
  c.translate(p.x,FLOOR-p.height-28)
  c.scale(p.facing,1)
  const glow=c.createRadialGradient(0,0,5,0,0,58)
  glow.addColorStop(0,'#fffbe6')
  glow.addColorStop(.48,color+'cb')
  glow.addColorStop(1,color+'00')
  c.globalAlpha*=pulse*(hero==='magician'?.58*clamp((t-.45)/.12):1)
  c.fillStyle=glow
  c.fillRect(-58,-58,116,116)
  c.shadowBlur=7
  c.shadowColor=color
  presentation[hero].awaken(c,t,color,pulse)
  c.restore()
}

// Pull the last streaks of the portrait down to the caster's shoulders.
function converge(c:Ctx,p:Player,hero:Hero,t:number,eye:number){
  const u=clamp((t-.53)/.44)
  const edge=p.facing===1?0:480
  const end=FLOOR-p.height-30
  c.save()
  c.globalAlpha*=Math.sin(Math.PI*u)*.84
  c.shadowColor=heroes[hero].color
  c.shadowBlur=8
  for(let i=-2;i<=2;i++){
    const x=edge+p.facing*(eye+i*31)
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

function opacity(ticks:number){
  const t=progress(ticks)
  return Math.min(1,.18+t*9,(1-t)*5)
}

// Each cast has its own clock. Make room as the other portrait enters
// and reclaim the full width only as it fades, without restarting either.
function sharedSpace(ticks:number,other:number,reduced:boolean){
  if(!other)return 0
  if(reduced||ticks===other)return 1
  return clamp((other>ticks?CUT_IN_TICKS-other:other)/(motionTicks*.08))
}

export function dimArena(c:Ctx,m:Match){
  // Dim the arena only once, behind both players and the live shuttle.
  c.save()
  c.globalAlpha=Math.max(opacity(m.players[0].cutIn),opacity(m.players[1].cutIn))
  c.fillStyle='#05091eb5'
  c.fillRect(0,0,480,252)
  c.restore()
}

export function cutIn(c:Ctx,m:Match,view:Perspective,reduced:boolean){
  for(const player of m.players){
    if(!player.cutIn||!player.hero)continue
    const p=view.player(player)
    const t=reduced?.5:progress(player.cutIn)
    const shared=sharedSpace(player.cutIn,m.players[1-player.side].cutIn,reduced)
    c.save()
    c.globalAlpha=opacity(player.cutIn)
    if(!reduced)awaken(c,p,player.hero,t)
    const eye=portrait(c,player.hero,p,shared,t)
    if(t>.53)converge(c,p,player.hero,t,eye)
    c.restore()
  }
}
