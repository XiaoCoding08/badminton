// Local hand coordinates in sprite pixels. On the racket side +u points
// along the shaft. On the free side it follows the middle finger.
function fingers(t,near,aim,ease,closed=false){
 if(near){
   // +u is always the index (cone) end. Roll the dorsal knuckles with
   // pronation without reversing the order of the fingers on the shaft.
   const squeeze=ease((t-17)/4)*(1-ease((t-24)/5))
   const roll=ease((t-19)/5)*(1-ease((t-31)/5))
   const reach=1.1*(1-squeeze)
   const v=1-2*roll
   return [
    [[-5.2,-4.1,2.48],[-5.4,-.85,3.13],[-5.46,2.4+.46*v,3.13],[-4.92,4.22+.45*v,2.54]],
    [[-.45,-5.45,2.86],[-.48,-1.3,3.58],[.02,2.46+.62*v,3.5],[.22,5.06+.57*v,2.84]],
    [[4.26,-4.78,2.79],[4.9+.42*reach,-1.24,3.22],[5.75+.85*reach,1.64+.8*v,3.04],[5.56+reach,4.2+.87*v,2.51]],
    // Thumb base beside the index; tip curls away behind the handle.
    [[4.09,-3.5,3.15],[5.86+1.38*roll,-4.18,2.84],[6.42+1.3*roll,-1.98,2.42],[3.42,.52,2.05]]
   ]
 }
 // Relaxed fist for the runner's free hand, with the thumb across the index.
 if(closed)return [
   [[0,4,3.4],[4,5,3.2],[7,4.8,3.1],[6,2.6,2.4]],
   [[1,0,3.5],[6,0,3.5],[8,.2,3],[7,2.3,2.4]],
   [[0,-4,3.3],[5,-4.6,3.3],[8,-3.9,3],[7,-1.5,2.5]],
   [[-3,-3,3.5],[-1,-6,3.1],[3,-6,2.8],[4,-3,2.4]]
 ]
 // Fall back into a loose curl as the arm trails the body. A shorter
 // outer finger closes first; the thumb leaves a web below the index.
 const fan=.09+.91*aim
 const curl=(1-aim)*(.72+.21*Math.cos(t*.31))
 return [
   [[2,3.7,3.44],[6,4.7+.55*fan,3.08],[8.7,5.2+2.4*fan,2.62],[10+fan-.8*curl,5.45+3.6*fan+2.1*curl,2.34]],
   [[2,.1,3.4],[7.5,.2,3.14],[10.9+fan,.3+.68*curl,2.86],[12.6+2*fan-1.3*curl,2.65*curl-.42*fan,2.55]],
   [[1.5,-3.5,3.4],[6.5,-4.8-.7*fan,2.94],[9.5,-5.1-2.1*fan+.6*curl,2.76],[11.3+fan-.65*curl,-4.96-3.8*fan+1.75*curl,2.42]],
   [[-3.6,-3.1,3.42],[-2.8,-6.1,3.2],[-1.25,-7.9-1.1*fan,2.84],[1.45-2.96*fan,-8.5-3.36*fan,2.38]]
 ]
}
module.exports={fingers}
