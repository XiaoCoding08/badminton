const assert=require('node:assert/strict')
const {project,floor,toe}=require('../foot.cjs')
const {support:toes}=require('../ready.cjs')
const {sample,first,last}=require('./motion.cjs')
const {checkShoulders}=require('../validate.cjs')

function checkPose(frame,rig,prev,pixels){
 const check=(ok,what)=>assert.ok(ok,'F'+frame+' '+what)
 const alpha=(x,y)=>pixels[4*(y*384+x)+3]
 const scale=384/1440
 let edge=384
 for(let k=3;k<pixels.length;k+=4)if(pixels[k]>60){
  const x=(k>>2)%384,y=Math.floor((k>>2)/384)
  edge=Math.min(edge,x,383-x,y,383-y)
  check(y<=Math.floor(floor*scale),'穿地')
 }
 check(edge>6&&edge<384,'空帧或裁切')
 check(rig.power===0,'地面不点火')
 checkShoulders(rig,sample(frame).body,check)
 check(rig.rightArm.length===4,'收臂时序')
 const visible=([x,y])=>alpha(Math.floor(x*scale),Math.floor(y*scale))>60
 for(const p of [rig.hip,rig.farHip,rig.neck,...rig.leftArm,...rig.rightArm])check(visible(p),'关节脱节')
 for(const [i,foot] of rig.feet.entries()){
  const {base,pitch,lean,knee,ankle,thigh}=foot
  const [u,v]=project(toe,pitch)
  const support=toes[i]
  check(Math.abs(base[0]+u-support)<.01&&Math.abs(base[1]+v-floor)<.01,'支撑脚移动')
  check(visible(knee)&&visible(ankle),'膝踝脱节')
  check(Math.abs(Math.hypot(knee[0]-ankle[0],knee[1]-ankle[1])-170)<.02&&thigh>=105&&thigh<176,'腿长')
  check(lean-pitch<=27.01&&lean-pitch>=-25,'脚踝角度')
  if(prev){
   const last=prev.feet[i]
   check(Math.abs(pitch-last.pitch)<=10&&Math.abs(lean-last.lean)<=12,'脚踝跳变')
   check(Math.hypot(knee[0]-last.knee[0],knee[1]-last.knee[1])<55,'膝盖跳变')
  }
  const tip=Math.floor(support*scale)
  let sole=0
  for(let x=tip-6;x<=tip+1;x++)sole=Math.max(sole,alpha(x,355),alpha(x,356))
  check(sole>60,'脚底悬空')
 }
 return edge
}
// Undo pelvis translation and lean so a real turn is not mistaken for
// mount drift. Check both viewing directions, including the profile pass.
function checkMount(poses){
 let origin,prev
 for(const [i,rig] of poses.entries()){
  const t=first+i,[x,y,lean,yaw]=sample(t).body
  const local=([u,v])=>project([u-x,v-y],-lean)
  const [rx,ry]=local(rig.rightArm[0]),[lx,ly]=local(rig.leftArm[0])
  const center=[(rx+lx)/2,(ry+ly)/2]
  origin??=center
  assert.ok(Math.hypot(center[0]-origin[0],center[1]-origin[1])<.01,'肩轴中心滑动 '+t)
  const span=rx-lx
  assert.ok(Math.sign(span)===Math.sign(yaw)&&Math.abs(span)<=216*.57+.01,'肩轴朝向或宽度 '+t)
  if(prev){
   assert.ok(Math.abs(span-prev.span)<50,'肩距突变 '+t)
   assert.ok((span-prev.span)*(yaw-prev.yaw)>=0,'肩轴反向滑动 '+t)
  }
  prev={span,yaw}
 }
}
function checkArc(poses){
 checkMount(poses)
 const at=t=>poses[t-first],p=t=>at(t).rightArm[3]
 const speed=t=>Math.hypot(p(t)[0]-p(t-1)[0],p(t)[1]-p(t-1)[1])
 assert.deepEqual(at(first),at(last))
 for(let t=-10;t<=2;t++){
  const [a,b]=sample(t).right
  assert.equal(a,b,'提前弯肘')
 }
 assert.ok(at(-3).hip[1]>at(first).hip[1]+80&&at(2).hip[1]<at(-3).hip[1]-45,'屈膝和蹬伸')
 for(let t=-6;t<=4;t++){
  assert.ok(at(t).hip[0]>at(t-1).hip[0]&&sample(t).body[3]>sample(t-1).body[3],'重心和肩线')
 }
 for(let t=-5;t<=0;t++)assert.ok(speed(t)>speed(t-1),'挑起前加速 '+t)
 for(let t=2;t<=4;t++)assert.ok(speed(t)<speed(t-1),'减速 '+t)
 assert.ok(p(-1)[1]>p(0)[1]&&p(0)[1]>p(1)[1],'向上过球')
 assert.ok(Math.hypot(p(0)[0]-1020,p(0)[1]-1066)<1,'触点偏移')
 for(let t=4;t<=11;t++)assert.ok(p(t)[0]<p(t-1)[0],'收向远肩 '+t)
 for(let t=12;t<=last;t++)assert.ok(speed(t)<speed(0)*.35,'回稳跳变 '+t)
}
module.exports={checkPose,checkArc}
