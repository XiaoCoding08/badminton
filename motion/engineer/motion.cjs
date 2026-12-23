// 60 Hz. Projected joints in design pixels. Positive yaw exposes the pack.
// Only the 52 -> ready transition is a cut. The extra hold is for preview.
const stance=require('./ready.cjs')
const root=[
 // tick   hip x,y    spine yaw gaze pony thrust
 [0,...stance.body,0],
 [4,657,946,16,-.32,2,15,0],
 [7,640,994,25,-.42,1,23,.23],
 [9,644,979,21,-.47,-5,21,.86],
 [11,659,917,9,-.54,-11,12,1],
 [13,679,831,-2,-.64,-15,2,.94],
 [16,699,757,-9,-.73,-18,-9,.78],
 [20,714,693,-13,-.81,-20,-10,.52],
 [23,723,668,-12,-.8,-19,-5,.39],
 [25,727,659,-9,-.69,-17,2,.32],
 [26,728,656,-6,-.53,-15,7,.34],
 [27,727,657,0,-.27,-12,15,.45],
 [28,724,661,12,.19,-6,26,.68],
 [29,718,669,27,.72,2,42,1],
 [30,713,679,33,.88,8,53,.98],
 [31,708,691,37,.96,12,62,.96],
 [33,698,727,40,1,16,71,.85],
 [35,685,779,39,.97,16,75,.78],
 [37,667,844,35,.92,13,70,.79],
 [39,650,917,31,.88,10,62,.98],
 [41,634,990,30,.84,8,54,1],
 [44,624,1042,33,.78,10,38,.52],
 [47,632,1032,29,.72,7,19,.15],
 [51,646,1009,24,.61,4,10,0]
]
// Signed hip separation selects the leading thigh, never swaps limb IDs.
// Ankle targets ease off the floor via toe pivots. Left boot touches first.
const {planted}=require("./foot.cjs")
const [rearToe,frontToe]=stance.support
const pushOff=(rear,front)=>[...planted(rearToe,rear),...planted(frontToe,front)]
const feet=[
 [0,...pushOff(0,0),stance.gap],
 [4,...pushOff(8,0),-44],
 [7,...pushOff(15,0),-48],
 [9,...pushOff(20,0),-49],
 [11,...pushOff(27,8),-51],
 [12,631,1170,30,794,1180,11,-52],
 [13,615,1137,31,796,1148,13,-51],
 [16,567,1060,35,789,1082,21,-53],
 [20,535,995,45,749,1024,30,-53],
 [23,525,954,50,729,986,33,-48],
 [25,542,931,50,696,965,35,-35],
 [26,568,912,47,647,964,38,-20],
 [27,621,899,40,591,964,43,0],
 // Drive the right boot down under the hip. At contact (tick 29) leave
 // a little flex on both sides, then soften the knees into the landing.
 [28,657,965,30,524,956,46,25],
 [29,697,1007.8,20,474,951.9,48,45],
 [30,703,1018,18,447,949.9,49,52],
 [31,712,1031,17,434,955.5,49,54],
 [32,728,1048,17,436,976.7,48,55],
 [33,745,1066,17,438,1000,47,56],
 [35,773,1106,12,438,1054,42,55],
 [37,762,1153,9,449,1130,34,54],
 [38,755,1177,8,452,1165,28,54],
 [39,747,1200,6,...planted(513,24),54],
 [40,741,1221,3,...planted(513,27),54],
 [41,...planted(836,0),...planted(513,31),55],
 [44,...planted(836,0),...planted(513,41),54],
 [47,...planted(836,0),...planted(513,40),53],
 [51,...planted(836,0),...planted(513,36),51]
]
// Angles relative to court +x (unwrapped through the stroke), projected
// boom and ram lengths, finger extension and roll. Right arm nearest camera.
const striking=[
 [0,...stance.right],
 [5,167,87,82,159,131,.13,.73],
 [7,171,84,82,164,128,.12,.75],
 [9,166,48,49,169,109,.11,.65],
 // Match the overlapping fist silhouette by the first airborne key.
 [10,171,21,27,173,98,.08,.68],
 [11,181,-14,12,170,108,.04,.69],
 [12,192,-47,-5,166,126,0,.71],
 [13,195,-51,-7,165,133,0,.71],
 [15,194,-53,-8,164,136,0,.71],
 [18,192,-56,-10,164,136,0,.72],
 [22,192,-58,-12,163,137,0,.72],
 [25,195,-65,-21,167,141,0,.72],
 [26,198,-66,-25,165,138,0,.68],
 [27,210,-63,-33,145,130,.06,.57],
 [28,284,-99,-119,151,139,.55,.42],
 [29,324,-40,-44,202,193,.99,.49],
 [30,365,6,8,209,189,1,.7],
 [31,399,62,74,171,133,.93,.52],
 // Carry the open palm past the waist. The elbow starts back first;
 // the folded wrist trails behind the hip, then clears the thigh.
 [32,425,111,124,132,98,.66,.41],
 [33,439,152,172,122,86,.50,.35],
 [34,445,166,179,118,77,.39,.36],
 [35,443,148,166,118,67,.32,.39],
 [36,436,110,118,120,64,.31,.43],
 [37,428,85,95,123,72,.32,.49],
 [38,420,66,80,126,89,.34,.58],
 [39,417,48,67,130,99,.36,.64],
 [41,430,17,38,131,105,.35,.74],
 [43,453,-6,18,125,110,.32,.78],
 [44,466,-7,17,125,113,.29,.79],
 [46,491,5,28,136,118,.24,.80],
 [48,500,40,53,146,121,.18,.81],
 [51,497,60,67,148,122,.12,.82]
]
const aiming=[
 [0,...stance.left],
 [6,52,8,2,146,128,.25,.6],
 [9,40,-10,-17,157,144,.44,.65],
 [12,4,-35,-42,164,166,.76,.82],
 [15,-23,-42,-49,177,176,.94,.91],
 [19,-34,-45,-46,186,179,1,.94],
 [22,-35,-44,-41,187,181,1,.94],
 [24,-30,-38,-36,184,175,.99,.9],
 [25,-23,-29,-28,177,171,.94,.83],
 [26,-8,-13,-9,165,150,.83,.7],
 [27,26,14,19,134,124,.57,.54],
 [28,98,57,64,110,91,.25,.48],
 // Trail the far elbow just past the case. The relaxed wrist stays inboard.
 [29,129,66,72,104,91,.26,.54],
 [31,152,64,72,101,92,.31,.59],
 [34,156,62,70,101,94,.36,.61],
 [39,152,60,68,99,93,.32,.64],
 [45,149,59,65,97,91,.26,.65],
 [51,142,56,62,92,89,.24,.68]
]
// Gimbal target in world space, measured back from vertical. The exhaust
// clears the pack on takeoff and straightens to brake the descent.
const exhaust=[[0,7],[6,16],[10,13],[16,4],[23,2],[27,10],[31,29],[34,28],[39,22],[43,16],[47,14],[51,16]]
const {pose}=require("./curve.cjs")
function sample(t){
 if(t>=52)t=0
 const legs=pose(feet,t)
 if(t<=11)legs.splice(0,6,...pushOff(legs[2],legs[5]))
 if(t>=39)legs.splice(3,3,...planted(513,legs[5]))
 if(t>=41)legs.splice(0,3,...planted(836,legs[2]))
 // Only the forearm crosses behind the body. Keep tracing the wrist even
 // at maximum depth, and bring it past the front knee before touchdown.
 const rightDepth=Math.max(0,Math.min(1,(t-31)/3,(39-t)/3))
 return {body:pose(root,t),legs,right:pose(striking,t),left:pose(aiming,t),rightDepth,jetPitch:pose(exhaust,t)[0]}
}
module.exports={sample}
