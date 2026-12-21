import type {Swing} from '../../client/impact.ts'
import {ease} from '../common/jump.ts'

import {frame,type BodyMotion} from '../common/frames.ts'

// Each row describes a complete drawing. Source bounds, baseline and
// string centre in original pixels. No separate limbs or racket sprites.
export const gallery={
  idle:frame('guard',50,0,523,623,303,612,10,466,142,-.76),
  guard:frame('guard',641,70,1190,622,883,609,10,1136,207,-.75),
  push:frame('guard',27,633,618,1241,264,1227,9.8,562,880,0),
  lunge:frame('guard',571,790,1252,1219,798,1207,9.8,1199,1137,.44),

  extendR:frame('run',42,51,607,605,319,621,10,521,196,-.78),
  plantR:frame('stride',39,49,573,601,312,586,10,518,194,-.8),
  passR:frame('run',649,56,1176,611,916,596,10,1119,183,-.81),
  liftR:frame('stride',642,50,1182,610,905,595,10,1123,184,-.8),
  extendL:frame('run',42,665,620,1190,316,1218,10,569,780,-.73),
  plantL:frame('stride',38,660,586,1208,312,1196,10,528,789,-.8),
  passL:frame('run',648,651,1187,1230,908,1215,10,1132,772,-.8),
  liftL:frame('stride',637,650,1184,1140,906,1206,10,1124,784,-.8),

  // Keep the belt at a consistent height above the simulated position.
  // The feet can tuck or extend without lifting the whole sprite twice.
  load:frame('takeoff',122,48,455,575,311,563,9.2,241,101,-1.57),
  pushOff:frame('float',106,63,451,566,309,555,9.45,226,114,-1.62),
  spring:frame('float',700,45,1117,580,913,569,9.6,819,97,-1.7),
  lift:frame('float',105,659,519,1226,335,1217,9.65,214,710,-1.77),
  float:frame('float',713,645,1136,1211,951,1204,9.65,824,694,-1.76),
  // Register the four aiming drawings at the belt so the off hand can
  // reach higher without making the racket or torso bob at the apex.
  rise:frame('aim',104,16,534,619,332,612,10,190,66,-1.75),
  coil:frame('aim',695,15,1139,598,948,587,9.7,789,64,-2.07),
  arch:frame('aim',76,632,522,1217,339,1207,9.7,159,679,-2.18),
  lead:frame('aim',698,643,1158,1223,964,1216,9.7,749,688,-2.67),
  draw:frame('uncoil',67,29,550,592,349,582,9.7,123,94,-3.01),
  pass:frame('uncoil',681,28,1077,599,961,582,9.7,741,105,-3.13),
  cock:frame('accelerate',93,67,485,577,361,573,9.25,157,115,-2.85),
  whip:frame('accelerate',706,20,1097,578,974,573,9.25,814,63,-2.45),
  vertical:frame('accelerate',91,621,485,1236,361,1230,9.25,291,672,-1.62),
  tipForward:frame('accelerate',706,615,1097,1236,974,1230,9.25,970,662,-1.21),
  reachHigh:frame('uncoil',87,616,447,1225,336,1215,9.65,378,657,-.82),
  strikeHigh:frame('uncoil',692,616,1109,1234,906,1224,9.2,1058,657,-.76),
  smash:frame('takeoff',659,579,1074,1202,867,1192,9.2,1022,622,-.72),
  swing:frame('landing',48,31,626,572,298,600,9.7,571,154,-.3),
  snap:frame('landing',644,32,1153,571,874,589,9.6,1105,421,.94),
  // The knee leads the exchange. Keep the relaxed boot below the knee
  // as the trailing heel drops, with the belt registered to the jump arc.
  switchKnees:frame('scissor',72,5,570,598,295,588,9.65,514,47,-.54),
  driveKnee:frame('scissor',643,24,1181,567,865,580,9.65,1122,147,-.22),
  kneeLead:frame('scissor',25,637,595,1156,254,1185,9.65,535,788,-.05),
  relaxAnkle:frame('scissor',637,638,1198,1187,854,1196,9.65,1140,911,.42),
  sweep:frame('wrap',45,10,572,578,260,589,9.7,518,398,.73),
  fold:frame('wrap',644,10,1056,585,861,589,9.7,1014,446,1.36),
  cross:frame('wrap',19,629,402,1208,274,1191,9.7),
  tuck:frame('wrap',649,630,1032,1214,912,1195,9.7),
  trail:frame('descent',68,12,458,540,294,551,9.3),
  lower:frame('descent',689,13,1085,566,948,553,9.3),
  descend:frame('descent',70,640,462,1212,320,1197,9.4),
  toe:frame('descent',707,640,1086,1241,955,1228,9.8),
  turn:frame('landing',75,650,477,1205,335,1191,9.6),
  land:frame('landing',654,653,1077,1205,903,1189,9.6),
  absorb:frame('recover',65,78,491,592,301,577,9.7),
  unwind:frame('recover',649,75,1139,592,897,577,9.7,1086,467,.74),
  level:frame('recover',53,660,596,1216,311,1201,9.7,535,936,0),
  reset:frame('recover',655,653,1166,1216,895,1201,9.7,1108,831,-.61),

  // Register planted strokes between the two boots, so the shifting
  // shoulders and belt don't drag the feet along the floor.
  readyStep:frame('plant',48,20,558,618,319,596,9.7,505,154,-.73),
  openChest:frame('plant',646,16,1194,618,938,596,9.7,802,91,-1.7),
  pointUp:frame('plant',28,632,560,1248,338,1224,9.8,110,677,-2.41),
  loadArm:frame('plant',635,640,1146,1248,973,1224,9.8,692,726,-3.1),
  elbowUp:frame('whip',77,80,478,642,329,623,8.6,180,121,-2.41),
  top:frame('whip',659,0,1053,642,895,623,8.6,919,43,-1.57),
  meet:frame('whip',78,646,578,1240,324,1221,8.8,531,679,-.62),
  press:frame('whip',635,702,1209,1240,881,1222,8.8,1160,740,-.38),
  highArc:frame('brush',12,4,592,620,277,597,10,539,74,-.43),
  flatArc:frame('brush',602,16,1242,620,870,596,10,1183,173,-.03),
  downArc:frame('brush',1,632,624,1228,266,1205,10,569,962,.45),
  hipArc:frame('brush',632,631,1209,1228,890,1205,10,1159,1112,.91),
  across:frame('recenter',77,49,526,607,317,585,10),
  returnLow:frame('recenter',635,55,1178,607,885,585,10,1124,457,.65),
  returnFlat:frame('recenter',35,637,572,1234,310,1212,10,511,893,0),
  returnUp:frame('recenter',641,626,1144,1234,903,1212,10,1088,770,-.73),
  skim:frame('flick',31,139,609,581,270,559,9.8,557,521,.53),
  liftLow:frame('flick',635,107,1196,581,874,559,9.8,1143,437,.38),
  liftFlat:frame('flick',31,679,633,1218,283,1196,9.8,576,898,0),
  liftUp:frame('flick',648,663,1189,1218,892,1196,9.8,1134,756,-.68),

  overhead:frame('shots',78,0,496,634,307,622,9.05,448,41,-.86),
  drive:frame('shots',640,85,1215,636,786,622,9.3,1158,203,-.08),
  stretch:frame('shots',24,750,724,1199,241,1184,9.35,676,886,0),
  scoop:frame('shots',725,754,1167,1199,924,1185,9.4,1115,1153,.73),
  dig:frame('saves',12,131,605,539,310,530,9.6,74,484,2.67),
  behind:frame('saves',639,12,1170,541,941,533,9.5,697,264,-3.12),
  backhand:frame('saves',64,676,495,1245,322,1230,9.55,186,778,-2.49),
  reach:frame('saves',689,547,1120,1247,930,1234,9.25,818,597,-1.62),
  block:frame('block',47,2,467,625,316,613,10,355,246,0),
  drop:frame('block',647,85,1072,621,895,610,9.7,912,498,1.4),
  jumpBlock:frame('block',32,631,473,1150,306,1176,9.65,414,684,-1.56),
  low:frame('block',593,696,1228,1239,811,1227,9.5,1167,1054,.5)
}
export type Frame=keyof typeof gallery
const steps=['extendR','plantR','passR','liftR','extendL','plantL','passL','liftL'] as const
const returns=['push','lunge','drive','stretch','scoop','dig','behind','backhand','reach','overhead','guard','block','drop','low'] as const
const plantedReturns=[...returns,'top','meet','press','highArc','flatArc','downArc','hipArc','skim','liftLow','liftFlat','liftUp'] as const


// Preserve the drawing's proportions and foot height. Choose the closest
// string bed first, then shift the entire pose within the player's stance.
function contact(hit:Swing,air:boolean){
  if(air&&hit.ahead>=0&&hit.height>=34){
    if(hit.height>55&&hit.ahead<33)return hit.ahead>23?'smash':'strikeHigh'
    if(hit.height>49&&hit.ahead>=18&&hit.ahead<32)return 'switchKnees'
    return hit.ahead<21?'jumpBlock':'swing'
  }
  let best:Frame='push',score=Infinity
  for(const name of air?returns:plantedReturns){
    const tip=gallery[name].tip!
    const d=Math.hypot(tip.x-hit.ahead,1.25*(tip.y+hit.height))
    if(d<score){score=d;best=name}
  }
  return best
}

// Time is relative to contact. A frame starts at its cue and stays until
// the next one, regardless of how often the browser draws the court.
type Cue=readonly [number,Frame]
const windup:Cue[]=[
  [-.135,'lead'],[-.113,'draw'],[-.095,'pass'],[-.079,'cock'],
  [-.063,'whip'],[-.047,'vertical'],[-.031,'tipForward'],[-.015,'reachHigh']
]
const through:Cue[]=[
  [0,'strikeHigh'],[.022,'switchKnees'],[.041,'driveKnee'],[.061,'kneeLead'],
  [.082,'relaxAnkle'],[.103,'sweep'],[.124,'fold'],[.146,'cross'],[.17,'tuck']
]
const settle:Cue[]=[
  [0,'turn'],[.03,'land'],[.062,'absorb'],[.105,'unwind'],
  [.146,'level'],[.19,'reset'],[.255,'idle']
]
function timed(cues:Cue[],t:number){
  let frame=cues[0][1]
  for(const [start,name] of cues){
    if(t<start)break
    frame=name
  }
  return frame
}

// One clock for the planted forehand, whether the shot connects or not.
// The incoming shuttle can cue the wind-up. Only a hit or a free swing
// advances past the raised elbow.
const prepareGround:Cue[]=[
  [-.14,'readyStep'],[-.112,'openChest'],[-.084,'pointUp'],[-.056,'loadArm'],[-.028,'elbowUp']
]
const forehand:Frame[]=['top','meet','press','flatArc','downArc','hipArc','across','returnLow','returnFlat','returnUp']
const liftPath:Frame[]=['skim','liftLow','liftFlat','liftUp','returnUp']
const recoverPath:Frame[]=['block','returnFlat','readyStep','returnUp']
const behindPath:Frame[]=['dig','behind','backhand','openChest','readyStep','returnUp']
const shortPath:Frame[]=['push','liftFlat','liftUp','returnUp']
const closeLift:Frame[]=['drop','returnLow','returnFlat','readyStep','returnUp']
const strokeDuration=.21

function plantedFrame(path:Frame[],age:number,first=0){
  const index=first+Math.floor(age/strokeDuration*(path.length-first))
  return path[Math.min(path.length-1,index)]
}

// Continue from the angle actually used at contact. A drive skips the
// overhead part of the arc, a pickup rises from below, and a block only
// retracts. Each path ends inside the existing 210 ms stroke window.
function groundFollow(hit:Swing,start:Frame):Frame{
  let path=forehand,first=0
  if(start==='dig'||start==='behind'||start==='backhand'){
    path=behindPath
  }else if(hit.kind==='block'||start==='block'||start==='guard'){
    path=recoverPath
  }else if(start==='drop'||start==='scoop'){
    path=closeLift
  }else if(hit.height<21||hit.kind==='serve'){
    path=liftPath
    first=hit.height<9?0:1
  }else if(hit.height<36||hit.kind==='weak'){
    path=shortPath
  }else{
    first=start==='overhead'||start==='reach'?0:start==='highArc'?2:3
  }
  // An alternate contact drawing occupies the equivalent slot on the arc.
  const slot=path.indexOf(start)
  if(slot>=0)first=slot
  const frame=plantedFrame(path,hit.age,first)
  return frame===path[first]?start:frame
}

function aim(height:number,vy:number):Frame{
  if(vy>0&&height<11)return height<5?'pushOff':'spring'
  return height<17?'rise':height<24?'lift':height<33?'float':height<40?'coil':'arch'
}

function follow(age:number,height:number,vy:number):Frame{
  if(age<.196)return timed(through,age)
  // Once the racket is hidden, let actual descent drive the trailing
  // heel and front foot. A high early strike can stay extended longer.
  if(vy>=0||height>34)return 'trail'
  if(height>28)return 'lower'
  if(height>14)return 'descend'
  return 'toe'
}

export function magicianPose(m:BodyMotion){
  const {id,feet,age,landing,hit,height,vy}=m
  const air=height>0||landing!==undefined
  let name:Frame='idle',contactPose:Frame|undefined
  // A late whiff may still be swinging on touchdown. Finish the same
  // stroke instead of starting a second, grounded forehand.
  if(air&&!hit&&age!==undefined&&age<.196&&(age>=windup[0][0]||landing!==undefined)){
    name=age<windup[0][0]?'rise':age<0?timed(windup,age):timed(through,age)
  }else if(landing!==undefined){
    name=timed(settle,landing)
  }else if(hit&&!air){
    contactPose=contact(hit,false)
    name=groundFollow(hit,contactPose)
  }else if(hit&&hit.age<.022){
    name=contactPose=contact(hit,true)
  }else if(air&&hit){
    // Low interceptions and blocks skip the overhead leg exchange.
    if(hit.height<36||hit.ahead< -5||hit.kind==='block'||hit.kind==='weak'){
      name=hit.age<.042?contact(hit,true):hit.age<.122?'snap':'turn'
    }else name=follow(hit.age,height,vy)
  }else if(air){
    // Footwork keeps frame 14 after an aerial swing expires. Only an
    // unplayed jump should reverse the wind-up according to height.
    if(id===14||(age!==undefined&&age>=.196))name=follow(age??Infinity,height,vy)
    else name=aim(height,vy)
  }else if(id===10&&feet===undefined){
    name='pushOff'
  }else if(age!==undefined){
    name=age<0?timed(prepareGround,age):plantedFrame(forehand,age)
  }else if(feet!==undefined&&feet<8)name=steps[feet]
  else if(id===9)name='load'
  else if(id===15)name='guard'
  else if(id!==8)name='guard'

  const frame=gallery[name],tip=frame.tip
  let x=0,y=0
  if(contactPose&&hit){
    const weight=air?1-ease(hit.age,.006,.022):1-ease(hit.age,.022,.083)
    const anchor=gallery[contactPose].tip!
    x=Math.max(-8,Math.min(8,hit.ahead-anchor.x))*weight
    if(air)y=Math.max(-6,Math.min(6,height,-hit.height-anchor.y))*weight
  }
  const bat=tip&&{x:x+tip.x-15*Math.cos(tip.angle),y:y+tip.y-15*Math.sin(tip.angle),angle:tip.angle,reach:15}
  return {name,x,y,bat}
}
