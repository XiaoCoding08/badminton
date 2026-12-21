import test from 'node:test'
import assert from 'node:assert/strict'
import {Match,NET,empty} from '../shared/match.ts'
import {views} from '../client/perspective.ts'

for (const side of [0,1]) {
  test('online '+(side+1)+'P sees self and own score on left and D moves toward the net',()=>{
    const m=new Match(side)
    const view=views[side]
    const player=m.players[side]
    const self=view.player(player)
    assert.equal(self.x,115)
    assert.equal(self.facing,1)
    assert.equal(view.player(m.players[1-side]).facing,-1)
    assert.equal(view.x(m.ball.x),163)
    assert.equal(view.order(m.players)[0].side,side)
    const inputs=[empty(),empty()]
    inputs[side]={dir:view.direction(1),shot:'clear'}
    m.step(inputs)
    const x=view.player(player).x
    assert.ok(x>115 && x<NET)
    assert.ok(view.direction(m.ball.vx)>0)
    inputs[side]={dir:view.direction(-1)}
    m.step(inputs)
    assert.ok(view.player(player).x<x)
    for(let i=0;i<180;i++)m.step([empty(),empty()])
    assert.deepEqual(view.order(m.players).map(p=>p.points),[1,0])
    assert.ok(view.x(m.ball.x)>NET)
    assert.equal(m.players[0].side,0)
    assert.equal(m.players[1].side,1)
  })
}
