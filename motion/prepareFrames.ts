import {surface} from '../client/pixels'
import type {frame} from './frames'

// Resample each complete pose once at the game's native 3x resolution.
// Preserve the original outline and use the same baseline at every zoom.
export function prepareFrames<Frame extends string>(sheets:Record<string,CanvasImageSource>,gallery:Record<Frame,ReturnType<typeof frame>>,
  thresholds:Record<string,number>={}){
  const frames={} as Record<Frame,{image:HTMLCanvasElement,x:number,y:number}>
  for(const name of Object.keys(gallery) as Frame[]){
    const {sheet,left,top,right,bottom,unit,root,floor}=gallery[name]
    const w=right-left,h=bottom-top
    const c=surface(Math.round(3*w/unit),Math.round(3*h/unit))
    c.imageSmoothingEnabled=true
    c.imageSmoothingQuality='high'
    c.drawImage(sheets[sheet],left,top,w,h,0,0,c.canvas.width,c.canvas.height)
    // Neighbouring poses share a gutter: a racket and a boot extend
    // past one another. Clip their corners in source coordinates.
    const corner=(x1:number,y1:number,x2:number,y2:number)=>{
      c.clearRect((x1-left)*3/unit,(y1-top)*3/unit,(x2-x1)*3/unit,(y2-y1)*3/unit)
    }
    if(name==='push'&&sheet==='guard')corner(540,970,right,bottom)
    if(name==='lunge'&&sheet==='guard')corner(left,top,625,962)
    // In the lunge sheet the fingertips extend above the next rear boot.
    if(name==='stepHigh')corner(502,408,right,bottom)
    if(name==='stepFlat')corner(left,top,596,260)
    if(name==='stepLow')corner(620,1030,right,bottom)
    if(name==='stepFold')corner(left,top,708,1010)
    const pixels=c.getImageData(0,0,c.canvas.width,c.canvas.height)
    const threshold=thresholds[sheet]??120
    for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=pixels.data[i]>=threshold?255:0
    c.putImageData(pixels,0,0)
    frames[name]={image:c.canvas,x:Math.round((left-root)*3/unit),y:Math.round((top-floor)*3/unit)}
  }
  return frames
}
