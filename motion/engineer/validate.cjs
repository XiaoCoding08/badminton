// Mechanical checks for the 60 Hz jump, before reducing it to game poses.
// Positions use design pixels. Only the sprite checks use raster coordinates.
const assert=require('node:assert/strict')
const {project,floor,toe}=require('./foot.cjs')
const {sample}=require('./motion.cjs')
const stance=require('./ready.cjs')
const distance=([x,y],[a,b])=>Math.hypot(x-a,y-b)
const scale=384/1440
const ground=Math.floor(floor*scale)
function kneeBend(foot,[hx,hy]){
 const [x,y]=foot.knee
 return foot.lean+Math.atan2(x-hx,y-hy)*180/Math.PI
}

function checkShoulders(rig,[,,lean,yaw],check){
 if(yaw<=.2)return
 const tilt=lean*Math.PI/180
 const dx=rig.rightArm[0][0]-rig.leftArm[0][0]
 const dy=rig.rightArm[0][1]-rig.leftArm[0][1]
 check(Math.abs(dy*Math.cos(tilt)-dx*Math.sin(tilt))<.01,'肩轴偏离背包横梁')
 check(Math.abs(Math.hypot(dx,dy)-216*.57*yaw)<.01,'肩轴间距异常')
}

function checkFrame({tick:t,rig:r,handInFront},prev,pixels){
 const check=(ok,msg)=>assert.ok(ok,'T'+t+' '+msg)
 checkShoulders(r,sample(t).body,check)
 const alpha=(x,y)=>pixels[(Math.floor(y)*384+Math.floor(x))*4+3]
 const visible=([x,y])=>alpha(x*scale,y*scale)>60
 for(let j=(ground+1)*384*4+3;j<pixels.length;j+=4)
  if(pixels[j]>60)check(false,'图像穿地')
 // T52 is an intentional cut. Its rendered pixels must match T0 in export.
 const last=t===52?null:prev?.rig
 const strike=t>=26&&t<=32
 function joint(name,p,q,maxStep){
  check(visible(p),name+' 关节处透明或超出画面')
  if(last)check(q&&distance(p,q)<=maxStep,name+' 位移突变')
 }
 joint('颈部',r.neck,last?.neck,75)
 // In profile one outlet is occluded. In the turn the two must stay in
 // depth order and foreshorten with the shoulder rail.
 check(r.engines.length===(t>=29&&t<52?2:1),'喷口遮挡时序错误')
 check(r.jetPitch>=0&&r.jetPitch<=30,'喷焰偏离下方')
 if(last)check(Math.abs(r.jetPitch-last.jetPitch)<8,'喷口偏转突变')
 const shoulder=r.rightArm[0].map((v,k)=>(v+r.leftArm[0][k])/2)
 for(const tip of r.engines){
  for(let j=0;j<=8;j++)
   check(visible(tip.map((v,k)=>v+(shoulder[k]-v)*j/8)),'喷口与背包脱开')
 }
 if(r.engines.length===2){
  const [far,near]=r.engines
  check(far[0]<near[0]&&far[1]<near[1],'喷口前后颠倒')
  check(Math.abs(distance(far,near)-distance(r.rightArm[0],r.leftArm[0])*64/216)<5,'喷口间距偏离肩轴投影')
 }
 for(const side of ['rightArm','leftArm']){
  const arm=r[side]
  check(arm.length===4,side+' 肩肘腕掌轨迹不完整')
  const limits=strike?[100,270,420,480]:[70,110,160,180]
  arm.forEach((p,i)=>joint(side+'['+i+']',p,last?.[side][i],limits[i]))
 }
 // Overlap changes the draw order, never the existence of the distal link.
 const [,elbow,wrist,palm]=r.rightArm
 check(distance(elbow,wrist)>=60,'右前臂投影消失')
 check((r.rightDepth>0)===(t>=32&&t<39),'右臂遮挡时序错误')
 if(t>=39&&t<52){
  check(handInFront,'落地回摆时未画出右腕或手掌')
  check(distance(palm,r.nearKnee)>70,'回摆时手掌与膝盖重叠')
  check(distance(palm,last.rightArm[3])<65,'回摆时手掌跳变')
  if(t===39)check(palm[0]>r.nearKnee[0]+45,'触地时右手还未回到身前')
  if(t===51)check(Math.abs(palm[0]-r.hip[0])<50,'右手未落回身侧')
 }
 for(const [i,name] of ['右','左'].entries()){
  const {base,pitch,lean,knee,ankle,thigh}=r.feet[i],prior=last?.feet[i]
  const hip=i?'farHip':'hip'
  joint(name+'髋',r[hip],last?.[hip],70)
  joint(name+'膝',knee,prior?.knee,strike?80:60)
  joint(name+'踝',ankle,prior?.ankle,strike?90:60)
  check(Math.abs(distance(ankle,knee)-170)<.02&&thigh>=105&&thigh<176,name+'腿长度异常')
  // Use the measured shin angle, independently of the solver's stored angle.
  const angle=Math.atan2(knee[0]-ankle[0],ankle[1]-knee[1])*180/Math.PI
  check(Math.abs(lean-angle)<.01&&angle-pitch>=-25&&angle-pitch<=27.01,name+'脚踝折角异常')
  if(prior){
   // The shin and boot swing together on extension. Check the relative
   // ankle rotation separately from the shin's motion in world space.
   const extending=i===0&&(t===28||t===29)
   const ankleDelta=(angle-pitch)-(prior.lean-prior.pitch)
   check(Math.abs(pitch-prior.pitch)<=12&&Math.abs(ankleDelta)<=15,name+'脚踝转动突变')
   check(Math.abs(angle-prior.lean)<=(extending?26:15),name+'小腿转动突变')
   const bend=kneeBend(r.feet[i],r[hip])
   if(t===29)check(bend>=0&&bend<=8,name+'膝击球时没有伸展或反折')
   if(t>=30&&t<=44){
    const change=bend-kneeBend(prior,last[hip])
    check(change>=0&&change<=20,name+'膝下落缓冲不连续')
   }
  }
  const [dx,dy]=project(toe,pitch),x=base[0]+dx,y=base[1]+dy
  const contact=t<=11||t===52||t>=(i?39:41)
  if(t===0||t===52){
   check(Math.abs(x-stance.support[i])<.01&&pitch===0,name+'脚未回到预备站位')
   check(kneeBend(r.feet[i],r[hip])<30,name+'膝预备姿势过低')
  }
  if(contact){
   check(Math.abs(y-floor)<.01,name+'脚没有踩地')
   if(prior&&t!==(i?39:41)){
    const oldX=prior.base[0]+project(toe,prior.pitch)[0]
    check(Math.abs(x-oldX)<.01,name+'脚支撑时滑动')
   }
   // The rounded toe can be a pixel above the theoretical pivot.
   const tip=Math.floor(x*scale)
   let touches=false
   for(let u=tip-6;u<=tip+1;u++)
    if(alpha(u,ground)>60||alpha(u,ground-1)>60)touches=true
   check(touches,name+'鞋底悬空')
  }else check(y<floor,name+'脚过早触地')
 }
}
module.exports={checkFrame,checkShoulders,ground}
