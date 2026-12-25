import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {createServer} from 'node:http'
import {setTimeout as sleep} from 'node:timers/promises'
import {createRequire} from 'node:module'
import {Link} from '../network/link.ts'
import {OnlineMatch} from '../network/online.ts'
const requireSocket=createRequire(new URL('../server/server.cjs',import.meta.url))
const {attach}=requireSocket(process.env.BUNDLE||'./server.cjs')
const {WebSocket}=requireSocket('ws')
async function setup(t,delay){
  const server=createServer()
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const origin='http://127.0.0.1:'+server.address().port
  const sockets=attach(server,delay)
  const old=globalThis.WebSocket
  globalThis.WebSocket=class extends WebSocket{
    constructor(url,protocol){super(url,protocol,{origin})}
  }
  t.after(()=>{globalThis.WebSocket=old;for(const ws of sockets.clients)ws.terminate();server.close()})
  function player(pin=''){
    const p={messages:[],stats:[]}
    const link=p.link=new Link({
      waiting:id=>p.pin=id,connected:()=>p.ready=true,lost:s=>p.error=s,
      stats:s=>p.stats=s,message:m=>{p.messages.push(m);p.match?.receive(m)}
    })
    t.after(()=>link.close())
    link.start(pin,origin)
    return p
  }
  return {player,origin}
}
async function wait(check){
  for(let n=0;n<120;n++){if(check())return;await sleep(10)}
  assert.fail('timeout '+String(check))
}
test('two clients pair, pick, exchange ping, input and authoritative state, rematch and leave',async t=>{
  const {player}=await setup(t)
  const h=player()
  await wait(()=>h.pin)
  assert.match(h.pin,/^\d{6}$/)
  const g=player(h.pin)
  await wait(()=>h.ready&&g.ready&&h.stats.length&&g.stats.length)
  const third=player(h.pin)
  await wait(()=>third.error)
  assert.match(third.error,/已满/)
  assert.equal(h.link.stormSeed(0),g.link.stormSeed(0))
  for(const p of [h,g]){
    p.link.send({type:'preview',game:0,choice:{hero:'storm'}})
    p.link.send({type:'pick',game:0,choice:{hero:'storm'}})
    p.link.send({type:'assetsReady',game:0})
    p.match=new OnlineMatch(p===h?0:1,0,(pkt,r)=>p.link.send(pkt,r),['storm','storm'],p.link.stormSeed(0))
  }
  await wait(()=>g.messages.length===3&&h.messages.length===3)
  for(const p of [h,g])assert.deepEqual(p.messages[2],{type:'assetsReady',game:0})
  g.match.step({dir:-1,jump:true})
  await wait(()=>h.messages.some(m=>m.type==='input'))
  for(let i=0;i<8;i++)h.match.step({dir:0,...(i===0?{shot:'clear'}:{})})
  await wait(()=>g.messages.some(m=>m.type==='state'&&m.tick===8))
  g.match.step({dir:0})
  assert.equal(g.match.state.phase,'play')
  assert.equal(g.match.state.players[1].height>0,true)
  g.link.send({type:'rematch',game:0})
  await wait(()=>h.messages.some(m=>m.type==='rematch'))
  h.link.close()
  await wait(()=>g.error)
  assert.match(g.error,/好友已离开/)
})
test('relay echoes stay separate from peer pongs, expire and never enter the match',async t=>{
  const {player}=await setup(t)
  const h=player()
  await wait(()=>h.pin)
  const g=player(h.pin)
  for(const p of [h,g]){
    await wait(()=>p.link.diagnostics().remote!==undefined)
    const data=p.link.diagnostics()
    assert.ok(data.local>=0&&data.remote>=0&&data.bytes>0)
    assert.equal(data.snapshots,0)
    assert.equal(p.link.diagnostics(performance.now()+3100).local,undefined)
    assert.equal(p.link.diagnostics(performance.now()+3100).remote,undefined)
    assert.deepEqual(p.messages,[])
    assert.ok(p.stats.length>=1)
  }
  const match=new OnlineMatch(0,0,(packet,reliable)=>h.link.send(packet,reliable))
  for(let i=0;i<8;i++)match.step({dir:0})
  await wait(()=>g.link.diagnostics().snapshots===2)
  assert.equal(h.link.diagnostics().snapshots,2)
})
test('expired and nonexistent rooms are rejected',async t=>{
  const {player}=await setup(t,80)
  const h=player()
  await wait(()=>h.error)
  assert.match(h.error,/3 分钟/)
  const g=player(h.pin)
  await wait(()=>g.error)
  assert.match(g.error,/不存在/)
})
test('cross-origin upgrade rejected',async t=>{
  const {origin}=await setup(t)
  const ws=new WebSocket(origin.replace('http','ws')+'/play','shuttle-v19',{origin:'https://other.invalid'})
  const [e]=await once(ws,'error')
  assert.ok(e)
})
test('a stale client from the time-stop version cannot join a new match',async t=>{
  const {origin}=await setup(t)
  const ws=new WebSocket(origin.replace('http','ws')+'/play','shuttle-v1',{origin})
  const [e]=await once(ws,'error')
  assert.ok(e)
})

test('clients without the asset readiness handshake cannot join',async t=>{
  const {origin}=await setup(t)
  const ws=new WebSocket(origin.replace('http','ws')+'/play','shuttle-v2',{origin})
  const [e]=await once(ws,'error')
  assert.ok(e)
})

test('clients without synchronized contact pauses cannot join',async t=>{
  const {origin}=await setup(t)
  const ws=new WebSocket(origin.replace('http','ws')+'/play','shuttle-v3',{origin})
  const [e]=await once(ws,'error')
  assert.ok(e)
})

test('clients without thunder field state cannot join',async t=>{
  const {origin}=await setup(t)
  const ws=new WebSocket(origin.replace('http','ws')+'/play','shuttle-v4',{origin})
  const [e]=await once(ws,'error')
  assert.ok(e)
})

test('clients without the accelerated judgment smash cannot join',async t=>{
  const {origin}=await setup(t)
  const ws=new WebSocket(origin.replace('http','ws')+'/play','shuttle-v5',{origin})
  const [e]=await once(ws,'error')
  assert.ok(e)
})

test('clients without the passive cannon follow-up cannot join',async t=>{
  const {origin}=await setup(t)
  const ws=new WebSocket(origin.replace('http','ws')+'/play','shuttle-v6',{origin})
  const [e]=await once(ws,'error')
  assert.ok(e)
})

test('clients without the magician relay cannot join',async t=>{
  const {origin}=await setup(t)
  const ws=new WebSocket(origin.replace('http','ws')+'/play','shuttle-v7',{origin})
  const [e]=await once(ws,'error')
  assert.ok(e)
})

test('clients with timed joker banners cannot join a black-gold match',async t=>{
  const {origin}=await setup(t)
  const ws=new WebSocket(origin.replace('http','ws')+'/play','shuttle-v8',{origin})
  const [e]=await once(ws,'error')
  assert.ok(e)
})

test('clients using manual card selection cannot join an automatic-card match',async t=>{
  const {origin}=await setup(t)
  const ws=new WebSocket(origin.replace('http','ws')+'/play','shuttle-v9',{origin})
  const [e]=await once(ws,'error')
  assert.ok(e)
})

test('clients that hold jokers on ground K cannot join a J/K joker match',async t=>{
  const {origin}=await setup(t)
  const ws=new WebSocket(origin.replace('http','ws')+'/play','shuttle-v10',{origin})
  const [e]=await once(ws,'error')
  assert.ok(e)
})

test('clients with the old shared return charge rate cannot join',async t=>{
  const {origin}=await setup(t)
  const ws=new WebSocket(origin.replace('http','ws')+'/play','shuttle-v11',{origin})
  const [e]=await once(ws,'error')
  assert.ok(e)
})

test('clients using the old reversal penalty cannot join stacking lightning matches',async t=>{
  const {origin}=await setup(t)
  const ws=new WebSocket(origin.replace('http','ws')+'/play','shuttle-v12',{origin})
  const [e]=await once(ws,'error')
  assert.ok(e)
})

test('clients using the three-card queue cannot join single-card matches',async t=>{
  const {origin}=await setup(t)
  const ws=new WebSocket(origin.replace('http','ws')+'/play','shuttle-v13',{origin})
  const [e]=await once(ws,'error')
  assert.ok(e)
})

test('clients without the frog skill state cannot join',async t=>{
  const {origin}=await setup(t)
  const ws=new WebSocket(origin.replace('http','ws')+'/play','shuttle-v14',{origin})
  const [e]=await once(ws,'error')
  assert.ok(e)
})

for(const version of ['shuttle-v15','shuttle-v16','shuttle-v17','shuttle-v18'])test(version+' clients with older frog or pursuit rules cannot join',async t=>{
  const {origin}=await setup(t)
  const ws=new WebSocket(origin.replace('http','ws')+'/play',version,{origin})
  const [e]=await once(ws,'error')
  assert.ok(e)
})
