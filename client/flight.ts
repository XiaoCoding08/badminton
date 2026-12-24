import {STEP,REAL_STEP,RUN_SPEED,type Match,type Player} from '../core/match.ts'
import {smashSample} from '../core/smash.ts'
import type {Perspective} from './perspective.ts'

type Ball=Match['ball']
type Flight=Pick<Ball,'x'|'y'|'vx'|'vy'|'gravity'|'drag'|'path'>

// Reconstruct a point on this stroke only. Never interpolate through a contact
// or mix the outgoing velocity with an old incoming snapshot.
function past(b:Flight,duration:number,ticks:number,back:number){
  const dt=back*STEP
  const sample=b.path?smashSample(b.path,b.drag,duration,b.gravity,(ticks-back)*STEP):null
  return {
    x:b.x-b.vx*(b.drag?Math.expm1(b.drag*dt)/b.drag:dt),
    y:sample?.y??(b.y-b.vy*dt+b.gravity*dt*dt/2),
    vx:b.vx*Math.exp(b.drag*dt),vy:sample?.vy??(b.vy-b.gravity*dt)
  }
}

// Never interpolate through contact or advance a frozen shuttle.
export function renderBall(m:Match,fraction:number):Ball{
  const b=m.ball
  if(m.pending||m.phase!=='play'||!b.ticks)return b
  const back=Math.min(1,Math.max(0,1-fraction))
  return {...b,...past(b,b.duration,b.ticks,back),ticks:b.ticks-back}
}

export function flightTrail(b:Flight,clock:Ball,view:Perspective,limit=15){
  const path=[]
  for(let i=Math.min(limit,Math.ceil(clock.ticks));i>=0;i--){
    const {x,y}=past(b,clock.duration,clock.ticks,Math.min(i,clock.ticks))
    path.push({x:view.x(x),y})
  }
  return path
}

// Only limit abrupt catch-up on the remote avatar. Normal running and jumping
// pass through, and a fresh contact takes the actual racket position at once.
export class RemoteMotion{
  private x?:number
  private height=0
  sample(p:Player,dt:number,reset:boolean):Player{
    const follow=(from:number,to:number,speed:number)=>{
      const limit=speed*Math.max(STEP,dt*STEP/REAL_STEP)*2
      return from+Math.max(-limit,Math.min(limit,to-from))
    }
    if(reset||this.x===undefined||p.stun||p.knock||Math.abs(p.x-this.x)>32){
      this.x=p.x
      this.height=p.height
      return p
    }
    this.x=follow(this.x,p.x,RUN_SPEED)
    this.height=p.height?follow(this.height,p.height,277):0
    return {...p,x:this.x,height:this.height}
  }
}
