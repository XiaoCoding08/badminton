import {FLOOR, STEP, type Event, type Match, type Side} from '../core/match.ts'
import {box,line,oval,type Ctx} from './pixels.ts'

export type Strike='serve'|'clear'|'drive'|'drop'|'slice'|'block'|'smash'|'perfect'|'weak'|'floor'|'net'

// Fixed steps, independent of rendering rate. Use the resolved shot, so
// a blocked smash feels like a block and a missed swing never stops time.
const stopTicks:Record<Strike,number>={
  perfect:6,smash:4,drive:2,clear:2,drop:1,slice:1,block:1,weak:1,serve:1,floor:0,net:0
}
type StopOptions={machine?:boolean,palm?:boolean,overdrive?:boolean}

export class HitStop {
  private left=0
  age=0
  start(kind:Strike,age=0,{machine,palm,overdrive}:StopOptions={}){
    this.age=age
    // If a remote snapshot is already in flight, don't pin the shuttle
    // in mid-air or apply an old contact a second time.
    this.left=0
    if(machine||age>=STEP/2||ending(kind))return
    // Overdrive belongs to the outgoing ball, even on the last charge.
    // A low powered smash is classified as weak but still uses a charge.
    const extra=palm?(heavy(kind)?2:1)+(overdrive?4:0):0
    this.left=(stopTicks[kind]+extra)*STEP
  }
  // Return the part of the interval available for motion. Sparks and
  // audio run from contact, while the simulation and both rigs wait.
  advance(dt:number){
    this.age+=dt
    const held=Math.min(this.left,dt)
    this.left-=held
    return dt-held
  }
}

// Read the resolved return, never just the key. A buffered smash can still
// become a weak lift, and a drop can turn into a last-second block.
export function strikeFor(e:Event,m:Match):Strike|undefined{
  const q=m.ball.quality
  switch(e){
    case 'serve':return 'serve'
    case 'clear':return q==='weak'?'weak':q==='placed'?'drive':'clear'
    case 'drop':return q==='perfect'?'block':q==='placed'?'slice':'drop'
    case 'smash':return q==='perfect'?'perfect':q==='low'?'weak':'smash'
    case 'point':
    case 'win':return m.reason==='下网'?'net':'floor'
  }
}
export type Impact={
  kind:Strike,side:Side,x:number,y:number,t:number,direction:number,powered:boolean,palm:boolean,overdrive?:boolean,recoil?:boolean
}
// Local to the striker at contact. The shuttle and player can both keep
// moving during follow-through without dragging the racket back to the hit.
export type Swing={kind:Strike,age:number,ahead:number,height:number,color:string}
const white='#fffef0'
const palette:Record<Strike,string>={
  serve:'#ffdb60',clear:'#9adfff',drive:'#41bfff',drop:'#85ffce',slice:'#39ffbf',
  block:'#42fff4',smash:'#ff9d24',perfect:'#ff5424',weak:'#d8c9ed',floor:'#ffcc49',net:'#e2e6ff'
}
export const impactColor=(hit:Impact)=>hit.overdrive||hit.recoil?'#ff952e':hit.powered?'#54f5ff':palette[hit.kind]
export const ending=(kind:Strike)=>kind==='floor'||kind==='net'
export const heavy=(kind:Strike)=>kind==='smash'||kind==='perfect'

// Ellipse in the plane perpendicular to the outgoing shuttle.
function ring(c:Ctx,x:number,y:number,angle:number,r:number,scale:number,color:string){
  const u=Math.cos(angle),v=Math.sin(angle)
  let px=x+r*scale*u,py=y+r*scale*v
  for(let i=1;i<=32;i++){
    const a=i*Math.PI/16,f=Math.cos(a)*r*scale,g=Math.sin(a)*r
    const nx=x+f*u-g*v,ny=y+f*v+g*u
    line(c,px,py,nx,ny,color)
    px=nx;py=ny
  }
}

// Keep the hitting side clear: the edge of the gauntlet should stay
// visible while the sparks move away on either side of the shuttle.
function palmSmash(c:Ctx,hit:Impact,age:number,reduced:boolean){
  const perfect=hit.kind==='perfect'
  const t=age/(perfect?.16:.13)
  if(t>=1)return
  const color=impactColor(hit),scale=(perfect?1:.84)*(reduced?.68:1)
  const u=Math.cos(hit.direction),v=Math.sin(hit.direction)
  const point=(x:number,y:number):[number,number]=>[
    hit.x+scale*(x*u-y*v),hit.y+scale*(x*v+y*u)]
  const spread=1-(1-t)**3
  c.save()
  c.globalAlpha=Math.min(1,1.55*(1-t))
  for(const side of [-1,1]){
    for(const [i,[dx,dy]] of [[35,11],[22,18],[7,21]].entries()){
      const d=side*dy*(side===-1&&i===1?1.17:1)
      const from=.08+.89*spread,to=from+(.36-.05*i)*(1-t)
      const a=point(dx*from,d*from),b=point(dx*to,d*to)
      line(c,...a,...b,color,t<.28?2:1)
      if(t<.5)line(c,...a,...point(dx*(from+to)/2,d*(from+to)/2),white)
      if(!reduced)box(c,...point(dx*(to+.14),d*(to+.14)),2,2,i?color:white)
    }
  }
  const core=Math.max(0,1-age/.052)
  if(core>0){
    const [x,y]=point(2,0)
    line(c,x,y,...point(15*core,0),color,3)
    oval(c,x,y,Math.ceil(4*scale*core),Math.ceil(4*scale*core),white)
  }
  c.restore()
}

export function drawImpact(c:Ctx,hit:Impact,age:number,reduced:boolean){
  const {x,y,kind,direction}=hit
  const strong=heavy(kind),perfect=kind==='perfect',block=kind==='block'
  const small=kind==='weak'||kind==='drop'||kind==='net'
  const t=age/(perfect?.29:strong||block?.24:small?.14:.19)
  if(t<0||t>=1)return
  if(hit.palm&&strong)return palmSmash(c,hit,age,reduced)
  const color=impactColor(hit)
  const extent=(perfect?38:strong?30:block?24:small?13:19)*(reduced?.68:1)
  const spread=1-(1-t)**3
  c.save()
  c.globalAlpha=Math.min(1,(1-t)*1.8)
  if(kind==='floor'){
    ring(c,x,FLOOR,Math.PI/2,5+24*spread,.18,white)
    oval(c,x,FLOOR,Math.round(14*(1-t)),1,color)
    for(const sign of [-1,1])for(let i=0;i<5;i++){
      const dx=sign*(4+spread*(11+6*i)),dy=Math.sin(t*Math.PI)*(16-i*3)
      line(c,x+dx,y-dy,x+dx-sign*4,y-dy+1,i%2?color:white,2)
    }
    c.restore()
    return
  }
  const u=Math.cos(direction),v=Math.sin(direction)
  // Against the shuttle trail the closed shock wave reads as a racket
  // head. Mechanical palm strikes keep the flash and open sparks only.
  if(!hit.palm&&!hit.recoil&&(strong||block||kind==='drive')){
    const r=6+extent*.64*spread
    ring(c,x+u*r*.26,y+v*r*.26,direction,r,block?.93:.45,color)
    if(t<.55)ring(c,x,y,direction,r*.83,block?.9:.42,white)
  }
  // A bright core, then tapered shards. Leave a clear lane in front of the cork.
  const count=perfect?12:strong?9:small?5:8
  for(let i=0;i<count;i++){
    const a=direction+.53+i*(Math.PI*2-1.06)/(count-1)
    const r=extent*(.62+.38*((7*i)%11)/10)
    const dx=Math.cos(a)*r,dy=Math.sin(a)*r
    const outer=.4+.7*spread,inner=outer-(1-t)*.44
    line(c,x+dx*inner,y+dy*inner,x+dx*outer,y+dy*outer,i%3===0?white:color)
    if(t<.6)line(c,x+dx*inner,y+dy*inner,x+dx*(inner+.14),y+dy*(inner+.14),white,strong?3:2)
    if(i%2===0)box(c,x+dx*outer*1.19,y+dy*outer*1.19+9*t*t,2,2,color)
  }
  if(t<.42){
    const size=Math.ceil((1-t/.42)*extent*.44)
    const a=block?0:direction+.4
    for(let i=0;i<8;i++){
      const dx=Math.cos(a+i*Math.PI/4),dy=Math.sin(a+i*Math.PI/4)
      const len=i%2?size*.54:size
      line(c,x-1,y-1,x+dx*len,y+dy*len,color,3)
      line(c,x,y,x+dx*len*.85,y+dy*len*.85,white,2)
    }
    oval(c,x,y,Math.ceil(size*.36),Math.ceil(size*.36),white)
  }
  c.restore()
}

export function drawTrail(c:Ctx,trail:{x:number,y:number}[],hit:Impact){
  const kind=hit.kind,power=heavy(kind)
  const tint=impactColor(hit)
  const width=hit.overdrive?10:kind==='perfect'?7:power||kind==='block'?5:kind==='weak'?2:3
  const hot=power&&!hit.powered
  const opacity=c.globalAlpha
  c.save()
  for(let i=1;i<trail.length;i++){
    const p=trail[i-1],q=trail[i],f=i/trail.length
    const w=Math.max(1,Math.round(width*f)),o=Math.floor(w/2)
    c.globalAlpha=opacity*f*(power?.96:.74)
    if(hit.overdrive){
      // A hot core inside a wider red wake, with short, detached sparks.
      line(c,p.x-o-2,p.y-o-2,q.x-o-2,q.y-o-2,'#de4019',w+4)
      if(i%3===1){
        const offset=(i%2?-1:1)*(9+(i*7)%6)
        line(c,p.x,p.y+offset,q.x+q.x-p.x,q.y+offset,'#ffcf48',2)
      }
    }
    line(c,p.x-o,p.y-o,q.x-o,q.y-o,tint,w)
    if(f>.32){
      const core=Math.ceil(w*(hit.overdrive?.6:.43)),d=Math.floor(core/2)
      line(c,p.x-d,p.y-d,q.x-d,q.y-d,hot?'#ffef72':white,core)
    }
    if(power&&!hit.overdrive&&f<.78&&i%3===0){
      const offset=(i%2?-1:1)*(5+f*4)
      line(c,p.x,p.y+offset,q.x,q.y+offset,tint)
    }
  }
  c.restore()
}

export function puff(c:Ctx,x:number,age:number,small=false){
  const t=age/(small?.13:.24)
  if(t<0||t>1)return
  c.save()
  c.globalAlpha=1-t
  for(const dir of [-1,1])for(let i=0;i<4;i++){
    const f=small?.55:1
    const dx=dir*(7+(14+6*i)*t)*f
    const y=FLOOR-(8-i*2)*Math.sin(t*Math.PI)*f
    line(c,x+dx,y,x+dx-dir*5*(1-t),y+1,i%2?'#c1ffea':'#fff4c7',2)
  }
  c.restore()
}
