import test from 'node:test'
import assert from 'node:assert/strict'
import { Match, NET, REAL_STEP, empty } from '../shared/match.ts'

function reply(shot,side=1,at=128) {
  const m=new Match(1-side)
  for(let tick=0;tick<=at;tick++){
    const inputs=[empty(),empty()]
    if(!tick)inputs[1-side].shot='clear'
    if(tick===at)inputs[side].shot=shot
    m.step(inputs)
  }
  assert.equal(m.last,side)
  assert.equal(m.rally,2)
  return m
}

function land(m){
  let ticks=0
  while(m.phase==='play'&&ticks<200){
    m.step([empty(),empty()])
    ticks++
  }
  assert.equal(m.reason,'落地')
  assert.equal(m.players[m.last].points,1)
  return ticks
}

test('taking a serve early attacks either corner, mirrored for both players',()=>{
  for(const side of [0,1])for(const shot of ['clear','drop']){
    const early=reply(shot,side), late=reply(shot,side,139)
    assert.equal(early.ball.quality,'placed')
    assert.equal(late.ball.quality,'normal')
    const earlyTime=land(early), lateTime=land(late)
    if(shot==='clear')assert.ok(earlyTime>=156 && lateTime>=150)
    else assert.ok(earlyTime<lateTime)
    const depth=m=>(m.ball.x-NET)*m.players[side].facing
    assert.ok(Math.abs(depth(early)-(shot==='clear'?208:26))<1)
    assert.ok(Math.abs(depth(late)-(shot==='clear'?182:59))<1)
  }
})

test('deep clears hang high above the net and stay clear of the scoreboard',()=>{
  for(const at of [128,139]){
    const m=reply('clear',1,at)
    let top=Infinity, aboveNet=false
    for(let n=0;n<200 && m.phase==='play';n++){
      const prev=m.ball.x
      m.step([empty(),empty()])
      top=Math.min(top,m.ball.y)
      if(prev>NET && m.ball.x<=NET)aboveNet=m.ball.y<70
    }
    assert.ok(aboveNet)
    assert.ok(Math.abs(top-(at===128?48:53))<.1)
  }
})

test('a player near the net can read a clear for 400 ms then retreat and return it',()=>{
  const m=reply('clear')
  m.players[0].x=200
  for(let n=1;n<=169 && m.rally===2;n++){
    const dir=n>Math.ceil(.4/REAL_STEP) && m.players[0].x>44 ? -1 : 0
    m.step([{dir,shot:n===150?'clear':undefined},empty()])
  }
  assert.equal(m.rally,3)
  assert.equal(m.last,0)
  assert.notEqual(m.ball.quality,'weak')
})

test('a quick drop still punishes a player camping at the baseline',()=>{
  for(const centered of [false,true])for(const wait of [40,47,50]){
    const m=reply('drop')
    const p=m.players[0]
    p.x=centered?115:50
    for(let n=1;n<130 && m.phase==='play' && m.rally===2;n++){
      const dir=n>wait && p.x<188 ? 1 : 0
      m.step([{dir,shot:n===90?'clear':undefined},empty()])
    }
    if(centered){
      assert.equal(m.rally,3)
      assert.equal(m.ball.quality,wait===40?'normal':'weak')
    }else assert.equal(m.players[1].points,1)
  }
})

test('an early buffered defensive swing cannot produce a precision block or attacking clear',()=>{
  for(const shot of ['clear','drop']){
    const m=new Match()
    for(let n=0;n<=109;n++){
      m.step([{dir:0,shot:n===0?'clear':undefined},{dir:0,jump:n===75,shot:n===109?'clear':undefined}])
    }
    assert.ok(m.ball.smash)
    for(let n=1;n<=55&&m.rally===2;n++)m.step([{dir:0,shot:n===38?shot:undefined},empty()])
    assert.equal(m.rally,3)
    assert.equal(m.ball.quality,'normal')
    assert.equal(m.ball.drop,shot==='drop')
  }
})
