const preview=require('../../preview.cjs')('engineer','ground')
const {createCanvas}=require('@napi-rs/canvas')
const {execFileSync}=require('node:child_process')
const fs=require('node:fs')
module.exports=function exportPreviews(atlas,cells,frames){
 const tiles=cells.map((_,i)=>{
  const c=createCanvas(384,336).getContext('2d')
  c.fillStyle='#162c40';c.fillRect(0,0,384,336)
  c.fillStyle='#203c4f';c.fillRect(0,316,384,20)
  c.fillStyle='#47677a';c.fillRect(0,316,384,1)
  c.fillStyle='#091b297f';c.beginPath();c.ellipse(190,317,76,5,0,0,Math.PI*2);c.fill()
  c.drawImage(atlas.canvas,i%6*384,Math.floor(i/6)*384+40,384,336,0,0,384,336)
  return Buffer.from(c.getImageData(0,0,384,336).data.buffer)
 })
 function encode(fps,speed,args){
  // 150 ms of guard at each end. Sample presentation time, not cell index.
  const video=Array.from({length:Math.round(1.15*fps/speed)},(_,i)=>{
   const ms=i*1000*speed/fps-150+cells[0].ms
   return tiles[Math.max(0,cells.findLastIndex(c=>c.ms<=ms))]
  })
  execFileSync('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','384x336','-framerate',String(fps),'-i','-',...args],{input:Buffer.concat(video)})
 }
 encode(60,1,['-filter:v','loop=loop=2:size=69:start=0,setpts=N/(60*TB)','-an','-c:v','libx264','-crf','12','-pix_fmt','yuv420p','-movflags','+faststart',preview('机械师-平地正手.mp4')])
 encode(50,.5,['-filter_complex','split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=bayer:bayer_scale=3','-loop','0',preview('半速.gif')])
 const html=fs.readFileSync('preview.template.html','utf8')
  .replace('/*TIMING*/',JSON.stringify(cells))
  .replace('/*RIG*/',JSON.stringify(frames))
 fs.writeFileSync('逐帧对照.html',html)
}
