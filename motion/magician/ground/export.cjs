const assert=require('node:assert/strict')
const {exportAction}=require('../export.cjs')
const {distance,rad}=require('../skeleton.cjs')
const motion=require('./pose.cjs')
function validate(images,contact){
 const frames=images.map(({s})=>s)
 const hit=frames[contact-1]
 assert(distance(hit.tip,[15.58,-64.2])<.5)
 for(const {left,right,f} of frames){
  assert(distance(left.ankle,[4.5,-4])<.001,'front foot '+f)
  const p=right.pitch*rad
  assert(Math.abs(right.ankle[0]+6.45*Math.cos(p)-4*Math.sin(p)-1.45)<.001,'toe drift '+f)
 }
 assert(hit.right.pitch>10&&hit.yaw>hit.turn)
 for(let i=contact-1;i<11;i++)assert(frames[i].tip[0]>frames[i-1].tip[0])
 for(let i=contact;i<14;i++)assert(frames[i].tip[1]>frames[i-1].tip[1])
 assert(frames[16].hidden&&frames[16].turn>.9)
 assert(motion.ticks[17]-motion.ticks[16]>=10)
}
exportAction({id:'ground',...motion,validate})
