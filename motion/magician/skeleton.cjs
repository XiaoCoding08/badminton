// Court units relative to the moving floor anchor. Screen angles in degrees.
// The reference measures 832 px from plume to boot. At 14 px per court
// unit the hat, gloves and boots retain their scale through the entire shot.
const rad=Math.PI/180
const step=([x,y],a,r)=>[x+r*Math.cos(a*rad),y+r*Math.sin(a*rad)]
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
const angle=(p,q)=>Math.atan2(q[1]-p[1],q[0]-p[0])/rad
const legLength=26.25
function leg(hip,[x,lift,pitch]){
 const ankle=[x,-lift-4*Math.cos(pitch*rad)-6.45*Math.sin(pitch*rad)]
 const d=distance(hip,ankle)
 const bend=Math.acos(Math.min(1,d/legLength))/rad
 const knee=step(hip,angle(hip,ankle)-bend,legLength/2)
 return {hip,knee,ankle,pitch}
}
function solve(f,body,arms,boots,{hidden=false,fold=2.15,aiming=false,height=0}={}){
 const [x,h,lean,yaw,turn,gaze,wind,tail]=body
 const [l1,l2,r1,r2,shaft,depth]=arms
 const hip=[x,-h],spine=step(hip,lean-90,13.2),neck=step(hip,lean-90,16.4)
 const shoulder=side=>step(spine,lean,5.35*turn*side)
 const left=leg(step(hip,0,-yaw*2.5),boots.slice(3))
 const right=leg(step(hip,0,yaw*2.5),boots)
 const free=shoulder(-1),joint=step(free,l1,8.2),hand=step(joint,l2,7.3)
 const arm=shoulder(1),elbow=step(arm,r1,8.2*depth)
 const grip=step(elbow,r2,9.2*depth),tip=step(grip,shaft,15.7*depth)
 return {f,hip,spine,neck,lean,yaw,turn,gaze,wind,tail,left,right,free,joint,hand,arm,elbow,grip,tip,
  shaft,depth,hidden,fold,aiming,height}
}
module.exports={solve,rad,angle,step,distance}
