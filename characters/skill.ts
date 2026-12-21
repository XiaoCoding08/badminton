import type {Match,Player} from '../core/match.ts'

// Skills mutate only match state so the same input can be replayed on rollback.
export type Skill = {
  smashOnly?: boolean
  speed?: number
  decoys?: {
    opacity:(ball:Match['ball'])=>number
    positions:(ball:Match['ball'])=>Array<{landing:number}>
  }
  onReceive?: (player:Player, smash:boolean)=>void
  onReturn?: (match:Match, player:Player, smash:boolean)=>void
}
