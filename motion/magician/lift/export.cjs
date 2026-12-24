const assert=require('node:assert/strict')
const {exportAction}=require('../export.cjs')
const {distance,angle,rad}=require('../skeleton.cjs')
const motion=require('./pose.cjs')
function validate(images,contact){
 const frames=images.map(({s})=>s),hit=frames[contact-1]
 // This short lift reaches a closer shuttle than a lunge.
 assert(distance(hit.tip,[20,-17])<.6)
 for(const {f,left,right,hip,neck,lean,turn} of frames){
  assert(distance(left.ankle,[4.5,-4])<.001&&left.pitch===0,'left foot drift '+f)
  const a=right.pitch*rad
  const toe=[right.ankle[0]+6.45*Math.cos(a)-4*Math.sin(a),right.ankle[1]+6.45*Math.sin(a)+4*Math.cos(a)]
  assert(distance(toe,[1.45,0])<.001,'right toe drift '+f)
  assert(right.pitch>=0&&right.pitch<=13,'excess heel lift '+f)
  assert(distance(hip,frames[0].hip)<1&&distance(neck,frames[0].neck)<1.6,'excess body travel '+f)
  assert(lean<=6&&turn<.26,'over-rotation '+f)
 }
 assert(frames[3].right.pitch===0&&hit.right.pitch>0&&frames[9].right.pitch>hit.right.pitch)
 assert(frames.at(-1).right.pitch===0&&hit.yaw>hit.turn&&frames[10].turn>.1)
 // Load behind the hip. The hand starts forward while the head still trails.
 const load=frames[3],drive=frames[4]
 // Measure projected shaft lag relative to the forearm, not wrist flexion.
 const lag=s=>s.shaft-angle(s.elbow,s.grip)
 assert(lag(load)>25&&lag(drive)>lag(load))
 assert(frames[5].tip[0]<frames[5].grip[0]&&hit.tip[0]>hit.grip[0])
 assert(lag(hit)>15&&lag(hit)<lag(frames[5])&&lag(frames[7])<lag(hit))
 assert(drive.roll>hit.roll&&hit.roll>frames[8].roll&&hit.face<frames[8].face)
 assert(load.arm[0]<frames[0].arm[0]&&load.grip[0]<load.hip[0]-12)
 assert(load.elbow[0]<load.hip[0]-7&&drive.grip[0]<drive.hip[0]-7)
 assert(load.tip[0]<load.grip[0]&&drive.grip[0]>load.grip[0])
 assert(drive.tip[0]<drive.grip[0]&&drive.grip[0]<drive.hip[0])
 const speed=i=>distance(frames[i].tip,frames[i-1].tip)/(motion.ticks[i]-motion.ticks[i-1])
 assert(speed(4)<speed(5)&&speed(5)<speed(6),'accelerate out of the backswing')
 assert(frames[5].tip[1]>hit.tip[1]+4)
 for(let i=3;i<=8;i++){
  const {arm,elbow,grip,tip}=frames[i]
  assert(Math.abs(angle(arm,elbow)-angle(elbow,grip))<10,'premature elbow fold')
  if(i>3)assert(tip[0]>frames[i-1].tip[0])
  if(i>=contact-1)assert(tip[1]<frames[i-1].tip[1])
 }
 assert(frames[11].grip[0]<hit.grip[0]&&frames[11].grip[1]<hit.grip[1])
 assert(motion.ticks[12]-motion.ticks[11]>=8)
}
exportAction({id:'lift',...motion,validate})
