import type {Swing} from '../../client/impact.ts'
import {ease} from '../common/jump.ts'
import {runFrame,type BodyMotion,type RunEdge} from '../common/frames.ts'
import {plantedFrame} from '../common/ground.ts'
import {actions,type Frame} from './clips.ts'
import {tips} from './tips.ts'
export {actions,type Frame}

const {ground,lift,smash}=actions
const forehand:Frame[]=ground.slice(7)
const high:Frame[]=['top','snapForward','meet','press','closeTop','overhead','reach','drive','serve']
const low:Frame[]=['liftLow','liftSend','drop','scoop','skim','low','lunge','stretch']
const short:Frame[]=['block','push','drive','stretch','returnFlat','liftGrip','liftLow','liftSend','drop','low']
const aerial:Frame[]=['strikeHigh','switchKnees','driveKnee','jumpBlock','swing','deep','snap']

function closest(hit:Swing,names:readonly Frame[],air=false){
  let best=names[0],score=Infinity
  for(const name of names){
    const tip=tips[name]!
    const d=(tip.x-hit.ahead)**2+(air?1:2)*(tip.y+hit.height)**2
    if(d<score){score=d;best=name}
  }
  return best
}

// Sample a strip starting at a one-based drawing number. Airborne
// takeoff follows actual height, while the whip follows the shot clock.
function sample(strip:readonly Frame[],first:number,cues:readonly number[],time:number){
  let i=0
  while(i+1<cues.length&&time>=cues[i+1])i++
  return strip[first-1+i]
}
const liftTicks=[-21,-17,-13,-9,-6,-2,0,1,2,4,7,11,19,23,28,33]
export const liftLead=-liftTicks[0]/60
const groundTimes=[-.14,-.117,-.096,-.075,-.055,-.035,-.018]
const ascent=[0,4,8,12,16,20,23,26,29,32,35,37,39,41]
const windup=[-.12,-.10,-.08,-.06,-.04,-.02]
const swing=[0,.022,.041,.061,.082,.103,.14]
const landingTimes=[0,.033,.083,.133,.20,.255]

function groundContact(hit:Swing):Frame{
  if(hit.kind==='serve')return 'serve'
  if(hit.ahead< -5)return closest(hit,actions.backhand)
  if(hit.kind==='block')return closest(hit,[...short,...high,...low])
  if(hit.height<32)return closest(hit,low)
  if(hit.height<47)return closest(hit,[...short,'press','serve','guard','liftFlat'])
  return closest(hit,high)
}
function groundFollow(hit:Swing,start:Frame):Frame{
  const {age}=hit
  if(hit.toss){
    // Release upwards even when the first contact was above the head.
    const first=hit.height<22?8:hit.height<36?9:hit.height<48?10:hit.height<56?11:12
    return age<.025?start:lift[Math.min(15,first-1+Math.floor((age-.025)/.032))]
  }
  if(hit.ahead< -5)return plantedFrame([start,'loosen','liftLower','liftRelax','liftReset'],age,start)
  if(hit.kind==='block')return plantedFrame([start,'returnFlat','returnUp','square'],age,start)
  if((hit.height<32||start==='liftFlat'||start==='liftGrip')&&hit.kind!=='serve'){
    // A low save replaces the moment of contact only. Continue upwards.
    if(age<1/60)return start
    return sample(lift,1,liftTicks,age*60+(hit.height>=32?2:hit.height>22?1:0))
  }
  if(hit.kind==='serve'||start==='serve')return plantedFrame([start,'liftFlat','liftUp','liftHold','liftRelease','liftLower','liftRelax','liftReset'],age,'liftHold')
  if(hit.height<47)return plantedFrame([start,'swingDown','downArc','guideGrip','returnFlat','liftGrip','returnUp','square'],age,'downArc')
  const index=forehand.indexOf(start)
  const first=Math.max(0,index)
  const pose=plantedFrame(forehand,age,'finishTurn',first)
  return pose===forehand[first]?start:pose
}

function follow(age:number,height:number,vy:number,start:Frame):Frame{
  if(age<swing[1])return start
  if(age<.17){
    // A lower contact joins the forward arc without rewinding to the apex.
    const skip=start==='driveKnee'?2:start==='swing'||start==='switchKnees'?1:0
    return sample(smash,22+skip,swing.slice(0,swing.length-skip),age)
  }
  return vy>=0||height>34?'tuck':height>15?'descend':'toe'
}

// The ankles pass each other on drawings 5 and 13.
export function leadingBoot(phase:number){
  return phase<24||phase>=72?'right':'left'
}

function changeStep({travel,phase,stopAge}:RunEdge):Frame|undefined{
  if(stopAge===undefined){
    if(travel>=20)return
    if(phase<20)return actions.steps[Math.floor(phase/4)]
    if(phase>84)return actions.steps[5+Math.floor((96-phase)/4)]
    return
  }
  // Skip the deep catch on a tap. The first stop pose follows the
  // leading boot, including when cycling backwards through the strip.
  const age=stopAge+(travel<8?.06:travel<12?.032:0)
  const right=leadingBoot(phase)==='right'
  if(age<.032)return right?'catchRight':'catchLeft'
  if(age<.06)return right?'gatherFeet':'plantLeft'
  return age<.1?'balance':'idle'
}

export function magicianPose(m:BodyMotion){
  const {id,feet,progress,landing,hit,height,vy}=m
  const age=hit?.age??m.age,air=height>0||landing!==undefined
  let name:Frame='idle',contact:Frame|undefined
  let x=0,y=0
  if(landing!==undefined&&(hit||age===undefined||age>=.17)){
    name=sample(smash,31,landingTimes,landing)
  }else if(air){
    if(hit){
      contact=closest(hit,hit.ahead< -5?actions.backhand:hit.height<34?low:aerial,true)
      if(hit.height<36||hit.ahead< -5||hit.kind==='block'||hit.kind==='weak'){
        name=hit.age<.042?contact:hit.age<.122?'snap':'descend'
      }else name=follow(hit.age,height,vy,contact)
    }else if(age!==undefined&&age>=0||id===14&&age===undefined){
      name=follow(age??Infinity,height,vy,'strikeHigh')
    }else if(age!==undefined&&age>=windup[0]){
      name=sample(smash,16,windup,age)
    }else{
      name=m.approach&&vy>0&&height<12
        ?sample(actions.approach,m.approach==='left'?1:5,[0,3,6,9],height)
        :sample(smash,2,ascent,height)
      // Keep the boots planted while compressing; the match supplies height.
      y=height*(1-ease(height,12,32))
    }
  }else if(hit){
    contact=groundContact(hit)
    name=groundFollow(hit,contact)
  }else if(id===10&&feet===undefined){
    name=m.approach?actions.approach[m.approach==='left'?0:4]:'load'
  }else if(id===15&&age!==undefined&&age<0){
    name=sample(lift,1,liftTicks,age*60)
  }else if(age!==undefined){
    name=age<0?sample(ground,1,groundTimes,age):plantedFrame(forehand,age,'finishTurn')
  }else if(feet!==undefined&&feet<8){
    name=(m.runEdge&&changeStep(m.runEdge))??runFrame(actions.run,feet,progress)
  }else if(id===8&&m.runEdge)name=changeStep(m.runEdge)??'idle'
  else if(id===9)name='load'
  else if(id!==8)name='guard'

  if(contact&&hit){
    const anchor=tips[contact]!
    const weight=1-ease(hit.age,.012,air?.064:.083)
    x=Math.max(-8,Math.min(8,hit.ahead-anchor.x))*weight
    if(air)y=Math.max(-6,Math.min(6,height,-hit.height-anchor.y))*weight
  }
  const tip=tips[name]
  const bat=tip&&{x:x+tip.x-tip.reach*Math.cos(tip.angle),y:y+tip.y-tip.reach*Math.sin(tip.angle),angle:tip.angle,reach:tip.reach}
  return {name,x,y,bat}
}
