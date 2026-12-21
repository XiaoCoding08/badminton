// All art is painted at native pixel resolution. Integer fills keep the
// silhouettes crisp even at non-integer browser zoom.
export type Ctx = CanvasRenderingContext2D
export const ink = '#182340'
export function surface(w:number,h:number) {
  const canvas = document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  const ctx=canvas.getContext('2d')!
  ctx.imageSmoothingEnabled=false
  return ctx
}
export function box(c:Ctx,x:number,y:number,w:number,h:number,color:string) {
  c.fillStyle=color
  c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
}
export function oval(c:Ctx,x:number,y:number,rx:number,ry:number,color:string) {
  for(let i=-ry;i<=ry;i++){
    const r=Math.round(rx*Math.sqrt(1-(i/(ry+.35))**2))
    box(c,x-r,y+i,r*2+1,1,color)
  }
}
export function line(c:Ctx,x:number,y:number,u:number,v:number,color:string,width=1) {
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))))
  for(let i=0;i<=n;i++) box(c,x+(u-x)*i/n,y+(v-y)*i/n,width,width,color)
}
export function sprite(c:Ctx,x:number,y:number,rows:string[],colors:Record<string,string>){
  rows.forEach((row,j)=>[...row].forEach((key,i)=>{
    if(colors[key])box(c,x+i,y+j,1,1,colors[key])
  }))
}
const digits: Record<string,string> = {
  '0':'01110110111101111011110111101101110','1':'00100011001110000100001000010011111',
  '2':'11110000110001101110110001100011111','3':'11110000110001101110000110001111110',
  '4':'00011001110101111011111110001100011','5':'11111110001111000011000110001111110',
  '6':'01110110001100011110110111101101110','7':'11111000110001100110011000110001100',
  '8':'01110110111101101110110111101101110','9':'01110110111101101111000110001101110',
  'P':'11110110111101111110110001100011000'
}
export function label(c:Ctx,value:string,x:number,y:number,color:string,s=1){
  for(const ch of value){
    const bits=digits[ch]
    for(let i=0;i<35;i++)if(bits[i]==='1')box(c,x+i%5*s,y+Math.floor(i/5)*s,s,s,color)
    x+=s*6
  }
}
