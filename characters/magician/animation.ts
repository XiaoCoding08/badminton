import type {Swing} from '../../client/impact.ts'
import {ease} from '../common/jump.ts'
import {runFrame,type BodyMotion} from '../common/frames.ts'
import type {gallery} from './drafts.ts'
import {plantedFrame} from '../common/ground.ts'
import {tips} from './tips.ts'

export type Frame=keyof typeof gallery
const steps=[
  'extendR','heelR','plantR','compressR','passR','pushR','liftR','floatR',
  'extendL','heelL','plantL','compressL','passL','pushL','liftL','floatL'
] as const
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
    const tip=tips[name]!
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
  [-.14,'readyStep'],[-.117,'raiseHead'],[-.096,'openChest'],[-.075,'pointUp'],
  [-.055,'loadArm'],[-.035,'elbowUp'],[-.018,'unfold']
]
const forehand:Frame[]=[
  'top','snapForward','meet','press','flatArc','swingDown','downArc',
  'hipArc','turnWrist','across','finishTurn','releaseElbow','returnLow',
  'guideGrip','returnFlat','liftGrip','returnUp'
]
const liftPath:Frame[]=['skim','liftLow','liftFlat','liftUp','returnUp']
const recoverPath:Frame[]=['block','returnFlat','readyStep','returnUp']
const behindPath:Frame[]=['dig','behind','backhand','openChest','readyStep','returnUp']
const shortPath:Frame[]=['push','liftFlat','liftUp','returnUp']
const closeLift:Frame[]=['drop','returnLow','returnFlat','readyStep','returnUp']

// Continue from the angle actually used at contact. A drive skips the
// overhead part of the arc, a pickup rises from below, and a block only
// retracts. The same recovery clock also drives missed strokes.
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
    first=start==='overhead'||start==='reach'?0:forehand.indexOf(start==='highArc'?'press':'flatArc')
  }
  // An alternate contact drawing occupies the equivalent slot on the arc.
  const slot=path.indexOf(start)
  if(slot>=0)first=slot
  const hold=path===forehand?'finishTurn':path===behindPath?'backhand':
    path===liftPath||path===shortPath?'liftUp':path[0]
  const frame=plantedFrame(path,hit.age,hold,first)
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
  const {id,feet,progress,age,landing,hit,height,vy}=m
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
    name=age<0?timed(prepareGround,age):plantedFrame(forehand,age,'finishTurn')
  }else if(feet!==undefined&&feet<8)name=runFrame(steps,feet,progress)
  else if(id===9)name='load'
  else if(id===15)name='guard'
  else if(id!==8)name='guard'

  const tip=tips[name]
  let x=0,y=0
  if(contactPose&&hit){
    const weight=air?1-ease(hit.age,.006,.022):1-ease(hit.age,.022,.083)
    const anchor=tips[contactPose]!
    x=Math.max(-8,Math.min(8,hit.ahead-anchor.x))*weight
    if(air)y=Math.max(-6,Math.min(6,height,-hit.height-anchor.y))*weight
  }
  const bat=tip&&{x:x+tip.x-15*Math.cos(tip.angle),y:y+tip.y-15*Math.sin(tip.angle),angle:tip.angle,reach:15}
  return {name,x,y,bat}
}

export const actions={
  idle:['idle'],
  run:steps,
  ground:[...prepareGround.map(([,n])=>n),...forehand],
  smash:['load','pushOff','spring','rise','lift','float','coil','arch',
    ...windup.map(([,n])=>n),...through.map(([,n])=>n),'trail','lower','descend','toe',
    ...settle.slice(0,-1).map(([,n])=>n)],
  lift:['skim','liftLow','liftFlat','liftUp'],
  backhand:['dig','behind','backhand'],
  reach:['guard','push','lunge','stretch','scoop'],
  defence:['block','drop','jumpBlock','low'],
  drive:['reach','overhead','highArc','drive'],
  air:['smash','swing','snap']
} satisfies Record<string,readonly Frame[]>
