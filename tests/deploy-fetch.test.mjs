import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync,spawnSync} from 'node:child_process'
import {mkdtempSync,rmSync,mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const script=fileURLToPath(new URL('../scripts/deploy/build.sh',import.meta.url))
const upstream='https://github.com/XiaoCoding08/badminton.git'
const sources=['https://gh-proxy.org/'+upstream,'https://gh-proxy.com/'+upstream,upstream]

// Real Git transports, with all three URLs mapped to isolated local fixtures.
// No test may contact a network service. Only the clock, lock and npm are stubbed.
function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'shuttle-fetch-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const bin=join(dir,'bin'),work=join(dir,'work'),log=join(dir,'requests')
  const env={...process.env,HOME:dir,FIXTURE_ROOT:dir,STATE_DIRECTORY:work,PATH:bin+':'+process.env.PATH,
    GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_NOSYSTEM:'1',GIT_ALLOW_PROTOCOL:'file',GIT_CONFIG_COUNT:'0'}
  delete env.NODE_TEST_CONTEXT
  mkdirSync(bin)
  mkdirSync(work)
  const git=(...args)=>execFileSync('git',args,{cwd:dir,env,encoding:'utf8'}).trim()
  git('init','--quiet','--initial-branch=main','origin')
  const commit=message=>{
    writeFileSync(join(dir,'origin','version'),message)
    git('-C','origin','add','version')
    git('-C','origin','-c','user.name=CI','-c','user.email=ci@example.invalid','commit','-qm',message)
    return git('-C','origin','rev-parse','HEAD')
  }
  const stale=commit('stale')
  git('clone','-q','--bare','origin','old')
  const current=commit('current')
  git('-C','origin','branch','dev')
  git('clone','-q','--bare','origin','valid')
  const tool=(name,body)=>writeFileSync(join(bin,name),'#!/bin/sh\nset -eu\n'+body+'\n',{mode:0o755})
  tool('flock','exit 0')
  tool('timeout',`
    shift 3
    echo "$*" >> "$FIXTURE_ROOT/requests"
    if [ -f "$FIXTURE_ROOT/all-down" ]; then
      case "$*" in *" fetch "*) exit 128 ;; esac
    fi
    case "$*" in
      *gh-proxy.org*) if [ -f "$FIXTURE_ROOT/slow" ]; then exit 124; fi ;;
    esac
    exec "$@"`)
  tool('npm',`
    if [ "$1" = run ]; then
      mkdir -p server/out/public tests
      cp version server/out/server.cjs
      cp version server/out/public/index.html
      touch tests/socket.test.mjs
      if [ -f "$FIXTURE_ROOT/change" ]; then
        git -C "$FIXTURE_ROOT/origin" update-ref refs/heads/main "${stale}"
      fi
    fi`)
  function run(first,second,official='origin',branch='main'){
    writeFileSync(log,'')
    env.GIT_CONFIG_COUNT='3'
    for(const [i,target] of [first,second,official].entries()){
      env['GIT_CONFIG_KEY_'+i]='url.'+pathToFileURL(join(dir,target)).href+'.insteadOf'
      env['GIT_CONFIG_VALUE_'+i]=sources[i]
    }
    const result=spawnSync('bash',[script,branch],{env,encoding:'utf8',timeout:20000})
    if(result.error)throw result.error
    const requests=readFileSync(log,'utf8').split('\n').filter(Boolean)
    const downloads=requests.filter(x=>x.includes(' fetch ')).map(x=>x.split(' ').at(-2))
    return {code:result.status,output:result.stdout+result.stderr,downloads,requests}
  }
  return {dir,work,run,current,stale,ready:join(work,'ready')}
}

test('first accelerator serves dev and unchanged releases skip all downloads',t=>{
  const {run,current,ready}=fixture(t)
  const result=run('valid','missing','origin','dev')
  assert.equal(result.code,0,result.output)
  assert.deepEqual(result.downloads,[sources[0]])
  assert.equal(readFileSync(ready,'utf8').trim(),current)
  const retry=run('missing','missing','origin','dev')
  assert.equal(retry.code,0,retry.output)
  assert.equal(retry.requests.length,1)
  assert.deepEqual(retry.downloads,[])
})

test('stale mirror is skipped and only the official commit is built',t=>{
  const {run,work,current,stale}=fixture(t)
  const result=run('old','valid')
  assert.equal(result.code,0,result.output)
  assert.deepEqual(result.downloads,sources.slice(0,2))
  assert.equal(existsSync(join(work,'releases',stale)),false)
  assert.equal(readFileSync(join(work,'releases',current,'server.cjs'),'utf8'),'current')
})

test('timed out primary and unavailable secondary fall back to direct GitHub',t=>{
  const {run,dir}=fixture(t)
  writeFileSync(join(dir,'slow'),'')
  const result=run('valid','missing')
  assert.equal(result.code,0,result.output)
  assert.deepEqual(result.downloads,sources)
})

test('no authoritative head or a changed head leaves the running release intact',t=>{
  const {run,dir,ready,stale}=fixture(t)
  writeFileSync(ready,stale+'\n')
  const down=run('valid','valid','missing')
  assert.notEqual(down.code,0)
  assert.deepEqual(down.downloads,[])
  writeFileSync(join(dir,'change'),'')
  const changed=run('valid','valid')
  assert.equal(changed.code,0,changed.output)
  assert.match(changed.output,/分支已有更新/)
  assert.equal(readFileSync(ready,'utf8').trim(),stale)
})

test('all downloads fail without building or changing the ready version',t=>{
  const {run,dir,work,ready,stale}=fixture(t)
  writeFileSync(ready,stale+'\n')
  writeFileSync(join(dir,'all-down'),'')
  const result=run('valid','valid')
  assert.notEqual(result.code,0)
  assert.deepEqual(result.downloads,sources)
  assert.equal(existsSync(join(work,'work')),false)
  assert.equal(readFileSync(ready,'utf8').trim(),stale)
})
