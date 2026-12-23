const preview=require('../../preview.cjs')('engineer','lift')
const fs=require('node:fs')
const {createCanvas}=require('@napi-rs/canvas')
const {execFileSync}=require('node:child_process')

module.exports=function exportLift(smooth,frames,{cells,fps}){
 const c=createCanvas(384,336).getContext('2d')
 const tiles=frames.map((_,i)=>{
  c.fillStyle='#162c40';c.fillRect(0,0,384,336)
  c.fillStyle='#203c4f';c.fillRect(0,316,384,20)
  c.fillStyle='#47677a';c.fillRect(0,316,384,1)
  c.fillStyle='#091b297f';c.beginPath();c.ellipse(186,317,64,5,0,0,Math.PI*2);c.fill()
  c.drawImage(smooth.canvas,i%9*384,Math.floor(i/9)*384+40,384,336,0,0,384,336)
  return Buffer.from(c.getImageData(0,0,384,336).data.buffer)
 })
 const hold=6,end=cells.at(-1).durationTicks-1+hold
 const video=[...Array(hold).fill(tiles[0]),...tiles,...Array(end).fill(tiles.at(-1))]
 function encode(rate,...args){
  execFileSync('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','384x336','-framerate',String(rate),'-i','-',...args],{input:Buffer.concat(video)})
 }
 encode(fps,'-vf','loop=loop=3:size='+video.length+':start=0,setpts=N/('+fps+'*TB)','-an','-c:v','libx264','-crf','13','-pix_fmt','yuv420p','-movflags','+faststart',preview('机械师-挑球.mp4'))
 encode(fps/2,'-filter_complex','split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=bayer:bayer_scale=3','-loop','0',preview('半速.gif'))
 const sheets=[smooth.canvas.toBuffer('image/png'),fs.readFileSync('../../../characters/engineer/assets/sprites/engineer-lift.png')]
 const html=fs.readFileSync('preview.template.html','utf8')
  .replace('/*DATA*/',JSON.stringify({frames,cells,fps,hold}))
  .replace('/*IMAGES*/',JSON.stringify(sheets.map(b=>'data:image/png;base64,'+b.toString('base64'))))
 fs.writeFileSync('逐帧对照.html',html)
}
