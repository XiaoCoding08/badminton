// Footwork samples these once at either end of a run. Keep these separate
// from the repeating strip so the feet still cover exactly 96 units.
const {solve}=require('../skeleton.cjs')
const {plantedFeet}=require('../stance.cjs')
const steps={
 // Drive off the left boot, then let the right foot take the load.
 pressToe:[[0,29.2,5,-.43,-.49,1,4,1],[77,35,105,-6,-44,1],[-5.5,0,9,2.5,0,0]],
 bringKnee:[[0,28.4,8,-.15,-.52,1,11,4],[79,33,108,1,-37,1],[-1,2,18,-1.5,0,0]],
 catchStep:[[0,27.8,11,.24,-.56,1,21,12],[81,30,111,9,-27,1],[4.8,1.6,-2,-4.8,0,12]],
 carryStep:[[-.2,27,14,.48,-.56,2,33,23],[85,31,111,16,-20,1],[3.8,0,0,-7.3,1.8,35]],
 trailStep:[[-.4,26.6,16,.45,-.53,2,43,33],[91,36,109,20,-16,1],[-.2,0,1,-9.1,5.7,56]],
 // Retreat with the rear foot first, keeping the racket in front.
 shiftBack:[[0,29,4,-.41,-.47,1,4,1],[81,39,104,-5,-44,1],[-3,0,0,4.5,.6,5]],
 rockBack:[[0,28.7,7,-.16,-.47,1,12,6],[87,47,105,1,-37,1],[1,0,0,.8,1.9,21]],
 reachBack:[[0,28.6,11,.16,-.44,0,22,16],[98,58,105,7,-31,1],[4.2,1.8,9,-4.5,1,28]],
 // Catch the weight on the leading leg. The coat floats on as the
 // shoulders come upright, and the racket returns to guard last.
 catchRight:[[0,27.2,13,.48,-.51,1,41,35],[87,36,109,15,-19,1],[5,0,0,-9,3,43]],
 catchLeft:[[0,27.2,13,-.56,-.1,1,41,35],[143,86,84,1,-27,1],[-9,3,43,4.5,0,0]],
 plantLeft:[[0,27.6,9,-.54,-.32,1,31,30],[111,58,95,1,-34,1],[-6.5,1.2,23,4.5,0,0]],
 gatherFeet:[[0,27.6,9,-.1,-.38,1,31,30],[103,53,98,5,-33,1],[-1.8,0,8,1.6,1.4,15]],
 balance:[[0,28.9,5,-.49,-.46,1,15,17],[82,41,104,-6,-43,1],plantedFeet(0)]
}
module.exports=name=>({...solve(0,...steps[name]),running:true})
