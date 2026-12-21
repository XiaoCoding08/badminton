import {NET,REAL_STEP} from '../../core/constants.ts'
import type {Match,Side} from '../../core/match.ts'
import type {Skill} from '../skill.ts'

// Gameplay time is accelerated. Telegraphs and stun use wall-clock ticks.
export const WARNING = Math.round(.70 / REAL_STEP)
export const SMASH_WARNING = Math.round(.38 / REAL_STEP)
export const STUN = Math.round(.45 / REAL_STEP)
export const FLASH = Math.round(.24 / REAL_STEP)
export const RADIUS = 32
export type Zone = {target:Side,x:number,left:number,id:number,quick?:boolean,hit?:boolean}

// Advance once per charged return. Rollbacks restore this state with
// the rest of the match, so a replay cannot reroll an existing warning.
function lightningX(match:Match,facing:number){
  match.stormSeed=(Math.imul(1664525,match.stormSeed)+1013904223)>>>0
  const depth=RADIUS+Math.floor(match.stormSeed/2**32*(NET-21-2*RADIUS+1))
  return NET+facing*depth
}

export function tickStorm(match:Match){
  for(const p of match.players){
    if(p.stun)p.stun--
  }
  for(const zone of match.zones){
    if(--zone.left!==0)continue
    const target=match.players[zone.target]
    zone.hit=Math.abs(target.x-zone.x)<=RADIUS
    if(zone.hit)target.stun=STUN
    match.events.push(zone.hit?'shock':'strike')
  }
  if(match.zones.length)match.zones=match.zones.filter(z=>z.left > -FLASH)
}

export const skill:Skill={
  onReturn(match,p,smash){
    const target=(1-p.side) as Side
    const x=lightningX(match,p.facing)
    match.zones.push({target,x,left:smash?SMASH_WARNING:WARNING,id:match.rally,quick:smash})
  }
}
