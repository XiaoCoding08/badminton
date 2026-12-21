import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../shared/match.ts'
import { strikeFor } from '../client/impact.ts'

test('impact sound and animation follow contact quality, including blocks and failed jump attacks',()=>{
  const match=new Match()
  for(const [event,quality,expected] of [
    ['serve','normal','serve'],['clear','normal','clear'],['clear','placed','drive'],
    ['clear','weak','weak'],['smash','low','weak'],['smash','normal','smash'],
    ['smash','perfect','perfect'],['drop','normal','drop'],['drop','placed','slice'],
    ['drop','perfect','block'],['miss','normal',undefined],['jump','normal',undefined],
    ['strike','normal',undefined],['charged','perfect',undefined]
  ]){
    match.ball.quality=quality
    assert.equal(strikeFor(event,match),expected)
  }
})

test('a winning smash resolves as a floor or tape contact without a second racket strike',()=>{
  const match=new Match()
  match.ball.quality='perfect'
  for(const e of ['point','win']){
    match.reason='落地'
    assert.equal(strikeFor(e,match),'floor')
    match.reason='下网'
    assert.equal(strikeFor(e,match),'net')
  }
})
