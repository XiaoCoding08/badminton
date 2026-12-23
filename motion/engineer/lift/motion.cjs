// 60 Hz ticks relative to the upward contact. The near arm is the right.
const stance=require('../ready.cjs')
const {planted}=require('../foot.cjs')
const {pose}=require('../curve.cjs')
const first=-21,last=32,ready=[...stance.body,stance.gap,0]
const root=[
 // tick   pelvis   lean yaw  gaze hair gap heel
 [first,...ready],
 [-15,660,924,11,-.46,8,13,-49,0],
 [-10,641,965,16,-.73,14,19,-56,2],
 [ -7,645,988,21,-.76,16,20,-49,7],
 [ -5,656,988,24,-.65,17,18,-34,9],
 [ -3,677,995,27,-.41,16,13,-17,13],
 [ -1,704,990,27,-.10,12,12,-2,17],
 [  0,721,971,24,.07,7,17,8,21],
 [  1,739,950,20,.35,1,25,17,24],
 [  2,753,932,16,.62,-5,33,22,27],
 [  4,768,916,13,.91,-11,37,24,30],
 [  7,766,906,8,1,-14,32,22,29],
 [ 11,758,910,10,.98,-12,19,20,27],
 [ 15,754,912,11,.96,-10,15,18,25],
 [ 19,743,915,12,.82,-8,12,14,20],
 [ 23,718,918,11,.43,-4,9,0,12],
 [ 27,690,905,8,-.05,0,8,-26,3],
 [last,...ready]
]
const strike=[
 // Boom, ram and palm angles; projected lengths; finger spread and roll.
 [first,...stance.right],
 [-15,141,117,108,159,143,.35,.67],
 [-10,142,142,138,174,163,.66,.38],
 [ -7,134,134,126,181,170,.78,.22],
 [ -5,121,121,102,187,176,.83,.18],
 [ -3,102,102,75,199,190,.89,.17],
 [ -1,72,72,32,208,201,.96,.21],
 [  0,49.54,49.54,12,182,172,1,.27],
 [  1,18,18,-8,169,156,1,.30],
 [  2,-8,-8,-26,153,139,.96,.32],
 [  4,-19,-40,-54,150,129,.84,.38],
 [  7,4,-76,-85,149,120,.64,.44],
 [ 11,27,-121,-138,127,92,.44,.46],
 [ 15,33,-128,-135,119,84,.37,.49],
 [ 19,53,-92,-92,112,79,.32,.55],
 [ 23,77,-23,-14,114,95,.26,.61],
 [ 27,114,31,41,131,108,.18,.74],
 [last,...stance.right]
]
const balance=[
 [first,...stance.left],
 [-15,45,13,14,140,134,.26,.73],
 [-10,34,2,6,150,151,.43,.81],
 [ -6,40,13,15,141,146,.46,.82],
 [ -3,70,45,48,123,121,.37,.68],
 [  0,104,71,70,120,107,.28,.62],
 [  3,114,91,91,125,109,.29,.65],
 [  7,119,101,99,130,114,.34,.68],
 [ 13,116,96,95,128,113,.32,.66],
 [ 19,112,88,85,126,110,.28,.68],
 [ 23,101,68,68,123,111,.23,.69],
 [ 27,75,37,40,128,118,.18,.70],
 [last,...stance.left]
]
// The two sockets belong to the pack. Keep the centre of the rail fixed
// in torso space. Signed half-width goes through zero in profile. The
// slight vertical offset in front view comes from the ready artwork.
const halfWidth=108*.57
// Extend the tangent into the back view for a smooth pass through profile.
const frontRail=[[-1,-54,3.5],[-.22,-32.26,3.5],[0,0,0],[1,halfWidth,0]]
function shoulderMount(yaw,tilt){
 const [dx,dy]=yaw<0?pose(frontRail,yaw):[halfWidth*yaw,0]
 return {x:-58.9,y:-177.5,dx,dy,
  nearAngle:(stance.right[0]-122)*.36+tilt-stance.body[2],farAngle:-15.12+tilt-stance.body[2]}
}
function sample(t){
 const [x,y,tilt,yaw,gaze,lag,gap,heel]=pose(root,t)
 const right=pose(strike,t)
 if(t>=-11&&t<=14)right.push(true)
 const [rear,front]=stance.support
 return {body:[x,y,tilt,yaw,gaze,lag,0],legs:[...planted(rear,heel),...planted(front,0),gap],
  mount:shoulderMount(yaw,tilt),right,left:pose(balance,t),rightDepth:pose([[7,0],[11,1],[16,1],[23,0]],t)[0]}
}
module.exports={sample,first,last}
