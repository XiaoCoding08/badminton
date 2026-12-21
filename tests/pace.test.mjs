import test from 'node:test'
import assert from 'node:assert/strict'
import { Match, empty, rallyBoost, REAL_STEP, STEP } from '../shared/match.ts'
import { OnlineMatch } from '../shared/online.ts'

test('all heroes move at 81% of base speed on both sides, including in the air and after a smash',()=>{
  for(const hero of ['storm','magician','engineer']){
    for(const height of [0,35])for(const recovery of [0,.25]){
      const m=new Match(0,[hero,hero])
      const start=m.players.map(p=>p.x)
      for(const p of m.players)Object.assign(p,{height,recovery})
      m.step([{dir:1},{dir:-1}])
      for(const p of m.players){
        const distance=(p.x-start[p.side])*p.facing
        assert.ok(Math.abs(distance-(recovery?50:202)*.81*STEP)<1e-8)
      }
    }
  }
})

test('slower movement preserves the game clock and shuttle flight',()=>{
  const m=new Match()
  m.step([{dir:0,shot:'clear'},empty()])
  const x=m.players[0].x, start=m.ball.x, speed=m.ball.vx, drag=m.ball.drag
  const ticks=Math.round(.25/REAL_STEP)
  for(let n=0;n<ticks;n++)m.step([{dir:1},empty()])
  assert.ok(Math.abs(ticks*STEP-.25*1.10)<1e-10)
  assert.ok(Math.abs(m.players[0].x-x-163.62*.25*1.10)<1e-8)
  assert.ok(Math.abs(m.ball.x-start-speed*(1-Math.exp(-drag*.25*1.10))/drag)<1e-8)
})

test('only shuttle speed increases every four shots, with identical aim and an 8% cap',()=>{
  let base
  for(const [shot,boost] of [[2,0],[4,0],[5,2],[8,2],[9,4],[12,4],[13,6],[16,6],[17,8],[40,8]]){
    const m=new Match()
    m.step([{dir:0,shot:'clear'},empty()])
    m.rally=shot-1
    Object.assign(m.ball,{x:350,y:170,vx:1,vy:1})
    m.step([{dir:1,jump:true},{dir:0,shot:'clear'}])
    assert.equal(m.rally,shot)
    assert.equal(rallyBoost(shot),boost)
    base??=m
    assert.deepEqual(m.players[0],base.players[0])
    const ratio=1+boost/100
    for(const key of ['vx','vy','drag','gravity']){
      assert.ok(Math.abs(m.ball[key]/base.ball[key]-(key==='gravity'?ratio**2:ratio))<1e-6)
    }
  }
})

test('both peers sustain a 20-shot rally at increasing speed and reset to normal next serve',()=>{
  const host=new OnlineMatch(0,0,packet=>guest.receive(structuredClone(packet)))
  const guest=new OnlineMatch(1,0,packet=>host.receive(structuredClone(packet)))
  const seen=[new Set(),new Set()]
  const input=(m,side)=>{
    const x=m.ball.quality==='placed'?56:80
    const dir=Math.sign((side?480-x:x)-m.players[side].x)
    const hit=m.rally<20 && m.last!==side && m.ball.vy>0 && m.ball.y>133
    return {dir,shot:hit?'clear':undefined}
  }
  for(let n=0;n<4400;n++){
    const g=guest.step(n?input(guest.state,1):empty())
    const h=host.step(n?input(host.state,0):{dir:0,shot:'clear'})
    for(const [i,m] of [h,g].entries()){
      if(m.phase==='play')seen[i].add(rallyBoost(m.rally))
    }
    if(h.phase==='ready'&&g.phase==='ready')break
  }
  for(const [i,m] of [host.state,guest.state].entries()){
    assert.deepEqual([...seen[i]],[0,2,4,6,8])
    assert.equal(m.best,20)
    assert.equal(m.phase,'ready')
    assert.equal(m.rally,0)
    assert.equal(m.ball.quality,'normal')
    assert.equal(rallyBoost(m.rally),0)
  }
  guest.step({dir:0,shot:'clear'})
  const next=host.step(empty())
  assert.equal(next.rally,1)
  assert.ok(Math.abs(next.ball.drag-1.12*1.08)<1e-6)
})

test('at top speed a 400 ms read still saves both shots, but a clean short drop return needs an earlier start',()=>{
  for(const [shot,wait] of [['clear',.4],['drop',.4],['drop',.35],['drop',.30]]){
    const m=new Match()
    m.step([{dir:0,shot:'clear'},empty()])
    const reaction=Math.ceil(wait/REAL_STEP)
    m.rally=16
    for(let tick=1;tick<=109;tick++){
      m.step([empty(),{dir:0,jump:tick===75,shot:tick===109?shot:undefined}])
    }
    assert.equal(m.rally,17)
    assert.equal(m.ball.quality,shot==='clear'?'perfect':'placed')
    for(let n=1;n<120&&m.rally===17&&m.phase==='play';n++){
      const advance=shot==='drop' && n>reaction && m.players[0].x<189
      const swing=shot==='drop'?88:reaction
      m.step([{dir:advance?1:0,shot:n===swing?'drop':undefined},empty()])
    }
    assert.equal(m.rally,18)
    assert.equal(m.last,0)
    if(shot==='drop'&&wait>=.35)assert.equal(m.ball.quality,'weak')
    else assert.notEqual(m.ball.quality,'weak')
  }
})
