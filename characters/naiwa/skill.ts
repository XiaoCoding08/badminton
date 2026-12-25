import {FLOOR,NET,TAPE,SMASH_DECAY,REAL_STEP} from '../../core/constants.ts'
import {SMASH_LIFT} from '../../core/smash.ts'
import type {Match,Player} from '../../core/match.ts'

export const MIN_SMASH_DEPTH=48
// Replace the normal contact stop. Only the caster telegraph advances
// while the court is held, including during network replay.
export const LAUGH_STOP=Math.round(.25/REAL_STEP)
export function windUpLaugh(p:Player){
  if(p.wave)p.wave--
  if(p.cutIn)p.cutIn--
}

export const WAVE_TICKS=Math.ceil(.86/REAL_STEP)
// One slot per return type. Check the pair before adding this cast's note.
export const SMASH_NOTE=1,CLEAR_NOTE=2,DUET=SMASH_NOTE|CLEAR_NOTE
export const laughState=()=>({duetNotes:0,encore:false,freeWave:false,wave:0,waveX:0,waveY:0,waveSmash:false})

// Use the actual decelerating smash arc at the tape. A low or
// near-net laugh must give the other player time to recover.
export function laughAttack(b:{x:number,y:number},facing:number){
  const gap=(NET-b.x)*facing
  if(gap<MIN_SMASH_DEPTH||FLOOR-b.y<88)return false
  const u=-Math.log1p(gap/(gap+159)*Math.expm1(-SMASH_DECAY.normal))/SMASH_DECAY.normal
  return b.y+(FLOOR-3-b.y)*u-SMASH_LIFT.normal*u*(1-u)<=TAPE-10
}

export function canLaugh(m:Match,p:Player){
  const b=m.ball
  return p.hero==='naiwa'&&(p.encore||p.rage===100)&&!p.stun&&m.phase==='play'&&!m.pending&&
    m.last!==p.side&&!m.isReceivingServe(p)&&(NET-b.x)*p.facing>0&&b.y<FLOOR-3&&(!b.relay||b.smash)
}

export function laugh(p:Player,attack:boolean){
  p.freeWave=p.encore
  p.encore=false
  if(!p.freeWave)p.rage=0
  p.buffer=p.swing=0
  p.wave=WAVE_TICKS
  p.waveX=p.x+9*p.facing
  p.waveY=FLOOR-p.height-49
  p.waveSmash=attack
  if(p.freeWave)return false
  if(p.duetNotes===DUET){
    p.duetNotes=0
    p.encore=true
    return true
  }
  p.duetNotes|=attack?SMASH_NOTE:CLEAR_NOTE
  return false
}
