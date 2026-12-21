import {REAL_STEP} from '../../core/constants.ts'
import type {Player} from '../../core/match.ts'
import type {Skill} from '../skill.ts'

export const OVERDRIVE = {speedBonus:20, push:48, slowPercent:40, slowSeconds:1.6} as const
export const KNOCK = Math.round(.18 / REAL_STEP)
export const SLOW = Math.round(OVERDRIVE.slowSeconds / REAL_STEP)
const SLOW_FACTOR = 1-OVERDRIVE.slowPercent/100
const SMASH_BOOST = 1+OVERDRIVE.speedBonus/100

export const skill:Skill={
  smashOnly:true,
  speed:SMASH_BOOST,
  onReceive(p,smash){
    if(!smash)return
    p.knock=KNOCK
    p.slow=SLOW
  }
}

export function applyKnockback(p:Player,baseSpeed:number){
  const speed=baseSpeed*(p.slow?SLOW_FACTOR:1)
  // Differences of consecutive squares sum to the full push distance.
  // Keep steering active so a defender can lean into the impact.
  const recoil = p.knock ? -p.facing*OVERDRIVE.push*(2*p.knock-1)/(KNOCK*KNOCK) : 0
  if(p.knock)p.knock--
  if(p.slow)p.slow--
  return {speed,recoil}
}
