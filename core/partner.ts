import {canLaugh,laughAttack,SMASH_NOTE} from '../characters/naiwa/skill.ts'
import { empty, FLOOR, STEP, type Input, type Match, type Shot } from './match.ts'
import {heroes} from '../characters/registry.ts'
import {isJoker} from '../characters/magician/cards.ts'

const decoys=(b:Match['ball'])=>b.skill?heroes[b.skill].ability.decoys:undefined

export const levels = {
  easy:   { reaction: .34, speed: .68, aim: 22, timing: .15, jump: 0,   drop: .22 },
  normal: { reaction: .23, speed: .82, aim: 15, timing: .10, jump: .16, drop: .35 },
  hard:   { reaction: .15, speed: 1,   aim: 10, timing: .06, jump: .38, drop: .44 }
}
export type Level = keyof typeof levels

// A new plan is made once per incoming shot. All movement, including jumps,
// uses the same input path and hit window as a keyboard player.
export class Partner {
  level: Level
  private random: () => number
  private serveWait = 1.25
  private phase = ''
  private rally = -1
  private elapsed = 0
  private target = 365
  private decoy?:number
  private reactAt = 0
  private swingAt = Infinity
  private jumpAt = Infinity
  private shot: Shot = 'clear'

  constructor(level: Level = 'easy', random = Math.random) {
    this.level = level
    this.random = random
  }

  private plan(m: Match) {
    const b = m.ball
    const cfg = levels[this.level]
    const time = b.path ? b.duration-b.ticks*STEP : (Math.sqrt(b.vy ** 2 + 2*b.gravity*(FLOOR-3-b.y)) - b.vy) / b.gravity
    const predict = (t:number) => b.x + b.vx*(1-Math.exp(-b.drag*t))/b.drag
    const deep = predict(time) > 395
    const loose = b.quality==='weak'
    const joker = isJoker(m.players[1].hand)
    const attack = !joker && (deep || loose) && !b.smash && this.random() < cfg.jump*(loose ? 2 : 1)
    const first = m.rally === 1
    const fast = b.smash && b.quality==='perfect'
    const pressure = first ? .35 : fast ? 1.7 : b.smash ? 1.45 : deep ? 1 : 1.15
    const lead = attack ? time*(loose ? .32 : .28) : fast ? .115 : b.smash ? .14 : .145
    this.reactAt = cfg.reaction * (.8 + this.random()*.4)
    this.target = predict(time-lead) + 16 + (this.random()*2-1)*cfg.aim*pressure
    this.decoy=undefined
    const ghosts=decoys(b)?.positions(b)??[]
    if(ghosts.length&&this.random()<(this.level==='easy'?.85:this.level==='normal'?.62:.38)){
      this.decoy=ghosts[0].landing+12
    }
    // Late reads and inaccurate footwork make fast returns harder to reach.
    this.swingAt = Math.max(this.reactAt, time-lead + (this.random()*1.6-.45)*cfg.timing*pressure)
    this.jumpAt = attack ? this.swingAt-.32 : Infinity
    const practice = this.level==='easy'
    // The same jump can end in a smash or a short slice. A player camping
    // deep is more likely to be drawn to the net.
    if(joker)this.shot='clear'
    else if(attack){
      const shortChance = m.players[0].x < 105 ? .65 : m.players[0].x > 140 ? .15 : .35
      this.shot = this.random() < shortChance ? 'drop' : 'clear'
    } else {
      const shortChance = b.smash && !practice ? (m.players[0].x<115 ? .85 : .55) : cfg.drop
      const drop = !first && this.random() < shortChance
      this.shot = drop ? 'drop' : practice ? 'lob' : 'clear'
    }
  }

  input(m: Match): Input {
    // Wait for the automatic smash before planning the incoming trajectory.
    if(m.phase==='play'&&m.ball.relay&&!m.ball.smash)return empty()
    if (m.phase !== this.phase || m.rally !== this.rally) {
      this.phase = m.phase
      this.rally = m.rally
      this.elapsed = 0
      if (m.phase==='play' && m.last===0) this.plan(m)
    }
    this.elapsed += STEP
    if (m.phase==='ready' && m.server===1 && this.elapsed>=this.serveWait)
      return { dir:0, shot:'clear' }
    if (m.phase!=='play') return empty()

    const receiving = m.last===0
    if (this.elapsed < (receiving ? this.reactAt : .26)) return empty()
    // Recover a little nearer the net to cover both the fast drop and baseline.
    const target=this.decoy!==undefined&&(decoys(m.ball)?.opacity(m.ball)??0)>0?this.decoy:this.target
    const distance = (receiving ? target : 352) - m.players[1].x
    const dir = Math.abs(distance)<2 ? 0 : Math.sign(distance)*levels[this.level].speed
    const input: Input = {dir}
    const cpu=m.players[1]
    if(receiving&&!cpu.stun&&cpu.hero==='storm'&&cpu.rage===100)input.ultimate=true
    if(receiving&&canLaugh(m,cpu)){
      // Take a near-net clear when it completes the duet.
      if(cpu.duetNotes===SMASH_NOTE||laughAttack(m.ball,cpu.facing)||m.ball.smash||m.ball.vy>0&&m.ball.y>FLOOR-68)
        return {dir,ultimate:true}
    }
    // A capable partner can sidestep a telegraph, then return to the shot.
    if(this.level!=='easy'){
      const warning=m.zones.find(z=>z.target===1&&z.left>0&&z.left<52)
      if(warning && Math.abs(cpu.x-warning.x)<warning.radius+4 &&
        (!receiving || this.swingAt-this.elapsed>warning.left*STEP+.12)){
        input.dir=cpu.x>warning.x&&warning.x<420||warning.x<300?1:-1
      }
    }
    if (receiving && this.elapsed>=this.jumpAt) {
      input.jump = true
      this.jumpAt = Infinity
    }
    if (receiving && this.elapsed>=this.swingAt) {
      input.shot = this.shot
      // Read the opponent again at contact, after they have had time to move.
      if(!isJoker(cpu.hand) && this.level!=='easy' && m.rally>1 && !m.ball.smash){
        const x=m.players[0].x
        if(x<90 && this.random()<.75)input.shot='drop'
        if(x>154 && this.random()<.75)input.shot='clear'
      }
      this.swingAt = Infinity
    }
    return input
  }
}
