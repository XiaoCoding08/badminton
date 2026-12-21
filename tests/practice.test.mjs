import test from 'node:test'
import assert from 'node:assert/strict'
import {Practice,feeds,speeds} from '../shared/practice.ts'
import {empty,NET,TAPE} from '../shared/match.ts'

const lineup=['magician','storm']
const drill=(feed='clear',speed='normal')=>new Practice(lineup,{feed,speed})
function until(m,condition,input=empty()){
  for(let i=0;i<500;i++){
    if(condition())return
    m.step([input,empty()])
  }
  assert.fail('Timed out waiting for a feed or return')
}
const serve=m=>until(m,()=>m.phase==='play')
const finish=m=>until(m,()=>m.phase==='ready')

for(const feed of Object.keys(feeds).filter(f=>f!=='random')){
  test('machine '+feed+' clears the tape and changes speed without moving the target',()=>{
    let previous=Infinity
    for(const speed of Object.keys(speeds)){
      const m=drill(feed,speed)
      serve(m)
      assert.deepEqual(m.events,['serve'])
      assert.equal(m.ball.smash,feed==='smash')
      assert.equal(m.ball.drop,feed==='drop')
      assert.ok(m.ball.duration<previous)
      previous=m.ball.duration
      until(m,()=>m.ball.x<NET)
      assert.ok(m.ball.y<TAPE-3)
      finish(m)
      assert.ok(Math.abs(m.ball.x-m.profile.target)<.1)
      assert.equal(m.result,'漏接')
      assert.equal(m.total,1)
    }
  })
}

test('practice keeps feeding and preserves footwork past 11 misses, with no powers or opponent input',()=>{
  const m=drill('random')
  const p=m.players[0]
  for(let i=0;i<20;i++)m.step([{dir:-1,ultimate:true},{dir:1,shot:'clear'}])
  assert.equal(m.phase,'ready')
  assert.ok(p.x<100)
  const start=p.x
  for(let i=1;i<=20;i++){
    serve(m)
    assert.ok(['clear','drop','smash'].includes(m.feed))
    assert.equal(m.last,1)
    finish(m)
    assert.equal(m.total,i)
    assert.equal(m.good,0)
    assert.equal(m.players[0].x,start)
    assert.deepEqual(m.players.map(p=>[p.points,p.rage,p.charges]),[[0,0,0],[0,0,0]])
  }
})

test('real strokes can return each feed and only a legal landing counts',()=>{
  for(const [feed,at,shot,x] of [['clear',152,'clear',115],['drop',85,'drop',181],['smash',65,'drop',115]]){
    const m=drill(feed)
    m.players[0].x=x
    serve(m)
    until(m,()=>m.ball.ticks===at)
    m.step([{dir:0,shot},empty()])
    assert.equal(m.last,0)
    assert.equal(m.total,0)
    finish(m)
    assert.equal(m.result,'回球成功')
    assert.deepEqual([m.good,m.total,m.streak,m.record],[1,1,1,1])
  }
})

test('a high feed supports a perfect jump smash, repeated hits and streak resets after a miss',()=>{
  const m=drill()
  for(let i=1;i<=2;i++){
    serve(m)
    until(m,()=>m.ball.ticks===85)
    m.step([{dir:0,jump:true},empty()])
    until(m,()=>m.ball.ticks===127)
    m.step([{dir:0,shot:'clear'},empty()])
    assert.equal(m.ball.smash,true)
    assert.equal(m.ball.quality,'perfect')
    finish(m)
    assert.deepEqual([m.good,m.total,m.streak,m.record],[i,i,i,i])
  }
  serve(m)
  finish(m)
  assert.deepEqual([m.good,m.total,m.streak,m.record],[2,3,0,2])
})

test('controls affect the next launch only, including changes during reload',()=>{
  const m=drill()
  serve(m)
  const original=structuredClone(m.ball)
  m.configure({feed:'drop',speed:'slow'})
  assert.deepEqual(m.ball,original)
  assert.equal(m.feed,'clear')
  finish(m)
  assert.equal(m.feed,'drop')
  m.configure({feed:'smash',speed:'fast'})
  serve(m)
  assert.ok(m.ball.smash&&m.ball.duration<.67)
  assert.equal(m.total,1)
})

test('hitting the net or sending a return long breaks the streak',()=>{
  for(const [x,y,reason] of [[NET-1,176,'下网'],[461,202.8,'出界']]){
    const m=drill()
    serve(m)
    until(m,()=>m.ball.ticks===152)
    m.step([{dir:0,shot:'clear'},empty()])
    assert.equal(m.last,0)
    Object.assign(m.ball,{x,y,vy:140,vx:220})
    finish(m)
    assert.equal(m.result,reason)
    assert.deepEqual([m.good,m.total,m.streak],[0,1,0])
  }
})
