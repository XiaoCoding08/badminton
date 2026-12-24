import {test} from 'node:test'
import assert from 'node:assert/strict'
import {latencyStats,payloadSize,rates} from '../network/diagnostics.ts'
import {OnlineMatch} from '../network/online.ts'

test('latency keeps the prediction median and measures jitter in arrival order',()=>{
  assert.equal(latencyStats([]),undefined)
  assert.equal(latencyStats([50]).jitter,undefined)
  const samples=[40,80,60,40]
  assert.deepEqual(latencyStats(samples),{now:40,mean:55,max:80,p95:80,median:60,jitter:80/3})
  assert.deepEqual(samples,[40,80,60,40])
  assert.equal(latencyStats(Array.from({length:60},(_,i)=>i+1)).p95,57)
})

test('traffic uses UTF-8 bytes and actual time between samples',()=>{
  assert.equal(payloadSize('abc'),3)
  assert.equal(payloadSize('落地!'),7)
  const start={at:100,bytes:25,snapshots:56,rewinds:7}
  const end={at:2100,bytes:100025,snapshots:126,rewinds:12}
  assert.deepEqual(rates(start,end),{kbps:400,hz:35,rollbacks:2.5})
  assert.equal(rates({...start,rewinds:undefined},end).rollbacks,undefined)
  assert.equal(rates(start,start),undefined)
})

test('one late batch counts as one host rewind, not replay steps or guest predictions',()=>{
  const idle={dir:0}
  const guest=new OnlineMatch(1,0,()=>{})
  const host=new OnlineMatch(0,0,p=>guest.receive(p))
  assert.equal(guest.rewinds,undefined)
  for(let i=0;i<8;i++)host.step(idle)
  assert.equal(guest.rewinds,0)
  for(const seq of [1,2])host.receive({type:'input',game:0,round:0,seq,tick:seq+1,input:idle})
  host.step(idle)
  guest.step(idle)
  assert.equal(host.rewinds,1)
  assert.equal(guest.rewinds,1)
  assert.ok(!('rewinds' in host.state))
  assert.ok(!('rewinds' in guest.state))
})
