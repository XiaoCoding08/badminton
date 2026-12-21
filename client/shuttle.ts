import {type Ctx,box,ink} from './pixels'

const feather=[
  'kkk.kkk.kkk','kwwkwwwkwwk','kwwwwwwwwwk','.kwdwwwdwk.',
  '.kwdwwwdwk.','..kwdwdwk..','..kwwwwwk..','...kkkkk...',
  '..kyyyyyk..','..kwwwwwk..','..kwwwwdk..','...kdddk...','....kkk....'
]
const featherColors:Record<string,string>={k:ink,w:'#fffef6',d:'#b8d5ea',y:'#ffb819'}
// Sample at pixel centers, with the cork leading the direction of travel.
export function shuttle(c:Ctx,x:number,y:number,angle:number,contrast=false) {
  if(contrast){
    const shade=c.createRadialGradient(x,y,2,x,y,16)
    shade.addColorStop(0,'#07122ceb')
    shade.addColorStop(1,'#07122c00')
    c.fillStyle=shade
    c.fillRect(x-16,y-16,32,32)
  }
  const u=Math.sin(angle),v=-Math.cos(angle)
  for(let j=-13;j<=13;j++)for(let i=-13;i<=13;i++){
    const row=feather[10+Math.round(j*u-i*v)]
    const color=row && featherColors[row[5+Math.round(i*u+j*v)]]
    if(color)box(c,x+i,y+j,1,1,color)
  }
}
