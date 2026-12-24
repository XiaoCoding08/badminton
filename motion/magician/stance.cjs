// Hip x/height, lean, pelvis and chest yaw, gaze, cape and tail pitch.
// Left arm, right arm, racket and projected reach in the same guard.
const guard=[0,29.88,2,-.54,-.48,1,0,0]
const ready=[76,36,104,-10,-47,1]
// Rotate the rear (right) boot about its planted toe. The far boot
// stays flat, with both contact points fixed relative to the court.
function plantedFeet(pitch){
 const a=pitch*Math.PI/180
 const x=-5+6.45*(1-Math.cos(a))+4*Math.sin(a)
 return [x,0,pitch,4.5,0,0]
}
module.exports={guard,ready,plantedFeet}
