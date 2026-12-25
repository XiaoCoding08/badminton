import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'
import {mkdtempSync,rmSync,mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {start} from '../scripts/deploy/serve.cjs'

const requireServer=createRequire(new URL('../server/server.cjs',import.meta.url))
const {WebSocket}=requireServer('ws')
const source=JSON.stringify(requireServer.resolve('./server.cjs'))
const one='1'.repeat(40),two='2'.repeat(40),three='3'.repeat(40)
async function waitFor(condition){
  for(let n=0;n<200;n++){
    if(condition())return
    await sleep(10)
  }
  assert.fail('timed out waiting for release switch')
}
function fixture(t){
  const root=mkdtempSync(join(tmpdir(),'shuttle-deploy-'))
  const build=join(root,'build'),state=join(root,'state')
  mkdirSync(state)
  const servers=[]
  t.after(async()=>{
    for(const server of servers)if(server.listening)await new Promise(done=>server.close(done))
    rmSync(root,{recursive:true,force:true})
  })
  const read=name=>existsSync(join(state,name))?readFileSync(join(state,name),'utf8').trim():''
  function publish(id,good=true){
    const out=join(build,'releases',id)
    mkdirSync(join(out,'public','assets'),{recursive:true})
    writeFileSync(join(out,'public','index.html'),good?'羽球对决 '+id:'invalid')
    writeFileSync(join(out,'server.cjs'),'exports.createServer=()=>require('+source+').createServer(__dirname+"/public")')
    writeFileSync(join(build,'ready'),id+'\n')
  }
  const exits=[]
  function launch(){
    const server=start({build,state,port:0,host:'127.0.0.1',poll:20,exit:code=>{
      exits.push(code)
      if(server.listening)server.close()
    }})
    servers.push(server)
    return server
  }
  return {read,publish,launch,exits,build,state}
}

test('publish immediately even with two active WebSocket players',{timeout:10000},async t=>{
  const {publish,read,launch,build,state}=fixture(t)
  publish(one)
  const runner=fileURLToPath(new URL('../scripts/deploy/serve.cjs',import.meta.url))
  const script='const server=require(process.argv[1]).start({...JSON.parse(process.argv[2]),port:0,host:"127.0.0.1",poll:20});server.once("listening",()=>process.send(server.address().port))'
  const child=spawn(process.execPath,['-e',script,runner,JSON.stringify({build,state})],
    {stdio:['ignore','ignore','inherit','ipc']})
  t.after(()=>{if(child.exitCode===null)child.kill()})
  const [port]=await once(child,'message')
  await waitFor(()=>read('active')===one)
  const origin='http://127.0.0.1:'+port
  const connect=()=>new WebSocket(origin.replace('http','ws')+'/play','shuttle-v19',{origin})
  const host=connect()
  t.after(()=>host.terminate())
  await once(host,'open')
  host.send(JSON.stringify({type:'create'}))
  const {pin}=JSON.parse((await once(host,'message'))[0])
  const guest=connect()
  t.after(()=>guest.terminate())
  await once(guest,'open')
  guest.send(JSON.stringify({type:'join',pin}))
  await Promise.all([once(host,'message'),once(guest,'message')])
  const disconnected=Promise.all([once(host,'close'),once(guest,'close'),once(child,'exit')])
  publish(two)
  const [,,[code]]=await disconnected
  assert.equal(code,0)
  launch()
  await waitFor(()=>read('active')===two)
  assert.equal(read('previous'),one)
})

test('failed HTTP probe rolls back, with no restart loop on the same commit',async t=>{
  const {publish,read,launch,exits}=fixture(t)
  publish(one)
  launch()
  await waitFor(()=>read('active')===one)
  publish(two,false)
  await waitFor(()=>exits.length===1)
  launch()
  await waitFor(()=>exits.length===2)
  assert.deepEqual(exits,[0,1])
  const restored=launch()
  await once(restored,'listening')
  await sleep(100)
  assert.equal(read('failed'),two)
  assert.equal(read('active'),one)
  assert.deepEqual(exits,[0,1])
  assert.ok(restored.listening)
  publish(three)
  await waitFor(()=>exits.length===3)
  launch()
  await waitFor(()=>read('active')===three)
  assert.equal(read('failed'),'')
})
