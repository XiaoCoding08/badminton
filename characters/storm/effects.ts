import {FLOOR,NET,REAL_STEP,type Match,type Player} from '../../core/match'
import {WARNING,FLASH,FIELD,SHOCK_TICKS,MAX_SHOCK,shockPercent,JUDGMENT_RADIUS} from './skill'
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
function drums(c:Ctx,glow:number,tint:string,primed:boolean){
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
    c.fillStyle=primed&&i===2?gold:active?'white':tint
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
  const power=p.field>0
  const col=flash(p.side)
  if(power||p.rage===100){
    for(const dir of [-1,1])bolt(c,dir*13,30,dir*26,-19,Math.floor(t*12)+dir,col)
  }
  const lit=power?Math.min(5,1+Math.floor((FIELD-p.field)*REAL_STEP/.052)):Math.floor(p.rage/20)
  if(proud){
    c.strokeStyle=light
    c.lineWidth=1
    c.shadowColor=tint
    c.shadowBlur=6
    for(let i=0;i<lit;i++){
      c.beginPath()
      c.strokeStyle=p.judgmentReady&&i===2?gold:light
      c.arc(crest[i][0]+4,crest[i][1]+32,3.7,0,Math.PI*2)
      c.stroke()
    }
  }else{
    c.translate(4+x,32+top+.5*Math.sin(t*3))
    drums(c,lit,tint,p.judgmentReady)
  }
  c.restore()
}

const clouds=surface(480,252)
for(let i=0;i<35;i++){
  const y=Math.round(14+10*Math.sin(i*.6))
  oval(clouds,i*15,y,30,18,'#513b96')
  oval(clouds,i*15,y-4,32,19,'#151437')
}
export function stormScene(c:Ctx,m:Match,view:Perspective,t:number,reduced:boolean){
  const frame=reduced?0:Math.floor(t*14)
  if(m.zones.length||m.players.some(p=>p.field)){
    box(c,0,0,480,252,'#140d4638')
    c.globalAlpha=.84
    c.drawImage(clouds.canvas,0,0)
    c.globalAlpha=1
  }
  for(const z of m.zones){
    const x=view.x(z.x),y=FLOOR+1,r=z.radius
    const wide=r===JUDGMENT_RADIUS
    const col=wide?'#ffce49':'#60edff',base=wide?'#8c4512':'#0c477d'
    c.save()
    // Clip at the net without shifting the locked centre on either side.
    c.beginPath()
    c.rect(x<NET?0:NET,0,NET,252)
    c.clip()
    if(z.left>0){
      const remaining=z.left/WARNING
      const danger=c.createLinearGradient(0,y-88,0,y)
      danger.addColorStop(0,col+'00')
      danger.addColorStop(1,col+(remaining<.3?'98':'40'))
      c.fillStyle=danger
      c.fillRect(x-r,y-88,r*2,88)
      for(const dir of [-1,1]){
        const edge=x+dir*r
        for(let j=0;j<4;j++){
          const h=6+(j*21+(reduced?0:(1-remaining)*44))%84
          line(c,edge,y-h,edge,y-h-8,col)
        }
        box(c,edge,y-9,1,13,'#ffffff')
      }
      oval(c,x,y,r,8,col)
      oval(c,x,y,r-1.5,6,base)
      if(wide){
        oval(c,x,y,r-6,5,light)
        oval(c,x,y,r-8,4,base)
      }
      // Fixed danger edges, separate countdown below the players' feet.
      box(c,x-r,y+11,2*r,4,dark)
      box(c,x-r*remaining,y+12,2*r*remaining,2,col)
    }else{
      c.globalAlpha=(1+z.left/FLASH)*(z.hit?1:.55)
      if(!reduced){
        const top=x+Math.round(Math.sin(frame)*24)
        bolt(c,top,0,x,y,frame,col,z.hit?8:4)
        for(const dir of [-1,1])bolt(c,x,90,x+dir*(r-2),142,frame+dir,col,2)
      }
      oval(c,x,y,r,7,col)
      oval(c,x,y,r-4,4,'white')
    }
    c.restore()
  }
}

export function shockFeedback(c:Ctx,m:Match,view:Perspective,t:number,reduced:boolean){
  for(const p of m.players){
    if(!p.shockTicks)continue
    const x=Math.round(view.x(p.x)),y=FLOOR-Math.round(p.height)
    const left=p.shockTicks/SHOCK_TICKS
    const seed=reduced?1:Math.floor(t*9)
    const col=p.shockStacks===MAX_SHOCK?'#ffab58':p.shockStacks===2?'#fff19b':'#80ebff'
    c.save()
    for(const dir of [-1,1]){
      bolt(c,x+dir*13,y-36,x+dir*20,y-12,dir+seed,col,2)
      bolt(c,x+dir*20,y-12,x+dir*6,y,dir-seed,col,2)
    }
    // Leave the centre clear for shot feedback even when both players rush the net.
    const cx=x<NET?Math.max(31,Math.min(x,NET-69)):Math.min(449,Math.max(x,NET+69))
    box(c,cx-29,FLOOR+17,58,16,dark)
    box(c,cx-27,FLOOR+30,Math.ceil(54*left),2,col)
    c.font='900 9px "PingFang SC","Microsoft YaHei",sans-serif'
    c.textAlign='center'
    c.fillStyle=col
    c.fillText(p.shockStacks+'层 减速'+shockPercent(p.shockStacks)+'%',cx,FLOOR+27)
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
