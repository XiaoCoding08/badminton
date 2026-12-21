import test from 'node:test'
import assert from 'node:assert/strict'
import { Match, STEP, empty } from '../shared/match.ts'
import { Partner } from '../shared/partner.ts'

function practice(level='easy', first=0, random=()=>.5) {
  const m=new Match(first)
  const cpu=new Partner(level, random)
  function tick(input=empty()) {
    const response=cpu.input(m)
    assert.ok(Math.abs(response.dir)<=1)
    m.step([input,response])
  }
  function until(condition, seconds=3) {
    for(let n=0;n<seconds/STEP && !condition();n++)tick()
    assert.ok(condition(), 'timed out waiting for match transition')
  }
  return {m,tick,until}
}

test('partner waits for 1P and returns the serve to a reachable spot on easy',()=>{
  const {m,tick,until}=practice()
  for(let n=0;n<240;n++)tick()
  assert.equal(m.phase,'ready')
  tick({dir:0,shot:'clear'})
  until(()=>m.rally===2)
  assert.equal(m.players[1].shot,'lob')
  assert.ok(m.players[1].x>365)
  until(()=>m.ball.vy>0 && m.ball.y>=135)
  tick({dir:0,shot:'clear'})
  until(()=>m.rally===3)
  assert.equal(m.last,0)
})
test('2P serves automatically after a delay and stops when the game ends',()=>{
  const {m,tick,until}=practice('normal',1)
  for(let n=0;n<100;n++)tick()
  assert.equal(m.phase,'ready')
  until(()=>m.phase==='play')
  assert.equal(m.last,1)
  until(()=>m.phase==='over',40)
  for(let n=0;n<240;n++)tick()
  assert.equal(m.players[1].points,11)
})
test('challenge partner can smash or slice from the same high return',()=>{
  for(const slice of [false,true]){
    const choices=[.2,.5,.5,.5,slice ? .05 : .95]
    const {m,tick,until}=practice('hard',1,()=>choices.shift() ?? .5)
    until(()=>m.phase==='play')
    until(()=>m.ball.vy>0 && m.ball.y>=135)
    tick({dir:0,shot:'clear'})
    until(()=>m.rally===3)
    assert.ok(m.players[1].height>7)
    assert.equal(m.ball.smash,!slice)
    assert.equal(m.ball.drop,slice)
  }
})
test('an easy partner can misjudge a fast smash and lose the point',()=>{
  const {m,tick,until}=practice('easy',1,()=>.96)
  until(()=>m.phase==='play')
  for(let n=0;n<84;n++)tick()
  tick({dir:0,jump:true})
  for(let n=0;n<25;n++)tick()
  tick({dir:0,shot:'clear'})
  assert.ok(m.ball.smash)
  until(()=>m.phase==='point')
  assert.equal(m.server,0)
})
