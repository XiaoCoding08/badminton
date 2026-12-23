// Shared distance phase with client/footwork.ts and characters/common/frames.ts.
// A right step starts at frame 1, a left step at 9. Angles in degrees.
const {render}=require('../smash/model.cjs')
const distance=6, stride=16*distance, previewSpeed=202*.81
const run={
 name:'持拍跑步',distance,stride,previewSpeed,
 labels:['右脚前伸','右脚着地','右腿承重','重心前移','右脚提跟','右脚蹬地','左膝前摆','腾空',
         '左脚前伸','左脚着地','左腿承重','重心前移','左脚提跟','左脚蹬地','右膝前摆','腾空'],
 ms:Array.from({length:17},(_,i)=>i*distance*1000/previewSpeed)
}
// Knee x,y, ankle x,y and pitch. The last two grounded poses roll
// around the toe. At 41 degrees the rounded toe contacts 3px farther out.
function toe(kx,ky,ax,angle){
 const a=angle*Math.PI/180
 return [kx,ky,ax+19*(1-Math.cos(a))+7*Math.sin(a),281-19*Math.sin(a)-7*Math.cos(a),angle]
}
const steps=[
 [198,243,210,268,-8],
 [196,249,199,274,0],
 [191,254,181,274,0],
 [182,255,163,274,0],
 toe(169,255,145,19),
 toe(154,251,124,41),
 [145,248,121,257,48],
 [140,246,114,250,49],
 [140,249,114,246,50],
 [146,253,121,243,51],
 [157,257,131,246,49],
 [172,257,146,254,41],
 [186,250,165,261,27],
 [193,241,186,265,10],
 [197,236,202,262,-2],
 [199,237,209,262,-9]
]
// Keep the mass low and drive forward. The shoulder turn cushions the
// racket while the opposite arm pumps from the shoulder.
const height=[50,47,44,43,45,48,51,52]
const lean=[21,21,22,23,23,22,21,21]
const gaze=[1,1,2,2,2,1,1,1]
function runPose(f){
 const i=(f-1)%16,j=i%8
 const angle=i*Math.PI/8
 const advance=Math.cos(angle-.21), swing=Math.cos(angle-.32)
 const h=height[j]
 const pose={x:0,h,lean:lean[j],pitch:gaze[j],hip:-25*advance,torso:15+16*advance,
   lift:-1.5*swing,aim:0,closedHand:true,depth:-.13-.08*swing,roll:27+4*swing,
   folded:false,follow:0,gripInFront:true,legs:[steps[(i+8)%16],steps[i]],
   arm(near,root){
     const [x,y]=root
     if(near){
       // Carry the grip ahead of the ribs. Drive from the shoulder and
       // keep the handle angled across the palm throughout the stride.
       const rad=Math.PI/180
       const upper=(85+11*swing)*rad
       const forearm=-13+8*Math.cos(angle-.51)
       const elbow=[x+36*Math.cos(upper),y+36*Math.sin(upper)]
       const hand=[elbow[0]+40*Math.cos(forearm*rad),elbow[1]+40*Math.sin(forearm*rad)]
       return [elbow,hand,forearm-28]
     }
     const elbow=[x-12+36*swing,y+33-18*swing*swing+4*swing]
     const back=Math.max(0,-swing)
     const hand=[elbow[0]+15+7*swing-19*back,elbow[1]-2-29*swing-4*Math.sin(angle-.32)**2]
     return [elbow,hand,15-64*swing+21*back]
   }}
 return pose
}
function runFrame(f){return render(1,runPose(f))}
module.exports={run,runFrame}
