import {groundFrames,groundPose} from './ground.ts'
import {frame,type BodyMotion} from '../common/frames.ts'

// One whole-body drawing per pose. Last pair is the centre of the
// mechanical palm, in source pixels. Feet stay anchored on ground shots.
export const engineerFrames={
  stretch:frame('dash',0,0,627,627,320,574,9.4),
  plant:frame('dash',627,0,1254,627,944,580,9.4),
  lift:frame('dash',0,627,627,1254,323,1216,9.4),
  spring:frame('dash',627,627,1254,1254,937,1213,9.4),
  split:frame('stride',0,0,627,627,323,580,9.4),
  step:frame('stride',627,0,1254,627,944,583,9.4),
  pass:frame('stride',0,627,627,1254,329,1220,9.4),
  leap:frame('stride',627,627,1254,1254,937,1229,9.4),
  idle:frame('spring',0,0,627,627,317,593,9.66,448,169),
  load:frame('spring',627,0,1254,627,906,593,9.72),
  sink:frame('spring',0,627,627,1254,292,1213,10.03),
  boost:frame('spring',627,627,1254,1254,915,1185,9.72),
  rise:frame('rise',0,0,627,627,317,602,9.4),
  raise:frame('rise',627,0,1254,627,950,596,9.4),
  liftArms:frame('rise',0,627,627,1254,317,1226,9.4),
  float:frame('rise',627,627,1254,1254,953,1226,9.4),
  aim:frame('coil',0,0,627,614,332,599,9.72,135,122),
  arch:frame('coil',627,0,1254,614,959,596,9.72,859,66),
  draw:frame('coil',0,614,627,1254,329,1226,9.72,257,677),
  pull:frame('coil',627,614,1254,1254,962,1226,9.72,903,674),
  cock:frame('snap',0,0,627,590,335,580,8.84,194,103),
  loadPalm:frame('snap',627,0,1254,590,962,580,8.84,702,66),
  elbow:frame('snap',0,590,627,1254,332,1213,8.84,129,677),
  whip:frame('snap',627,590,1254,1254,959,1213,8.84,759,665),
  vertical:frame('strike',0,0,627,645,320,621,9.5,257,60),
  reach:frame('strike',627,0,1254,645,919,608,9.4,1044,129),
  press:frame('strike',0,645,627,1254,295,1220,9.4,505,756),
  snap:frame('strike',627,645,1254,1254,919,1223,9.4,1135,865),
  sweep:frame('wrap',0,0,627,615,329,599,9.75,539,270),
  down:frame('wrap',627,0,1254,615,956,602,9.75,1147,373),
  cross:frame('wrap',0,615,627,1254,326,1232,9.91),
  tuck:frame('wrap',627,615,1254,1254,962,1245,9.91),
  turn:frame('brake',0,0,627,627,332,596,10.03),
  lower:frame('brake',627,0,1254,627,959,596,10.03),
  brake:frame('brake',0,627,627,1254,323,1223,10.03),
  toe:frame('brake',627,627,1254,1254,962,1241,10.03),
  land:frame('land',0,0,627,627,320,586,10.66),
  absorb:frame('land',627,0,1254,627,934,589,10.5,1104,455),
  recover:frame('land',0,627,627,1254,326,1210,10.06,495,890),
  ready:frame('land',627,627,1254,1254,947,1213,9.81,1078,796),
  ...groundFrames,
  sight:frame('aim',0,0,639,587,310,584,9.37,157,77),
  coil:frame('aim',639,0,1278,587,949,575,9.37,888,62),
  extend:frame('aim',0,587,639,1230,297,1190,9.37,530,680),
  back:frame('aim',639,587,1278,1230,939,1196,9.37),
  lead:frame('turn',0,0,600,660,333,626,9.82,108,154),
  roll:frame('turn',600,0,1199,660,893,649,9.82,920,56),
  fold:frame('turn',0,660,600,1312,327,1263,9.82,516,1020),
  finish:frame('turn',600,660,1199,1312,911,1282,9.82),
  prepare:frame('elbow',0,0,639,606,326,584,9.4,214,80),
  strike:frame('elbow',639,0,1278,606,901,587,9.4,1089,65),
  wrist:frame('elbow',0,606,639,1230,300,1199,9.4,518,756),
  wrap:frame('elbow',639,606,1278,1230,965,1212,9.4),
}

export type MechFrame=keyof typeof engineerFrames
type Sequence=readonly (readonly [number,MechFrame])[]
const steps:MechFrame[]=['stretch','plant','lift','leap','split','step','pass','spring']
const takeoff:Sequence=[[0,'boost'],[8,'rise'],[15,'raise'],[22,'liftArms'],[28,'float'],[34,'aim'],[40,'sight'],[46,'arch']]
// Elbow leads, then the forearm crosses the face. The far hand folds
// against the torso before the near palm comes through.
const windup:Sequence=[[-.14,'arch'],[-.117,'draw'],[-.103,'pull'],[-.09,'coil'],[-.077,'prepare'],
  [-.065,'lead'],[-.054,'loadPalm'],[-.044,'elbow'],[-.035,'whip'],[-.025,'vertical'],[-.014,'roll']]
const arc:Sequence=[[0,'strike'],[.018,'reach'],[.031,'press'],[.045,'wrist'],[.056,'snap'],
  [.07,'sweep'],[.085,'down'],[.101,'fold'],[.119,'cross'],[.142,'tuck'],[.165,'finish'],[.192,'turn']]
const descent:Sequence=[[0,'toe'],[15,'brake'],[26,'lower'],[36,'turn']]
const settle:Sequence=[[0,'land'],[.046,'absorb'],[.1,'recover'],[.168,'ready'],[.25,'idle']]
function sample(sequence:Sequence,t:number){
  let current=sequence[0][1]
  for(const [at,pose] of sequence){
    if(t<at)break
    current=pose
  }
  return current
}

function closest(names:MechFrame[],ahead:number,height:number){
  let best=names[0],distance=Infinity
  for(const name of names){
    const palm=engineerFrames[name].tip!
    const d=(ahead-palm.x)**2+(height+palm.y)**2
    if(d<distance){distance=d;best=name}
  }
  return best
}

export function engineerPose({id,feet,height,vy,age,hit,landing}:BodyMotion){
  const air=height>0||landing!==undefined
  let name:MechFrame='idle',x=0,y=0
  const elapsed=hit?.age??age
  if(!air&&!hit&&id===10)name='boost'
  else if(landing!==undefined&&(hit||elapsed===undefined||elapsed>=.19)){
    name=sample(settle,landing)
  }else if(hit&&!air){
    name=groundPose(hit.age,hit)
  }else if(air){
    if(elapsed!==undefined&&elapsed>=0&&elapsed<.192){
      const start=hit?closest(['roll','vertical','strike','reach','press','wrist','snap','down'],hit.ahead,hit.height):'strike'
      // Continue from the contact angle so a low interception never
      // sends the hand back above her head.
      const offset=arc.find(([_,pose])=>pose===start)?.[0]??0
      name=elapsed<.018?start:sample(arc,elapsed+offset*(1-elapsed/.192))
    }else if(id===14||elapsed!==undefined&&elapsed>=.192){
      name=sample(descent,vy>=0?52:height)
    }else if(elapsed!==undefined&&elapsed>=-.14){
      name=sample(windup,elapsed)
    }else if(vy<0&&height<18)name=height<9?'boost':'rise'
    else name=sample(takeoff,height)
  }else if(id===9){
    // A buffered defensive stroke waits at chest height. Its live swing
    // timer is not a cue to wind up for another overhead.
    name=elapsed===undefined?'load':'check'
  }else if(elapsed!==undefined)name=groundPose(elapsed)
  else if(feet!==undefined&&feet<8)name=steps[feet]
  else if(id===15)name='sink'

  const palm=engineerFrames[name].tip
  if(air&&hit&&palm&&hit.age<.018){
    x=Math.max(-8,Math.min(8,hit.ahead-palm.x))
    y=Math.max(-6,Math.min(6,height,-hit.height-palm.y))
  }
  return {name,x,y,palm:palm&&{x:x+palm.x,y:y+palm.y}}
}
