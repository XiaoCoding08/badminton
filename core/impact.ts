import {LAUGH_STOP} from '../characters/naiwa/skill.ts'
import type {Event,Match} from './match.ts'

export type Strike='serve'|'clear'|'drive'|'drop'|'slice'|'block'|'smash'|'perfect'|'weak'|'floor'|'net'

// Fixed steps, independent of rendering rate. Use the resolved shot, so
// a blocked smash feels like a block and a missed swing never stops time.
const stopTicks:Record<Strike,number>={
  perfect:6,smash:4,drive:2,clear:2,drop:1,slice:1,block:1,weak:1,serve:1,floor:0,net:0
}
export const ending=(kind:Strike)=>kind==='floor'||kind==='net'
export const heavy=(kind:Strike)=>kind==='smash'||kind==='perfect'

// Read the resolved return, never just the key. A buffered smash can still
// become a weak lift, and a drop can turn into a last-second block.
export function strikeFor(e:Event,m:Match):Strike|undefined{
  const q=m.ball.quality
  switch(e){
    case 'serve':return 'serve'
    case 'clear':return q==='weak'?'weak':q==='placed'?'drive':'clear'
    case 'drop':return q==='perfect'?'block':q==='placed'?'slice':'drop'
    case 'smash':return q==='perfect'?'perfect':q==='low'?'weak':'smash'
    case 'point':
    case 'win':return m.reason==='下网'?'net':'floor'
  }
}

// Read the outgoing skill even when this shot spent the last charge.
// A low powered smash counts as weak, but still carries the extra weight.
export function contactTicks(kind:Strike,palm=false,overdrive=false,laugh=false){
  if(ending(kind))return 0
  if(laugh)return LAUGH_STOP
  return stopTicks[kind]+(palm?(heavy(kind)?2:1)+(overdrive?4:0):0)
}
