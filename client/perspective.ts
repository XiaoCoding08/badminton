import { NET, type Side, type Player } from '../shared/match.ts'

// The match and all packets stay in 1P coordinates. A 2P browser reflects
// positions and directions at the display and keyboard boundaries only.
export class Perspective {
  readonly left: Side

  constructor(left: Side) {
    this.left = left
  }

  x(worldX:number) {
    return this.left === 1 ? 2 * NET - worldX : worldX
  }

  direction(dx:number) {
    return this.left === 1 ? -dx : dx
  }

  player(p:Player):Player {
    if(this.left === 0) return p
    return {...p, x:this.x(p.x), facing:this.direction(p.facing), run:this.direction(p.run)}
  }

  order(players:Player[]) {
    return [players[this.left], players[1-this.left]]
  }
}

export const views = [new Perspective(0), new Perspective(1)]
