import {FLOOR,NET,STEP,JUMP_GRAVITY} from '../../core/constants.ts'
import type {Match,Player} from '../../core/match.ts'

// A full meter reserves a draw, never a second card.
export const DRAW_COST=34
export const deckState=()=>({hand:'',draws:0,misses:0,jokers:0})
export const isJoker=(card:string)=>card==='J'||card==='B'

export function deal(p:Player,seed:number,practiceFirst=false){
  if(p.hand||p.rage<DRAW_COST)return
  p.rage=0
  // A draw depends only on the match seed, side and draw number.
  let x=(seed+Math.imul(2*++p.draws+p.side,0x9e3779b9))>>>0
  x=Math.imul(x^(x>>>16),0x7feb352d)
  x=Math.imul(x^(x>>>15),0x846ca68b)
  const joker=(practiceFirst&&p.draws===1)||p.misses===4||((x^(x>>>16))>>>0)<.2*2**32
  p.misses=joker?0:p.misses+1
  if(joker)p.jokers=(p.jokers+1)%3
  p.hand=!joker?'N':p.jokers?'J':'B'
}

export function spend(p:Player){
  // Even an aerial clear that clips the edge and becomes a weak lift keeps its card.
  const card=p.hand
  if(!card)return
  if(p.height>0&&(p.shot==='clear'||isJoker(card)))return
  p.hand=''
  return card
}

export const RELAY_TICKS=66
export const relayBonus=(blackGold:boolean)=>blackGold?30:10
export const RELAY_Y=FLOOR-127
export const WARP_TICK=30
// Match the strikeHigh drawing, without loading sprite data in the simulation.
export const WARP_REACH={ahead:17,height:62.5}

export function warpX(b:Match['ball'],facing:number){
  const remaining=(RELAY_TICKS-b.ticks)*STEP
  const contact=b.x-b.vx*Math.expm1(-b.drag*remaining)/b.drag
  return contact-facing*WARP_REACH.ahead
}

// Called before this step's ball integration. Relocate only once, while
// hidden, then rise to the apex with the same gravity as a normal jump.
export function warp(b:Match['ball'],p:Player){
  const next=b.ticks+1
  if(next<WARP_TICK)return
  if(next===WARP_TICK)p.x=warpX(b,p.facing)
  const time=(RELAY_TICKS-next)*STEP
  p.vy=JUMP_GRAVITY*time
  p.height=FLOOR-RELAY_Y-WARP_REACH.height-p.vy*time/2
}

// Lift towards a fixed contact point on the hitter's court.
export function toss(b:Match['ball'],p:Player,blackGold:boolean){
  p.height=p.vy=p.recovery=0
  const duration=RELAY_TICKS*STEP
  const x=NET-p.facing*Math.max(23,Math.min(189,(NET-p.x)*p.facing-39))
  const drag=1.2
  const gravity=2*(b.y-RELAY_Y)/duration**2
  Object.assign(b,{relay:true,blackGold,smash:false,drop:false,defence:null,quality:'normal',
    ticks:0,path:null,duration,drag,gravity,vy:-gravity*duration,
    vx:(x-b.x)*drag/-Math.expm1(-drag*duration)})
}
