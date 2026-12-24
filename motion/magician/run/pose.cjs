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
 [12.8,3.4,-7],null,null,null,null,null,
 [-14.6,1.3,50],[-16.9,4.5,64],[-17.5,7.5,73],[-15.8,10,78],
 [-12.8,10.7,74],[-8.6,10.5,63],[-3.1,9.4,46],[3.3,8,24],
 [8.9,6.4,5],[12.4,5.2,-5]
]
function foot(p){
 if(!contact(p))return airborne[p]
 const pitch=[0,0,2,16,38][p-1]
 const [x]=plantedFeet(pitch)
 return [x+14.8-advance*(p-1),0,pitch]
}
const height=[29.25,27.9,26.75,26.5,27.15,28.35,29.35,29.8]
const shift=[0,-.22,-.45,-.32,.12,.38,.28,.1]
const lean=[12,14,16,18,18,16,14,12]
const cape=[34,39,45,48,46,40,34,31]
const tail=[21,25,32,40,44,41,33,25]
function skeleton(f){
 const i=wrap(f-1),k=i%8,a=i*Math.PI/8
 // The hips lead the counterturn. The elbows reverse before the gloves,
 // then the racket head settles last, keeping the gaze level.
 const body=[shift[k],height[k],lean[k],.69*Math.cos(a-.08),-.26-.34*Math.cos(a-.34),
   [0,1,2,2,1,0,-1,-1][k],cape[k],tail[k]]
 const arms=[119-39*Math.cos(a-.12),60-37*Math.cos(a-.68)+17*Math.sin(a-.25)**2,
   95+19*Math.cos(a-.20),7+11*Math.cos(a-.95)+3*Math.cos(2*a-1.65),
   -20+6.6*Math.cos(a-1.32)+2.5*Math.cos(2*a-1.45),.99]
 const s=solve(f,body,arms,[...foot(i),...foot(wrap(i+8))])
 s.running=true
 s.support=contact(i)?'right':contact(wrap(i+8))?'left':null
 return s
}
module.exports={skeleton,ticks,phases,stride,speed,advance,end:tick(count),title:'持拍跑步'}
