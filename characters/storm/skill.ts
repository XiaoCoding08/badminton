import {REAL_STEP} from '../../core/constants.ts'
import type {Match,Player,Side} from '../../core/match.ts'
import type {Skill} from '../skill.ts'

export const FIELD = Math.round(8 / REAL_STEP)
export const WARNING = Math.round(.55 / REAL_STEP)
export const MAGNET = Math.round(5 / REAL_STEP)
export const TURN = Math.round(.30 / REAL_STEP)
export const FLASH = Math.round(.24 / REAL_STEP)
export const JUDGMENT_SPEED = 1.2
export const RADIUS = 32, JUDGMENT_RADIUS = 44
export type Zone = {target:Side,x:number,left:number,id:number,radius:number,hit?:boolean}

// Flat fields keep rollback snapshots independent. Only the emperor can own
// a field, but any defender can be magnetized, including another emperor.
export const stormState=()=>({
  field:0, judgmentReady:false, lastLane:0, magnet:0, magnetDir:0, turnSlow:0
})

export function thunderGain(p:Player,depth:number,perfect:boolean){
  if(p.field)return 0
  const lane=depth<=80?-1:depth>=160?1:0
  const change=lane*p.lastLane===-1
  p.lastLane=lane
  return 6+(change?6:0)+(perfect?4:0)
}

export function startField(p:Player){
  p.field=FIELD
  p.judgmentReady=true
  p.lastLane=0
}

export function tickStorm(match:Match){
  for(const p of match.players){
    if(p.field&&--p.field===0)p.judgmentReady=false
    if(p.magnet&&--p.magnet===0)p.magnetDir=0
    if(p.turnSlow)p.turnSlow--
  }
  for(const zone of match.zones){
    if(--zone.left!==0)continue
    const target=match.players[zone.target]
    zone.hit=Math.abs(target.x-zone.x)<=zone.radius
    if(zone.hit&&!target.turnSlow){
      if(!target.magnet)target.magnetDir=Math.sign(target.run)
      target.magnet=MAGNET
    }
    match.events.push(zone.hit?'shock':'strike')
  }
  if(match.zones.length)match.zones=match.zones.filter(z=>z.left > -FLASH)
}

export function turnFactor(p:Player){
  if(p.magnet&&p.run){
    const dir=Math.sign(p.run)
    if(!p.magnetDir)p.magnetDir=dir
    else if(dir!==p.magnetDir){
      p.magnet=p.magnetDir=0
      p.turnSlow=TURN
    }
  }
  return p.turnSlow ? .4 : 1
}

export const skill:Skill={
  onReturn(match,p,perfect){
    const target=(1-p.side) as Side
    const judgment=perfect&&p.judgmentReady
    if(judgment)p.judgmentReady=false
    match.zones.push({target,x:match.players[target].x,left:WARNING,id:match.rally,
      radius:judgment?JUDGMENT_RADIUS:RADIUS})
    return judgment
  }
}
