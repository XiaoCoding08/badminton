const assert=require('node:assert/strict')
const {toe,project,floor}=require('../foot.cjs')
const {advance,wrap,sample,contact,count}=require('./motion.cjs')
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])

function checkLoop(frames,tiles){
 assert.equal(frames.length,count)
 assert.deepEqual(sample(count),sample(0))
 assert.deepEqual(sample(-1),sample(count-1))
 let clearance=384
 frames.forEach((r,i)=>{
  const prev=frames[wrap(i-1)],pixels=tiles[i]
  const check=(ok,reason)=>assert.ok(ok,'F'+(i+1)+' '+reason)
  check(!tiles.slice(0,i).some(t=>t.equals(pixels)),'重复帧')
  check(r.power===0,'跑步时点火')
  const scale=384/1440,base=Math.floor(floor*scale)
  const opaque=(x,y)=>pixels[(y*384+x)*4+3]>60
  const visible=([x,y])=>opaque(Math.floor(x*scale),Math.floor(y*scale))
  let lowest=-1
  for(let n=3;n<pixels.length;n+=4)if(pixels[n]>60){
   const x=(n>>2)%384,y=Math.floor(n/(384*4))
   lowest=y
   clearance=Math.min(clearance,x,383-x,y,383-y)
  }
  check(lowest>=0&&lowest<=base&&clearance>6,'空帧、裁切或穿地')
  check((lowest>=base-1)===contact(i%8),'鞋底与接地阶段不符')
  check(visible(r.neck)&&dist(r.neck,prev.neck)<42,'头部跳变')
  for(const side of ['rightArm','leftArm']){
   const arm=r[side]
   check(arm.length===4&&arm.every(visible),side+' 关节脱节')
   arm.forEach((p,j)=>check(dist(p,prev[side][j])<[45,100,110,115][j],side+' 摆动突变'))
  }
  for(const [j,f] of r.feet.entries()){
   const p=wrap(i+8*j),old=prev.feet[j],hip=j?r.farHip:r.hip
   const {ankle,knee,thigh,lean,pitch,base:[bx,by]}=f
   const flex=lean-pitch
   const bend=lean+Math.atan2(knee[0]-hip[0],knee[1]-hip[1])*180/Math.PI
   check(visible(hip)&&visible(knee)&&visible(ankle),'腿部关节脱节')
   check(Math.abs(dist(knee,ankle)-170)<.02&&thigh>=165&&thigh<=175.1,'腿长异常')
   check(bend>=12&&bend<=135&&flex>=-25&&flex<=27.01,'膝踝折角')
   check(dist(old.knee,knee)<100&&dist(old.ankle,ankle)<115&&Math.abs(old.pitch-pitch)<=24,'换步跳变')
   const [dx,dy]=project(toe,pitch)
   if(contact(p)){
    check(Math.abs(by+dy-floor)<.01,'脚尖悬空')
    const tip=Math.floor((bx+dx)*scale)
    check(Array.from({length:9},(_,k)=>tip+k-6).some(x=>opaque(x,base)||opaque(x,base-1)),'靴底未接地')
    if(contact(p-1)){
     const last=old.base[0]+project(toe,old.pitch)[0]
     check(Math.abs(bx+dx+advance-last)<.01,'支撑脚滑动')
    }
   }else check(by+dy<floor,'过早接地')
  }
  // The two sides exchange leads without changing the anchor or size.
  assert.deepEqual(r.feet[0],frames[wrap(i+8)].feet[1])
  if(i===0||i===8){
   const lead=r.feet[0].ankle[0]-r.feet[1].ankle[0]
   check(lead*(r.rightArm[3][0]-r.leftArm[3][0])<0,'同手同脚')
  }
 })
 return clearance
}
module.exports={checkLoop}
