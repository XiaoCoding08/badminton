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
test('draw progress resets at each real draw and respects the cost of the next card',()=>{
  const p=player('magician')
  for(const [rage,want] of [[0,0],[33,33/34],[34,0],[66,32/33],[67,0],[99,32/33],[100,1]]){
    p.rage=rage
    deal(p,1,true)
    assert.equal(meterState(p,first,true).progress,want)
  }
  assert.equal(meterState(p,second,true).label,'O/P · 王牌')
  assert.equal(meterState(p,first,true).label,'J/K · 王牌')
  for(let n=0;n<3;n++){
    spend(p)
    assert.equal(meterState(p,first,true).progress,0)
  }
})
test('opponents can only distinguish a held card from an empty hand',()=>{
  const p=player('magician')
  let held
  for(let n=0;n<=3;n++){
    p.hand='BJN'.slice(0,n)
    p.draws=12
    p.jokers=2
    p.rage=[32,50,96,100][n]
    const v=meterState(p,null,true)
    p.hand='NNN'.slice(0,n)
    p.jokers=0
    p.rage=[0,34,67,100][n]
    assert.deepEqual(v,meterState(p,null,true))
    assert.equal(v.cards,n?'?':'')
    assert.equal(v.label,n?'手牌就绪':'抽牌中')
    if(n===1)held=v
    if(n>1)assert.deepEqual(v,held)
    assert.equal(v.jokers,0)
    assert.doesNotMatch(meterArt(v,0),/meterFill|meterTip/)
  }
})

test('all crystals stay lit until the queued black joker is spent, then reveal new progress',()=>{
  const p=player('magician')
  const view=()=>meterState(p,first,true)
  Object.assign(p,{draws:7,jokers:2,hand:'JN',rage:99,misses:4})
  assert.equal(view().jokers,2)
  p.rage=100
  deal(p,0)
  assert.deepEqual([p.hand,p.jokers,p.cutIn],['JNB',0,0])
  assert.equal(view().jokers,3)
  assert.equal(spend(p),'J')
  p.rage=100
  p.misses=4
  deal(p,0)
  assert.deepEqual([p.hand,p.jokers],['NBJ',1])
  assert.equal(view().jokers,3)
  assert.equal(spend(p),'N')
  assert.equal(view().jokers,3)
  assert.equal(spend(p),'B')
  assert.equal(view().jokers,1)
  assert.equal(view().cards,'J')
})
