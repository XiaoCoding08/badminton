import {surface} from '../../client/pixels'
import type {frame} from './frames'

// Resample each complete pose once at the game's native 3x resolution.
// Preserve the original outline and use the same baseline at every zoom.
export function prepareFrames<Frame extends string>(sheets:Record<string,CanvasImageSource>,gallery:Record<Frame,ReturnType<typeof frame>>,
  options:{
    thresholds?:Record<string,number>
    clips?:Partial<Record<Frame,[number,number,number,number]>>
  }={}){
  const frames={} as Record<Frame,{image:HTMLCanvasElement,x:number,y:number}>
  for(const name of Object.keys(gallery) as Frame[]){
    const {sheet,left,top,right,bottom,unit,root,floor}=gallery[name]
    const w=right-left,h=bottom-top
    const c=surface(Math.round(3*w/unit),Math.round(3*h/unit))
    c.imageSmoothingEnabled=true
    c.imageSmoothingQuality='high'
    c.drawImage(sheets[sheet],left,top,w,h,0,0,c.canvas.width,c.canvas.height)
    // A neighbouring pose can cross a corner of the crop.
    const clip=options.clips?.[name]
    if(clip){
      const [x1,y1,x2,y2]=clip
      c.clearRect((x1-left)*3/unit,(y1-top)*3/unit,(x2-x1)*3/unit,(y2-y1)*3/unit)
    }
    const pixels=c.getImageData(0,0,c.canvas.width,c.canvas.height)
    const threshold=options.thresholds?.[sheet]??120
    for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=pixels.data[i]>=threshold?255:0
    c.putImageData(pixels,0,0)
    frames[name]={image:c.canvas,x:Math.round((left-root)*3/unit),y:Math.round((top-floor)*3/unit)}
  }
  return frames
}
