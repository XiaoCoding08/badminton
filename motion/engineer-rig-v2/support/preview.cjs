const {createCanvas,loadImage}=require('@napi-rs/canvas')
const {makeRig}=require('../rig.cjs'),kit=require('./kit.cjs')
const render=require('../light.cjs')(768,64)
const ground=require('../ground/motion.cjs'),jump=require('../motion.cjs')
const frames=[['待机',ground,0,0],['正手发力',ground,10,-105],['落地缓冲',jump,44,0]]
const options=[['原版装备',null],['轻型支架',kit(false)],['重装护胫',kit(true)]]
async function preview(){
 process.chdir(__dirname)
 const src=await loadImage('../../../characters/engineer/design/v1/pixel/机械师-战斗三视图-握肩带.png')
 const w=370,h=342,pad=130
 const canvas=createCanvas(pad+w*3,52+h*3),c=canvas.getContext('2d')
 c.fillStyle='#0c1b2c';c.fillRect(0,0,canvas.width,canvas.height)
 c.textAlign='center';c.font='bold 22px "Hiragino Sans GB"'
 for(const [row,[title,draw]] of options.entries()){
  const y=52+row*h
  c.fillStyle=row===0?'#a7bfd4':'#71ebdb'
  c.fillText(title,pad/2,y+h/2+7)
  for(const [col,[name,action,time,dx]] of frames.entries()){
   const x=pad+col*w,base=y+h-21
   c.fillStyle='#dbedfc';if(row===0)c.fillText(name,x+w/2,34)
   c.save();c.beginPath();c.rect(x,y,w-2,h-2);c.clip()
   c.fillStyle=col===1?'#1b354a':'#142c41';c.fillRect(x,y,w,h)
   c.fillStyle='#49687a';c.fillRect(x+16,base,w-32,2)
   const {lit}=render(makeRig(src,action.sample,draw),time)
   const scale=.34,size=896*scale*1440/768
   c.drawImage(lit.canvas,x+w/2-size/2+dx*scale,base-size/2-(1336-720)*scale,size,size)
   c.restore()
  }
 }
 require('fs').writeFileSync('机械师-腿部支撑方案.png',canvas.toBuffer('image/png'))
}
preview()
