const assert=require('node:assert/strict')
const {angle,distance}=require('../skeleton.cjs')
const {exportAction}=require('../export.cjs')
const {skeleton,ticks,height,phases}=require('./pose.cjs')
function validate(images,contact){
 const hit=images[contact-1].s
 for(const side of ['left','right']){
  let prev=0
  for(const {s} of images.slice(contact-1,31)){
   const leg=s[side]
   const flex=angle(leg.knee,leg.ankle)-angle(leg.hip,leg.knee)
   if(s.f===contact)assert(Math.abs(flex)<10)
   if(s.f<=25)assert(flex<15,'early knee tuck '+s.f)
   assert(flex>=prev && flex-prev<13,'knee transition '+s.f)
   prev=flex
  }
 }
 assert(distance(hit.tip,[17,-62])<.5)
 for(let i=20;i<25;i++)assert(images[i].s.tip[1]<images[i+1].s.tip[1])
 for(const i of [0,13,35])assert(images[i].s.left.ankle[0]>images[i].s.right.ankle[0])
 for(const i of [21,30,31])assert(images[i].s.left.ankle[0]<images[i].s.right.ankle[0])
 assert(images[30].s.left.ankle[1]>images[30].s.right.ankle[1])
}
exportAction({id:'smash',title:'正手跳杀',skeleton,ticks,height,phases,contact:22,freeze:3,end:78,validate})
