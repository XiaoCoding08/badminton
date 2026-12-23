const preview=require('../../preview.cjs')('engineer','run')
const fs=require('node:fs')
const {createCanvas}=require('@napi-rs/canvas')
const {execFileSync}=require('node:child_process')

module.exports=function exportRun(atlas,frames,timing){
 const {cells,fps,step}=timing
 const c=createCanvas(384,336).getContext('2d')
 const tiles=cells.map(({distance,support},i)=>{
  c.fillStyle='#162c40';c.fillRect(0,0,384,336)
  c.fillStyle='#203c4f';c.fillRect(0,316,384,20)
  c.fillStyle='#47677a';c.fillRect(0,316,384,1)
  // The camera tracks the belt. The marks travel exactly as far as the
  // support foot and repeat an integral number of times per stride.
  c.fillStyle='#6093a5'
  for(let x=-(distance*4)%96;x<384;x+=96)c.fillRect(x,325,28,2)
  c.fillStyle=support?'#06152188':'#06152155'
  c.beginPath();c.ellipse(187,318,support?75:64,5,0,0,Math.PI*2);c.fill()
  c.drawImage(atlas.canvas,i%4*384,Math.floor(i/4)*384+40,384,336,0,0,384,336)
  return Buffer.from(c.getImageData(0,0,384,336).data.buffer)
 })
 function encode(rate,...args){
  execFileSync('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','384x336','-framerate',String(rate),'-i','-',...args],{input:Buffer.concat(tiles)})
 }
 encode(fps,'-vf','loop=loop=7:size='+cells.length+':start=0,setpts=N/('+fps+'*TB)','-an','-c:v','libx264','-crf','13','-pix_fmt','yuv420p','-movflags','+faststart',preview('机械师-跑步.mp4'))
 encode(fps/2,'-filter_complex','split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=bayer:bayer_scale=3','-loop','0',preview('半速.gif'))
 const sheets=['透明图集.png','../../../characters/engineer/assets/sprites/engineer-run.png']
 const html=fs.readFileSync('preview.template.html','utf8')
  .replace('/*DATA*/',JSON.stringify({frames,cells,fps,step}))
  .replace('/*IMAGES*/',JSON.stringify(sheets.map(path=>'data:image/png;base64,'+fs.readFileSync(path).toString('base64'))))
 fs.writeFileSync('逐帧对照.html',html)
}
