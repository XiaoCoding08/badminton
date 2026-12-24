const {pose}=require('../../engineer/curve.cjs')
const {solve}=require('../skeleton.cjs')
const {guard,ready,plantedFeet}=require('../stance.cjs')
const ticks=[0,4,8,12,15,19,21,22,23,25,28,32,40,44,49,54]
const phases='预备 放松握拍 外旋后引 引拍到位 手先前送 拍头滞后 触球 向上送拍 随挥 内旋 屈肘 定势 卸力 放松 回正 回稳'.split(' ')
// A close pickup. Keep the head level and stay over the same base.
// Unweight the heel as the pelvis leads. The chest follows the hit
// while the head stays level and the cape settles a beat later.
const heel=[[1,0],[4,0],[6,4],[8,9],[10,12],[12,10],[14,4],[16,0]]
const body=[
 [1,...guard],
 [4,-.18,29.50,3.5,-.57,-.59,4,1,1],
 [6,.05,29.14,5,-.28,-.34,5,2,1],
 [7,.203,29.145,5,-.07,-.201,4,2.5,1.5],
 [8,.32,29.20,5,.04,-.07,3,3,2],
 [10,.51,29.5,4.5,.16,.18,-1,6,4],
 [11,.52,29.59,4,.15,.23,-2,8,5],
 [12,.48,29.63,3.5,.10,.21,-2,8,5],
 [13,.32,29.66,3,-.08,.04,-2,5,3],
 [15,.05,29.82,2.2,-.48,-.39,0,0,0],
 [16,...guard.slice(0,6),-1,-1]
]
// Open the elbow before loading. Sweep the long arm from the shoulder,
// keeping the grip outside the coat while the racket head trails.
const arms=[
 [1,...ready],[2,69,20,116,52,25,.98],[3,67,18,125,112,107,1],
 [4,72,28,134,127,159,1],[5,88,55,116,109,158,1],
 [6,105,80,75,68,109,1],[7,104,78,46,38,64.5,1],
 [8,100,74,34,26,33,1],[9,96,71,24,16,1,.98],
 [10,94,69,15,-7,-30,.93],[11,93,68,22,-34,-56,.86],
 [12,92,67,36,-60,-69,.79],
 [13,91,65,48,-56,-66,.81],[14,88,57,67,-39,-58,.88],
 [15,82,45,89,-20,-50,.96],[16,...ready]
]
// Separate the roll of the forearm from the angle of the shaft in profile.
// Last column is the projected width of the string bed as it opens upward.
const wrist=[
 [1,0,1],[2,.15,.9],[3,.65,.68],[4,.96,.55],[5,1,.5],
 [6,.95,.42],[7,.78,.32],[8,.56,.41],[9,.31,.6],[11,0,.97],[16,0,1]
]
function skeleton(f){
 const [roll,face]=pose(wrist,f)
 const [pitch]=pose(heel,f)
 return {...solve(f,pose(body,f),pose(arms,f),plantedFeet(pitch)),roll,face}
}
module.exports={skeleton,ticks,phases,contact:7,freeze:1,end:58,title:'低手挑球'}
