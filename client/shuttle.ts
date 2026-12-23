import {type Ctx,box,ink,surface} from './pixels'

const feather=[
  'kkk.kkk.kkk','kwwkwwwkwwk','kwwwwwwwwwk','.kwdwwwdwk.',
  '.kwdwwwdwk.','..kwdwdwk..','..kwwwwwk..','...kkkkk...',
  '..kyyyyyk..','..kwwwwwk..','..kwwwwdk..','...kdddk...','....kkk....'
]
const featherColors:Record<string,string>={k:ink,w:'#fffef6',d:'#b8d5ea',y:'#ffb819'}
const size=.9
const radius=13,side=radius*2+1
const stamp=surface(side,side)
// Sample at pixel centers, with the cork leading the direction of travel.
export function shuttle(c:Ctx,x:number,y:number,angle:number,contrast=false) {
  if(contrast){
    const r=16*size
    const shade=c.createRadialGradient(x,y,2*size,x,y,r)
    shade.addColorStop(0,'#07122ceb')
    shade.addColorStop(1,'#07122c00')
    c.fillStyle=shade
    c.fillRect(x-r,y-r,2*r,2*r)
  }
  // Scale the finished pixel art around the cork so adjacent pixels never leave seams.
  stamp.clearRect(0,0,side,side)
  const u=Math.sin(angle),v=-Math.cos(angle)
  for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
    const row=feather[10+Math.round(j*u-i*v)]
    const color=row && featherColors[row[5+Math.round(i*u+j*v)]]
    if(color)box(stamp,radius+i,radius+j,1,1,color)
  }
  const width=side*size
  c.save()
  c.imageSmoothingEnabled=false
  c.drawImage(stamp.canvas,Math.round(x)+.5-width/2,Math.round(y)+.5-width/2,width,width)
  c.restore()
}
