import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../core/match.ts'
import {FIELD,startField} from '../characters/storm/skill.ts'
import {deal,spend} from '../characters/magician/cards.ts'
import {meterState} from '../client/meters.ts'
import {meterArt} from '../client/meterArt.ts'

const first=['A','D','W','J','K','L'],second=['←','→','↑','O','P','I']
const player=hero=>new Match(0,[hero,hero],1).players[1]
test('charging captions show rounded percentages of each bar, without changing fill precision',()=>{
  for(const [hero,label,limit] of [['storm','天威',100],['engineer','充能',100],['magician','抽牌',34]]){
    const p=player(hero)
    for(const amount of [0,limit/2,24,limit-1]){
      p.rage=amount
      const v=meterState(p,first,true)
      assert.equal(v.label,label+' '+Math.round(100*amount/limit)+'%')
      assert.equal(v.progress,amount/limit)
    }
  }
})
test('storm: local controls are independent of the player number and the field uses its own clock',()=>{
  const p=player('storm')
  p.rage=68
  assert.equal(meterState(p,first,true).progress,.68)
  p.rage=100
  assert.equal(meterState(p,first,false).label,'天威已满')
  assert.equal(meterState(p,first,true).label,'L 开启雷场')
  assert.equal(meterState(p,second,true).label,'I 开启雷场')
  assert.equal(meterState(p,null,true).label,'天威已满')
  p.rage=0
  startField(p)
  assert.equal(meterState(p,first,true).mode,'field')
  p.field=FIELD/2
  p.judgmentReady=false
  const v=meterState(p,first,true)
  assert.equal(v.progress,.5)
  assert.equal(v.label,'雷场 4.0s')
  assert.equal(v.mode,'spent')
  assert.equal(v.side,1)
})
test('engineer: pursuit and penalties do not overwrite the new charge',()=>{
  const p=player('engineer')
  p.rage=100
  assert.equal(meterState(p,first,true).label,'重炮就绪')
  p.pursuit=true
  p.rage=10
  p.slow=10
  const v=meterState(p,first,true)
  assert.equal(v.progress,.1)
  assert.equal(v.mode,'pursuit')
  assert.equal(v.warning,'减速 40%')
})
test('only a ready cannon sends a pulse to the mechanical fist',()=>{
  const p=player('engineer')
  const art=()=>meterArt(meterState(p,first,true),0)
  p.rage=99
  assert.doesNotMatch(art(),/coilPulse/)
  p.rage=100
  assert.match(art(),/coilPulse.*coilContact.*coilRelease/)
  assert.doesNotMatch(art(),/class="glide"/)
  p.rage=7
  assert.doesNotMatch(art(),/coilPulse/)
  p.pursuit=true
  assert.doesNotMatch(art(),/coilPulse/)
})
test('the bar tracks the next draw independently of the single card',()=>{
  const p=player('magician')
  for(const [rage,want] of [[0,0],[33,33/34],[34,0],[17,.5],[34,1]]){
    p.rage=rage
    deal(p,1,true)
    const view=meterState(p,first,true)
    assert.equal(view.progress,want)
    assert.equal((meterArt(view,0).match(/class="flip"/g)||[]).length,p.hand?1:0)
  }
  assert.equal(p.draws,1)
  assert.equal(meterState(p,second,true).label,'O/P · 王牌')
  assert.equal(meterState(p,first,true).label,'J/K · 王牌')
  spend(p)
  deal(p,1)
  assert.equal(meterState(p,first,true).progress,0)
})
test('opponents can only distinguish a held card from an empty hand',()=>{
  const p=player('magician')
  let held
  for(const hand of ['','N','J','B']){
    Object.assign(p,{hand,draws:12,jokers:hand==='B'?0:2,rage:hand?34:32})
    const v=meterState(p,null,true)
    Object.assign(p,{hand:hand?'N':'',jokers:0,rage:0})
    assert.deepEqual(v,meterState(p,null,true))
    assert.equal(v.cards,hand?'?':'')
    assert.equal(v.label,hand?'手牌就绪':'抽牌中')
    if(hand==='N')held=v
    if(hand)assert.deepEqual(v,held)
    assert.equal(v.jokers,0)
    assert.doesNotMatch(meterArt(v,0),/meterFill|meterTip/)
  }
})

test('all crystals stay lit until the black joker is spent, then reveal the refill',()=>{
  const p=player('magician')
  const view=()=>meterState(p,first,true)
  Object.assign(p,{draws:7,jokers:2,rage:34,misses:4})
  assert.equal(view().jokers,2)
  deal(p,0)
  assert.deepEqual([p.hand,p.jokers,p.cutIn],['B',0,0])
  assert.equal(view().jokers,3)
  p.rage=34
  p.misses=4
  deal(p,0)
  assert.deepEqual([p.hand,p.jokers,p.draws],['B',0,8])
  assert.equal(view().jokers,3)
  assert.equal(spend(p),'B')
  deal(p,0)
  assert.equal(view().jokers,1)
  assert.equal(view().cards,'J')
})
