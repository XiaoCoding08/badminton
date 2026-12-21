'use strict'
// This launcher is installed separately. New game code runs as the game user,
// never as the build account or root.
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')

function read(file) {
  try { return fs.readFileSync(file,'utf8').trim() }
  catch (e) { if (e.code==='ENOENT') return ''; throw e }
}
function write(file, value) {
  fs.writeFileSync(file+'.new',value+'\n',{mode:0o644})
  fs.renameSync(file+'.new',file)
}

function start({build,state,port,host='0.0.0.0',poll=1000,exit=process.exit}) {
  const file = name=>path.join(state,name)
  const ready = ()=>read(path.join(build,'ready'))
  const valid = id=>/^[a-f0-9]{40}$/.test(id)
  const active = read(file('active'))
  const failed = read(file('failed'))
  const target = ready()
  const trial = valid(target) && target!==failed && target!==active
  const current = trial ? target : active
  if (!valid(current)) throw Error('尚无可用版本，请检查构建日志')
  if (failed && failed===target) console.warn('跳过启动失败的版本，回退到',current)
  // If loading, binding or the HTTP check fails, systemd will restart this
  // launcher and skip the bad candidate in favor of the last good release.
  if (trial) write(file('failed'),current)
  const entry = path.join(build,'releases',current,'server.cjs')
  const server = require(entry).createServer()
  let timer
  function check() {
    const next=ready()
    if (!valid(next) || next===current || next===read(file('failed'))) return
    // Restart=always relaunches just this branch, even during a match.
    console.log('切换到已通过测试的版本',next)
    exit(0)
  }
  const timeout=setTimeout(()=>exit(1),15000)
  server.listen(port,host,()=>{
    http.get({host:'127.0.0.1',port:server.address().port,path:'/',agent:false},res=>{
      let text=''
      res.setEncoding('utf8')
      res.on('data',chunk=>{text+=chunk})
      res.on('end',()=>{
        if (res.statusCode!==200 || !text.includes('羽球对决')) {
          console.error('首页检查失败',current)
          return exit(1)
        }
        if (trial) {
          if (valid(active)) write(file('previous'),active)
          write(file('active'),current)
          write(file('failed'),'')
        }
        clearTimeout(timeout)
        console.log('服务就绪',server.address().port,current)
        timer=setInterval(check,poll)
      })
    }).on('error',()=>exit(1))
  })
  server.once('close',()=>{clearTimeout(timeout);clearInterval(timer)})
  return server
}
module.exports={start}
if (require.main===module) {
  const branch=process.argv[2]
  if (!['main','dev'].includes(branch)) throw Error('invalid branch')
  start({build:'/var/lib/shuttle-build-'+branch,state:process.env.STATE_DIRECTORY,
    port:branch==='main'?8787:8788})
}
