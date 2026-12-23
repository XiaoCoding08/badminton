// One full stride spans 96 court units. In the 1440-unit rig each
// 6-unit advance is 90 pixels. Mirror the timing, never the limb IDs.
const {planted}=require('../foot.cjs')
const count=16,step=6,advance=step*15
const wrap=i=>(i%count+count)%count
const contact=p=>p>=2&&p<=6
const offset=[26,28,26,18,6,-5,-16,-23]
const y=[884,907,929,949,948,927,899,880]
const swing=[
 [877,1127,-12],[902,1181,-10],
 null,null,null,null,null,
 [491,1149,55],[441,1105,67],[437,1061,76],
 [478,1058,79],[544,1079,73],[624,1092,57],
 [698,1082,35],[764,1075,15],[828,1091,-2]
]
function foot(p){
 if(!contact(p))return swing[p]
 return planted(922-advance*(p-2),[0,0,10,27,44][p-2])
}
function arm(p,near){
 const phase=p*Math.PI/8
 const back=Math.cos(phase),lag=Math.cos(phase-.16)
 // The near gauntlet has to pass in front of the harness and beneath
 // the face. Let the far elbow clear the pack as it swings back.
 const lift=near?0:12*(1-back*back)
 const ahead=near?Math.max(0,-back):0,trail=near?0:Math.max(0,back)
 return [103+65*back+5*ahead+6*trail,
  9+58*lag+12*ahead+8*trail-lift,14+56*Math.cos(phase-.24)+12*ahead+6*trail-lift,
  135+40*back*back+11*trail,120+30*lag*lag+13*ahead,.16-.04*back,.78]
}
function sample(i){
 const p=wrap(i),k=p%8
 const gap=offset[k]*(p<8?1:-1)
 const lean=[17,18,19,21,21,19,17,16][k]
 const twist=-.29-.26*Math.cos(p*Math.PI/8)
 const hair=[21,29,34,31,23,14,9,13][k]
 const gaze=[-1,0,2,3,2,0,-1,-2][k]
 return {body:[675,y[k],lean,twist,gaze,hair,0],legs:[...foot(p),...foot(wrap(p+8)),gap],
 right:arm(p,true),left:arm(wrap(p+8),false)}
}
module.exports={sample,wrap,contact,count,advance,step}
