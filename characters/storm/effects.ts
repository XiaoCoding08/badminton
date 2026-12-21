import {FLOOR, STUN, FLASH, SMASH_WARNING, RADIUS, WARNING, type Match, type Player} from '../../core/match'
import {box,line,oval,sprite,surface,type Ctx} from '../../client/pixels'
import type {Perspective} from '../../client/perspective'

const dark='#0b0b26',gold='#ffba2f',light='#fff19b'
const team=(side:number)=>side?'#ff4a4f':'#177afa'
const flash=(side:number)=>side?'#ffae65':'#4bfaff'
const mask=[
'..........kk.....kwwwk.............',
'.....gk...kwkk..kwwwwkk...gg.......',
'....kgk..kwwwwkkwwwwwdk..kggk......',
'...kglk.kwwwwwwwwwddwwdkkklgk......',
'...kglkkwwddwwddwwwwdwdkkglgk......',
'...kglgkwddwwwwwwwkkkwwkgllgk......',
'..kkgllggwwwwdkkkkhglkkgllggk......',
'.kwwhggllggkkkmmmgllgkggghhkk......',
'kwwwdkhhgggggksssmglgmmkkkwdk......',
'kwwdddkkhhhhkkmlmsmgmgmmkskwk......',
'.kkwwwwwkkkklmkkllmgmllkkmskk......',
'..kwwddwwwdklmsskkkmkksmmkkk.......',
'.kdwwdwwddkmmkcccckkkcccksmk.......',
'kdwwwddwddksmkccwwckkwwckkkk.......',
'.kkdwwwwdkkmsmmkkkkmmkkmmlmk.......',
'..kddwwddkkgmmmssmmlllmmmskgk......',
'.kdwwwddkmggghgmmkkssskkmgghk......',
'kdwwdddkkhgkkgllggkkkkgglgkkk......',
'.kkdwwdkkmmkwkkkkkgggkkkkwkk.......',
'..kwwddkmmmkwwkwwwwwwwwkwwk........',
'.kdwwddksmmkwwkkkkkkkkkkwwk........',
'kddwwwddksmkkwkkkaaaakkkwkk........',
'.kkddwwwdkmmkkkaaahhaakkkmk........',
'...kddwwwdksmmkkwwwwwwkmmk.........',
'..kdwwwwwddkkmlmmmmmmmlmkk.........',
'..kkdwddwwddkkksllmllskkwk.........',
'....kkddkkwwddkkkssskkdwdk.........',
'......kk..kddwddwkkkwwdkk..........',
'...........kkdkdddkddkk............'
]
const heads=[0,1].map(side=>{
  const ctx=surface(36,29)
  sprite(ctx,1,0,mask,{k:dark,w:'#fffdf6',d:'#b8b9dd',m:'#53467a',l:light,g:gold,h:'#ba6024',s:'#292346',a:team(side),c:flash(side)})
  return ctx.canvas
})
export function drawHead(c:Ctx,side:number){
  c.drawImage(heads[side],-21,-5)
}

// Five drums follow the crest in a shallow arc, behind the mane.
// Their lightning glyphs light up one by one as the rage meter fills.
const arc=[[-14,6],[-8,0],[0,-2.5],[8,0],[14,6]]
// Centers of the five embossed drum faces on the ceremonial sprite.
const crest=[[-16,-50],[-9,-54],[-2,-56],[5,-53],[10,-47]]
function drums(c:Ctx,glow:number,tint:string){
  c.lineWidth=1.6
  c.strokeStyle='#d78b26'
  c.beginPath()
  for(const [x,y] of arc)c.lineTo(x,y)
  c.stroke()
  for(const [i,[x,y]] of arc.entries()){
    c.save()
    c.translate(x,y)
    c.scale(.82,.82)
    const active=i<glow
    for(const [r,col] of [[4.65,dark],[4.18,active?light:gold],[3.46,'#090d2b']] as const){
      c.beginPath()
      c.arc(0,0,r,0,Math.PI*2)
      c.fillStyle=col
      c.fill()
    }
    c.beginPath()
    c.strokeStyle='#fff4b5'
    c.lineWidth=.55
    c.arc(0,0,3.85,Math.PI,Math.PI*1.74)
    c.stroke()
    c.beginPath()
    c.moveTo(1.7,-2.8);c.lineTo(-1.9,.42);c.lineTo(-.17,.42)
    c.lineTo(-1.5,2.9);c.lineTo(2,-.52);c.lineTo(.2,-.52)
    c.closePath()
    c.fillStyle=active?'white':tint
    if(active){c.shadowBlur=5;c.shadowColor=tint}
    c.fill()
    c.restore()
  }
}

export function bolt(c:Ctx,x:number,y:number,u:number,v:number,seed:number,color:string,width=2){
  const segments=9
  let px=x,py=y
  for(let i=1;i<=segments;i++){
    const d=i/segments
    const jitter=i===segments?0:Math.sin(i*17.12+seed*41.2)*.09
    const nx=x+(u-x)*d+(v-y)*jitter,ny=y+(v-y)*d-(u-x)*jitter
    line(c,px,py,nx,ny,color,width)
    line(c,px,py,nx,ny,'#fffef3')
    px=nx;py=ny
  }
}

export function mantle(c:Ctx,p:Player,t:number,x:number,top:number,tint:string,proud:boolean){
  c.save()
  c.translate(-4,-32)
  const power=!!p.charges||!!p.transform
  const col=flash(p.side)
  if(power||p.rage===100){
    for(const dir of [-1,1])bolt(c,dir*13,30,dir*26,-19,Math.floor(t*12)+dir,col)
  }
  const lit=power?5:Math.floor(p.rage/20)
  if(proud){
    c.strokeStyle=light
    c.lineWidth=1
    c.shadowColor=tint
    c.shadowBlur=6
    for(let i=0;i<lit;i++){
      c.beginPath()
      c.arc(crest[i][0]+4,crest[i][1]+32,3.7,0,Math.PI*2)
      c.stroke()
    }
  }else{
    c.translate(4+x,32+top+.5*Math.sin(t*3))
    drums(c,lit,tint)
  }
  c.restore()
  if(p.stun){
    bolt(c,-19,-42,19,-11,Math.floor(t*19),gold,3)
    bolt(c,15,-45,-14,-6,Math.floor(t*24),light,3)
  }
}

const clouds=surface(480,252)
for(let i=0;i<35;i++){
  const y=Math.round(14+10*Math.sin(i*.6))
  oval(clouds,i*15,y,30,18,'#513b96')
  oval(clouds,i*15,y-4,32,19,'#151437')
}
export function stormScene(c:Ctx,m:Match,view:Perspective,t:number){
  const frame=Math.floor(t*14)
  if(m.zones.length||m.players.some(p=>p.hero==='storm'&&(p.charges||p.transform))){
    box(c,0,0,480,252,'#140d4665')
    c.globalAlpha=.84
    c.drawImage(clouds.canvas,0,0)
    c.globalAlpha=1
  }
  for(const z of m.zones){
    const x=Math.round(view.x(z.x)),y=FLOOR+1
    if(z.left>0){
      const remaining=z.left/(z.quick?SMASH_WARNING:WARNING)
      const radius=Math.round(RADIUS*remaining)
      // Translucent pillars show the same horizontal bounds in the air.
      c.save()
      const danger=c.createLinearGradient(0,y-105,0,y)
      danger.addColorStop(0,'#ff540000')
      danger.addColorStop(1,remaining<.3?'#ff4c18a0':'#ff842b54')
      c.fillStyle=danger
      c.fillRect(x-RADIUS,y-105,RADIUS*2,105)
      c.globalAlpha=.52
      for(const dir of [-1,1]){
        const edge=x+dir*RADIUS
        for(let j=0;j<4;j++){
          const h=6+(j*21+(1-remaining)*44)%84
          line(c,edge,y-h,edge,y-h-8,'#ffc64c')
        }
      }
      c.restore()
      oval(c,x,y,RADIUS,8,'#700d34')
      oval(c,x,y,RADIUS-1,7,'#ff6831')
      oval(c,x,y,RADIUS-3,6,'#992240')
      oval(c,x,y,radius,4,'#ffdf50')
      for(const dir of [-1,1]){
        const edge=x+dir*RADIUS
        box(c,edge,y-9,1,13,'#fff7a1')
        line(c,x+dir*4,y+11,x,y+15,'#fff98b',2)
      }
      box(c,x-2,y+18,5,7,'#ff6426')
      box(c,x-2,y+27,5,3,light)
      box(c,x-1,y+18,3,6,light)
    }else{
      c.save()
      c.globalAlpha=(1+z.left/FLASH)*(z.hit?1:.6)
      const col=flash(1-z.target)
      const top=x+Math.round(Math.sin(frame)*26)
      if(z.hit){
        const glow=c.createLinearGradient(x-45,0,x+45,0)
        glow.addColorStop(0,'#4a89ff00')
        glow.addColorStop(.5,col)
        glow.addColorStop(1,'#4a89ff00')
        c.fillStyle=glow
        c.fillRect(x-45,0,90,y)
        bolt(c,top,0,x,y,frame,'#c9faff',11)
      }
      bolt(c,top,0,x,y,frame,col,6)
      bolt(c,top+19,0,x,y,frame+40,col,2)
      for(const dir of [-1,1])bolt(c,x,90,x+dir*37,142,frame+dir,col,2)
      oval(c,x,y,RADIUS,7,col)
      oval(c,x,y,RADIUS-4,4,'white')
      for(let i=-3;i<=3;i++)line(c,x,y,x+i*14,y-22+Math.abs(i)*4,light,2)
      c.restore()
    }
  }
}

// A hit reads at the victim, not at the center of the original telegraph.
// The shuttle is painted afterwards so it never disappears under the effect.
export function shockFeedback(c:Ctx,m:Match,view:Perspective,t:number,reduced:boolean){
  for(const p of m.players){
    if(!p.stun)continue
    const x=Math.round(view.x(p.x)),y=FLOOR-Math.round(p.height)
    const left=p.stun/STUN,age=1-left
    const seed=reduced?1:Math.floor(t*23)
    c.save()
    if(!reduced&&age<.44){
      const f=age/.44
      const shock=c.createRadialGradient(x,y-22,2,x,y-22,62)
      shock.addColorStop(0,'#fffecc')
      shock.addColorStop(.34,'#ffd92792')
      shock.addColorStop(1,'#ff5e0000')
      c.globalAlpha=(1-f)*.95
      c.fillStyle=shock
      c.fillRect(x-64,y-86,128,128)
      for(let i=0;i<13;i++){
        const a=(i+.3)*Math.PI*2/13,r=(35+i%4*5)*(1+f*.58)
        const u=r*Math.cos(a),v=r*Math.sin(a)
        line(c,x+u*.56,y-22+v*.56,x+u,y-22+v,i%2?'#fffde1':'#ffaf2e',2)
      }
      c.globalAlpha=1
    }
    for(const dir of [-1,1]){
      bolt(c,x+dir*11,y-46,x+dir*20,y-12,dir+seed,'#ffb028',2)
      bolt(c,x+dir*20,y-12,x+dir*6,y,dir-seed,'#ffdc40',2)
    }
    // Keep the status visible after the bolt fades, even on an airborne hit.
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3+(reduced?0:age*8)
      const sx=x+16*Math.cos(a),sy=y-54+4*Math.sin(a)
      c.beginPath()
      for(let n=0;n<10;n++){
        const angle=n*Math.PI/5-Math.PI/2+a*.2
        const r=n%2?2:5
        c.lineTo(sx+r*Math.cos(angle),sy+r*Math.sin(angle))
      }
      c.closePath()
      c.lineWidth=1.6
      c.strokeStyle='#482126'
      c.stroke()
      c.fillStyle='#ffeb47'
      c.fill()
    }
    // Ground lock and countdown follow the actual stun ticks, even across
    // a second player's cut-in, a pause, or a guest reconciliation.
    const cx=Math.min(451,Math.max(29,x))
    box(c,cx-26,FLOOR+9,53,19,'#200e27')
    box(c,cx-25,FLOOR+10,51,13,'#a62c14')
    box(c,cx-24,FLOOR+24,Math.ceil(49*left),2,'#ffdc44')
    c.font='italic 900 10px "PingFang SC","Microsoft YaHei",sans-serif'
    c.textAlign='center'
    c.fillStyle='#fff8c9'
    c.fillText('雷击眩晕',cx,FLOOR+20)
    c.restore()
  }
}

const tau=Math.PI*2
export function awaken(c:Ctx,t:number,color:string,pulse:number){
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
}
