import type {Swing} from '../../client/impact.ts'

import {ease,jumpPhase,mix,type Jump} from './jump.ts'

export function overheadHit(hit:Swing){
  return hit.ahead>=-5 && hit.height>=36 &&
    hit.kind!=='serve' && hit.kind!=='block' && hit.kind!=='weak'
}

export function overheadAge({hit,turnTime,freeSwing}:{hit?:Swing,turnTime?:number,freeSwing?:number}){
  if(hit)return overheadHit(hit)?hit.age:undefined
  return turnTime??(freeSwing!==undefined?.21-.35*freeSwing/.27:undefined)
}

// Side projection of a right-handed forehand. Time zero is real contact.
// The pelvis starts the uncoil, then the shoulder line overtakes it.
type Target=Pick<Swing,'kind'|'ahead'|'height'>
function trunk(t:number,belt:number,hit?:Target,jump?:Jump){
  const soft=hit?.kind==='slice'||hit?.kind==='drop'
  const power=hit?.kind==='perfect'||hit?.kind==='smash'
  const load=ease(t,jump?-.34:-.23,-.13)
  const recover=jump?.landing!==undefined?ease(jump.landing,.015,.235):
    jump?0:ease(t,.123,.21)
  const drive=ease(t,-.132,.005)
  const turn=ease(t,-.084,.036)
  // The seam between front and back wraps around the belt first.
  // Continue rotating through contact, while the head still tracks the hit.
  const waistTurn=soft?0:ease(t,-.042,.074)*(1-recover)
  const back=soft?0:ease(t,-.006,.098)*(1-recover)
  const hips=mix(-.25-.62*load,soft?.42:.83,drive)*(1-recover)+.46*waistTurn
  // The eyes stay on the shuttle at impact. The chin follows the
  // striking shoulder inwards a little later, above the tucked arm.
  const turnIn=soft?0:ease(t,.018,.109)*(1-recover)
  const shoulders=mix(-.23-.92*load,soft?.58:1.2,turn)*(1-recover)+.33*back
  const phase=jump&&jumpPhase(jump,t)
  // Fold over the advancing knee. Shift toward the rear foot before
  // touchdown, then carry the weight through the knees on the rebound.
  const transfer=phase?phase.kick*back:0
  const settle=phase?transfer*(.45*phase.release+.55*phase.descent):0
  const absorb=phase?.absorb??0
  const hipX=2.6*Math.sin(hips)-2.35*waistTurn-2.3*settle+1.75*absorb
  const arch=jump?.32:.20
  const lean=(-arch*load+(power?.77:soft?.32:.48)*ease(t,-.065,.082))*(1-recover)
    +.10*back+.15*transfer-.29*settle+.19*absorb
  const chestX=hipX+11*Math.sin(lean)
  // In profile the upper arm sweeps across the cheek, then the
  // shoulder comes forward as the elbow drops below the chin.
  const lift=(ease(t,-.075,-.015)-ease(t,.04,.093))*(1-recover)
  const shoulderX=chestX+(6.5-3.4*lift)*Math.sin(shoulders)
  const shoulderY=-belt-9.2-1.6*Math.sin(shoulders)+2*recover-1.6*lift+1.8*back*(1-lift)
  const freeX=chestX-6.5*Math.sin(shoulders)-4.8*back
  const pull=ease(t,-.105,.042)
  const point=jump?mix(1.05,-.92+.38*load,ease(t,-.34,-.205)):-.17-.48*load
  const freeAngle=mix(mix(point,jump?2.16:2.96,pull),1.1,recover)-.27*back
  const freeBend=(jump?.34+1.35*pull*(1-recover):.42)+.66*back
  return {hipX,hips,shoulders,lean,chestX,shoulderX,shoulderY,freeX,freeAngle,freeBend,recover,load,turnIn,waistTurn,back}
}

export function overhead(t:number,belt:number,hit?:Target,jump?:Jump,maxSpread=.83){
  const pose=trunk(t,belt,hit,jump)
  const {shoulderX,shoulderY,load,recover}=pose
  const soft=hit?.kind==='slice'||hit?.kind==='drop'
  const contact=trunk(0,belt,hit,jump)
  // Aim from the advancing shoulder. Keep the hand and strings on one
  // chain, including when contact is close above the player's head.
  const dx=(hit?.ahead??24)-contact.shoulderX,dy=-(hit?.height??54)-contact.shoulderY
  const distance=Math.hypot(dx,dy)
  const aim=Math.min(-.10,Math.max(-2.27,Math.atan2(Math.min(-1,dy),dx)))
  const extend=ease(t,jump?-.048:-.054,0)
  const follow=ease(t,.004,soft?.102:.112)
  // For a lower contact in front, keep the elbow up and tip the racket
  // forward. The two equal projected lengths meet on the aim line.
  const spread=jump?Math.min(maxSpread,Math.max(0,aim+1.75),Math.acos(Math.min(1,distance/28))):0
  const reach=spread?Math.max(6,distance/(2*Math.cos(spread))):
    Math.min(23,Math.max(10,distance*.49,distance-18))
  const length=spread?reach:Math.min(18,Math.max(6,distance-reach))
  // Lead with the elbow. The forearm folds while the racket drops
  // behind the head, then the strings accelerate last into contact.
  const lead=ease(t,-.102,-.029)
  // Raise the racket out of the crouch as the legs push off.
  const rise=ease(t,-.34,-.21)
  const arm=mix(jump?mix(-4.16,-3.57+.43*load,rise):-4.12+1.19*load,-1.06,lead)
  const forearm=jump?mix(-.27,-1.13-.36*load,rise)-1.22*lead:-.81-.72*load
  const settle=jump?ease(t,.112,.30):0
  const finishUpper=soft?.3:1.46+.36*settle
  const finishLower=soft?.07:2.48+.24*settle
  const upper=mix(mix(mix(arm,aim-spread,extend),finishUpper,follow),2.13,recover)
  const fold=soft?follow:ease(t,.048,.112)
  const swingLower=mix(mix(forearm,aim-spread,extend),finishUpper,follow)
    +(finishLower-finishUpper)*fold
  // Keep the two links extended past the face. Only foreshorten them
  // when turning into depth, or when aiming at a close contact.
  const half=mix(mix(8.6,length/2,extend),soft?8.4:8.9,soft?follow:ease(t,0,.052))
    -(soft?0:1.2*fold)
  const upperLength=half*(1-.23*pose.turnIn*fold)
  const elbowX=shoulderX+upperLength*Math.cos(upper),elbowY=shoulderY+upperLength*Math.sin(upper)
  // The forearm and shaft point into the screen on the way to the
  // left hip. During recovery they come forward out of depth.
  const cross=soft?0:ease(t,.036,.106)
  const reset=soft?recover:ease(recover,.15,.95)
  const endOn=cross*Math.sin(Math.PI*reset)
  const foreLength=half*(1-.20*cross*(1-recover)-.28*endOn)
  const lower=mix(swingLower,-.25,recover)
  const wristX=elbowX+foreLength*Math.cos(lower),wristY=elbowY+foreLength*Math.sin(lower)
  const snap=ease(t,jump?-.031:-.034,0)
  const cocked=jump?mix(-.48,-1.35-.88*load,rise)-1.94*lead:-1-.97*load-.96*lead
  const finish=soft?.4:2.78+.19*settle
  const angle=mix(mix(mix(cocked,aim+spread,snap),finish,follow),-.65,reset)
  const depth=Math.min(1,cross*(1-reset)+.5*endOn)
  const tucked=cross>.56 && reset<.5
  const behind=tucked || (!!jump&&t<0&&angle< -Math.PI)
  const shaft=mix(mix(15,reach,extend),15,follow)*Math.cos(.88*depth+.4*endOn)
  const bat={x:wristX,y:wristY,angle,reach:shaft,behind,depth}
  return {...pose,jump,t,elbowX,elbowY,upper,lower,upperLength,foreLength,tucked,bat}
}

export type Overhead=ReturnType<typeof overhead>
