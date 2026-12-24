const {solve}=require('../skeleton.cjs')
const {plantedFeet}=require('../stance.cjs')
// A single cycle in client/footwork.ts and characters/common/frames.ts.
// Displacement drives the pose. Timing here only samples a full-speed preview.
const stride=96,count=16,advance=stride/count,speed=202*.81
const tick=i=>Math.round(60*i*advance/speed)
const ticks=Array.from({length:count},(_,i)=>tick(i))
const phases=['右','左'].flatMap(side=>['脚前伸','脚着地','腿承重','髋前移','脚提跟','脚蹬地','脚离地','脚后摆'].map(label=>side+label))
const wrap=i=>(i%count+count)%count
const contact=p=>p>=1&&p<=5
// Ankle x, toe clearance and boot pitch. From contact through push-off,
// subtract exactly one distance step per pose, pivoting on the forefoot.
const airborne=[
 [13.4,4.2,-8],null,null,null,null,null,
 [-14.2,1,51],[-17,3.1,63],[-18,5.7,71],[-16.9,7.8,77],
 [-13.4,9,76],[-8.3,9,67],[-2.5,7.6,49],[3.6,6.8,27],
 [9.2,6.3,8],[12.7,5.9,-4]
]
function foot(p){
 if(!contact(p))return airborne[p]
 const pitch=[0,0,2,16,38][p-1]
 const [x]=plantedFeet(pitch)
 return [x+15.5-advance*(p-1),0,pitch]
}
const height=[29.75,28.28,27.05,26.65,27.28,28.5,29.55,30.08]
const lean=[14,15,16,17,17,16,15,14]
const cape=[36,40,44,45,41,36,32,32]
const tail=[24,30,35,39,39,34,28,24]
function skeleton(f){
 const i=wrap(f-1),k=i%8,a=i*Math.PI/8
 const lead=Math.cos(a-.24),swing=Math.cos(a-.49)
 // As the right leg reaches, the left shoulder leads. Keep the racket
 // arm compact in front of the waist while the free arm balances it.
 const body=[0,height[k],lean[k],.63*lead,-.26-.29*lead,
   [0,1,2,2,2,1,0,-1][k],cape[k],tail[k]]
 // The free elbow opens slightly as the glove passes under the handle.
 const arms=[116-40*lead,67-40*swing-3*Math.cos(2*a-1),
   97+17*lead,10+11*swing,-22+4*Math.cos(a-.68),.99]
 const s=solve(f,body,arms,[...foot(i),...foot(wrap(i+8))])
 s.running=true
 s.support=contact(i)?'right':contact(wrap(i+8))?'left':null
 return s
}
module.exports={skeleton,ticks,phases,stride,speed,advance,end:tick(count),title:'持拍跑步'}
