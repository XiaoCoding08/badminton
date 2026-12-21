import test from 'node:test'
import assert from 'node:assert/strict'
import { Match, STEP, FLOOR, NET, TAPE, empty } from '../shared/match.ts'

const neutral=[empty(),empty()]
const hit=(side,shot='clear')=>neutral.map((p,i)=>i===side?{dir:0,shot}:p)
function advance(m,seconds) {
  for(let n=0;n<Math.round(seconds/STEP);n++) m.step(neutral)
}
test('only server can start play, jumper lands, movement stays on court',()=>{
  const m=new Match()
  m.step(hit(1))
  assert.equal(m.phase,'ready')
  m.step([{jump:true,dir:1},{dir:-1,jump:true}])
  advance(m,.34)
  assert.ok(m.players.every(p=>p.height>45))
  for(let n=0;n<150;n++)m.step([{dir:1},{dir:-1}])
  assert.ok(m.players.every(p=>p.height===0))
  assert.ok(m.players[0].x<NET && m.players[1].x>NET)
  assert.ok(m.ball.x<NET)
  m.step(hit(0))
  advance(m,1.5)
  assert.equal(m.reason,'落地')
  assert.equal(m.players[0].points,1)
})
test('buffered return works, no self-hit, eleven-point win counted once',()=>{
  const m=new Match()
  m.step(hit(0))
  advance(m,.4)
  m.step(hit(0))
  assert.equal(m.rally,1)
  advance(m,.61)
  m.step(hit(1))
  advance(m,.15)
  assert.equal(m.rally,2)
  advance(m,3)
  assert.equal(m.server,1)
  for(let n=1;n<11;n++){
    assert.equal(m.phase,'ready')
    m.step(hit(1))
    advance(m,3)
  }
  assert.equal(m.phase,'over')
  m.step(hit(0))
  advance(m,10)
  assert.deepEqual(m.players.map(p=>p.points),[0,11])
})
test('a jump smash is faster than a drop and travels deeper',()=>{
  for(const jump of [true,false]){
    const m=new Match()
    m.step(hit(0))
    advance(m,.7)
    m.step([empty(),{dir:0,jump}])
    advance(m,jump ? .20 : .49)
    m.step(hit(1,jump?'clear':'drop'))
    assert.ok(m.events.includes(jump?'smash':'drop'))
    assert.equal(m.ball.smash,jump)
    advance(m,.8)
    assert.equal(m.phase,jump?'point':'play')
    advance(m,.45)
    assert.equal(m.reason,'落地')
    assert.ok(Math.abs(m.ball.x-(jump?81:181))<2)
  }
})
test('two moving players can sustain a 20-shot rally',()=>{
  const m=new Match()
  m.step(hit(0))
  for(let i=0;i<4000 && m.rally<20;i++){
    const target=m.last===0?1:0
    const x=m.ball.quality==='placed'?56:80
    const input=neutral.map((_,s)=>({dir:Math.sign((s?480-x:x)-m.players[s].x)}))
    if(m.ball.vy>0 && m.ball.y>133)input[target].shot='clear'
    m.step(input)
    assert.equal(m.phase,'play')
    assert.ok(m.ball.y>=48-1e-6)
  }
  assert.equal(m.best,20)
})
test('low net shots stay on screen, net faults award one point',()=>{
  for(const offset of [1,8,16,25,39,50]){
    const m=new Match()
    m.step(hit(0))
    m.players[1].x=NET+26
    Object.assign(m.ball,{x:NET+offset,y:FLOOR-10,vx:1,vy:10})
    m.step(hit(1,'drop'))
    assert.equal(m.ball.smash,false)
    for(let i=0;i<200&&m.phase==='play';i++){
      m.step(neutral)
      assert.ok(m.ball.y>=54)
    }
    assert.equal(m.phase,'point')
    if(offset===1) {
      assert.equal(m.reason,'下网')
      assert.equal(m.server,0)
    }
  }
})
test('net blocks low crossings and lines count as in',()=>{
  const m=new Match()
  m.step(hit(0))
  Object.assign(m.ball,{x:NET-2,y:TAPE+4,vx:1100,vy:0})
  m.step(neutral)
  assert.equal(m.reason,'下网')
  assert.equal(m.server,1)
  for(const x of [20,21,459,460]){
    const n=new Match(x<NET?1:0)
    n.step(hit(n.server))
    Object.assign(n.ball,{x,y:FLOOR-3,vx:0,vy:20})
    n.step(neutral)
    assert.equal(n.reason,x===20||x===460?'出界':'落地')
  }
})
