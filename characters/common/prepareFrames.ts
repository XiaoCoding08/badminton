import {surface} from '../../client/pixels'
import type {frame} from './frames'

// Some drafts have a nearly opaque white matte. Remove it at the source
// resolution so the downsampling filter can't mix it into the outline.
function unmatte(source:CanvasImageSource,x:number,y:number,w:number,h:number,threshold:number){
  const c=surface(w,h)
  c.drawImage(source,x,y,w,h,0,0,w,h)
  const image=c.getImageData(0,0,w,h),d=image.data
  for(let i=0;i<d.length;i+=4){
    const light=Math.min(d[i],d[i+1],d[i+2])
    const matte=light>155&&Math.max(d[i],d[i+1],d[i+2])-light<30
    d[i+3]=matte||d[i+3]<threshold?0:255
  }
  c.putImageData(image,0,0)
  return c.canvas
}

// Limit the pale fringe to the brightness of the pixel-art ink.
// Only touch the outermost pixel, keeping white fabrics and highlights.
function cleanOutline({data:d,width:w,height:h}:ImageData){
  for(let i=3;i<d.length;i+=4)d[i]=d[i]>=128?255:0
  for(let i=0;i<d.length;i+=4){
    if(!d[i+3])continue
    const x=i/4%w,y=Math.floor(i/4/w)
    if(x>0&&x<w-1&&y>0&&y<h-1&&d[i-1]&&d[i+7]&&d[i-w*4+3]&&d[i+w*4+3])continue
    const light=Math.min(d[i],d[i+1],d[i+2])
    if(light<=100)continue
    const shade=100/light
    for(let k=0;k<3;k++)d[i+k]*=shade
  }
}

// Resample each complete pose once at the game's native 3x resolution.
// Preserve the original outline and use the same baseline at every zoom.
export function prepareFrames<Frame extends string>(sheets:Record<string,CanvasImageSource>,gallery:Record<Frame,ReturnType<typeof frame>>,
  options:{
    thresholds?:Record<string,number>
    preparedSheets?:readonly string[]
    clips?:Partial<Record<Frame,[number,number,number,number]>>
  }={}){
  const frames={} as Record<Frame,{image:HTMLCanvasElement,x:number,y:number}>
  for(const name of Object.keys(gallery) as Frame[]){
    const {sheet,left,top,right,bottom,unit,root,floor}=gallery[name]
    const w=right-left,h=bottom-top
    const c=surface(Math.round(3*w/unit),Math.round(3*h/unit))
    c.imageSmoothingEnabled=true
    c.imageSmoothingQuality='high'
    const threshold=options.thresholds?.[sheet]
    if(threshold){
      c.drawImage(unmatte(sheets[sheet],left,top,w,h,threshold),0,0,c.canvas.width,c.canvas.height)
    }else c.drawImage(sheets[sheet],left,top,w,h,0,0,c.canvas.width,c.canvas.height)
    // A neighbouring pose can cross a corner of the crop.
    const clip=options.clips?.[name]
    if(clip){
      const [x1,y1,x2,y2]=clip
      c.clearRect((x1-left)*3/unit,(y1-top)*3/unit,(x2-x1)*3/unit,(y2-y1)*3/unit)
    }
    // Keep video highlights intact. When resizing keyed footage, restore
    // binary alpha so the new silhouette has no translucent fringe.
    const prepared=options.preparedSheets?.includes(sheet)
    if(!prepared||unit!==3){
      const pixels=c.getImageData(0,0,c.canvas.width,c.canvas.height)
      if(prepared){
        for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=pixels.data[i]>=128?255:0
      }else cleanOutline(pixels)
      c.putImageData(pixels,0,0)
    }
    frames[name]={image:c.canvas,x:Math.round((left-root)*3/unit),y:Math.round((top-floor)*3/unit)}
  }
  return frames
}
