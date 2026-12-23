import type {Match,Player} from '../core/match.ts'

// Skills mutate only match state so the same input can be replayed on rollback.
export type Skill = {
  speed?: number
  decoys?: {
    opacity:(ball:Match['ball'])=>number
    positions:(ball:Match['ball'])=>Array<{landing:number}>
  }
  onReceive?: (player:Player, smash:boolean)=>void
  // Returns true only when this contact earns a highlight.
  onReturn?: (match:Match, player:Player, perfectSmash:boolean)=>boolean
}
