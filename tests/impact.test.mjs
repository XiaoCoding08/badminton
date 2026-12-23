import test from 'node:test'
import assert from 'node:assert/strict'
import { Match,STEP,empty } from '../core/match.ts'
import { HitStop,strikeFor } from '../client/impact.ts'
import { playStrike } from '../client/racketAudio.ts'

test('mechanical contacts and boosts have distinct short samples, court impacts stay shared',()=>{
  const ctx={
    sampleRate:48000,
    createBuffer(_,length){
      const samples=new Float32Array(length)
      return {getChannelData:()=>samples}
    },
    createBufferSource(){return {playbackRate:{},connect:node=>node,start(){ctx.played=this.buffer}}},
    createStereoPanner(){return {pan:{},connect(){}}}
  }
  function strike(kind,palm,powered=false){
    playStrike(ctx,kind,240,palm,powered)
    return ctx.played.getChannelData(0)
  }
  for(const kind of ['floor','net'])assert.equal(strike(kind,true),strike(kind,false))
  for(const kind of ['serve','clear','drive','drop','slice','block','weak','smash','perfect']){
    const contact=strike(kind,true)
    assert.notEqual(contact,strike(kind,false))
    if(['weak','smash','perfect'].includes(kind))assert.notEqual(strike(kind,true,true),contact)
    assert.equal(strike(kind,true),contact)
    assert.ok(contact.every(v=>Math.abs(v)<1))
    assert.ok(contact.slice(0,480).some(v=>Math.abs(v)>.1))
    assert.ok(contact.slice(7200).every(v=>Math.abs(v)<.02))
  }
})

test('contact pauses scale by shot, preserving partial frame time in the preview',()=>{
  for(const [kind,ticks] of Object.entries({
    serve:1,clear:2,drive:2,drop:1,block:1,slice:1,weak:1,smash:4,perfect:6,floor:0,net:0
  })){
    const stop=new HitStop()
    stop.start(kind)
    for(let i=0;i<ticks;i++)assert.ok(stop.advance(STEP)<1e-9)
    assert.ok(Math.abs(stop.age-ticks*STEP)<1e-9)
    assert.ok(Math.abs(stop.advance(STEP)-STEP)<1e-9)
    stop.start(kind)
    assert.ok(Math.abs(stop.advance((ticks+.37)*STEP)-.37*STEP)<1e-9)
  }
  const stop=new HitStop()
  stop.start('serve',0,{machine:true,palm:true})
  assert.equal(stop.advance(STEP),STEP)
  stop.start('perfect',STEP*2)
  assert.equal(stop.advance(STEP),STEP)
})

test('palm weight and powered contacts stack without affecting court impacts or late snapshots',()=>{
  const ticks=(kind,overdrive=false,age=0)=>{
    const stop=new HitStop()
    stop.start(kind,age,{palm:true,overdrive})
    return Math.round((1-stop.advance(1))/STEP)
  }
  for(const kind of ['serve','drop','slice','block','weak'])assert.equal(ticks(kind),2)
  for(const kind of ['clear','drive'])assert.equal(ticks(kind),3)
  assert.equal(ticks('smash'),6)
  assert.equal(ticks('perfect'),8)
  assert.equal(ticks('weak',true),6)
  assert.equal(ticks('smash',true),10)
  assert.equal(ticks('perfect',true),12)
  assert.equal(ticks('perfect',true,STEP),0)
  for(const kind of ['floor','net'])assert.equal(ticks(kind,true),0)
})

test('each hero and the shuttle stop together, then resume on the original trajectory',()=>{
  for(const hero of ['engineer','magician','storm']){
    const m=new Match(0,[hero,hero]),stop=new HitStop()
    for(let tick=0;tick<=109;tick++){
      m.step([tick?empty():{dir:0,shot:'clear'},{dir:0,jump:tick===75,shot:tick===109?'clear':undefined}])
    }
    const kind=strikeFor('smash',m)
    assert.equal(kind,'perfect')
    stop.start(kind,0,{palm:hero==='engineer'})
    const held=hero==='engineer'?8:6
    const before=structuredClone([m.players,m.ball])
    const inputs=[{dir:1,jump:true},empty()]
    for(let tick=0;tick<=held;tick++){
      if(stop.advance(STEP)>=STEP/2)m.step(inputs)
      if(tick<held)assert.deepEqual([m.players,m.ball],before)
    }
    assert.equal(m.ball.ticks,1)
    assert.ok(m.players[0].height>0)
    assert.notEqual(m.players[1].height,before[0][1].height)
    assert.ok(m.ball.x<before[1].x)
  }
})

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
