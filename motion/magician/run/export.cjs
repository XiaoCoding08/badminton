const assert=require('node:assert/strict')
const {exportAction}=require('../export.cjs')
const {distance,rad}=require('../skeleton.cjs')
const motion=require('./pose.cjs')
function validate(images){
 const {stride,advance}=motion
 assert.equal(stride,96)
 const frames=images.map(({s})=>s)
 assert.equal(frames.length,16)
 const anchors={}
 for(let i=0;i<32;i++){
  const s=frames[i%16],prev=frames[(i+15)%16]
  const side=i%16<8?'right':'left',phase=i%8
  assert.equal(s.support,phase>=1&&phase<=5?side:null)
  assert(s.grip[0]>s.hip[0]+5&&s.tip[0]>s.grip[0]&&s.tip[1]<s.grip[1])
  const lift=s.hip[1]-s.grip[1]
  assert(lift>2&&lift<5.5&&s.tip[1]>s.spine[1],'high racket carriage '+s.f)
  assert(s.hand[1]>s.grip[1]+1.5,'free hand above grip '+s.f)
  assert(distance(s.hand,s.tip)>8&&distance(s.hand,s.grip)>4,'free hand too close '+s.f)
  assert(distance(s.tip,prev.tip)<4,'racket jump '+s.f)
  for(const k of ['left','right']){
   const leg=s[k],a=leg.pitch*rad
   const toe=[leg.ankle[0]+6.45*Math.cos(a)-4*Math.sin(a)+i*advance,
     leg.ankle[1]+6.45*Math.sin(a)+4*Math.cos(a)]
   if(k===s.support){
    if(phase===1)anchors[k]=toe
    assert(distance(toe,anchors[k])<.001&&Math.abs(toe[1])<.001,'sliding toe '+s.f)
   }else assert(toe[1]<-.5,'dragging toe '+s.f)
   assert(distance(leg.knee,prev[k].knee)<8,'knee jump '+s.f)
   assert(distance(leg.ankle,prev[k].ankle)<8,'ankle jump '+s.f)
  }
  assert(s.yaw*(s.turn+.26)<=0,'shoulder and pelvis phase')
 }
}
exportAction({id:'run',...motion,validate})
