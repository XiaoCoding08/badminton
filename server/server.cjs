'use strict'
const http = require('http')
const path = require('path')
const fs = require('fs')
const crypto = require('crypto')
const {WebSocketServer, WebSocket} = require('ws')
const types = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.webp':'image/webp', '.png':'image/png',
  '.ogg':'audio/ogg', '.svg':'image/svg+xml', '.woff2':'font/woff2'
}
function serve(root) {
  // Serve only build outputs, never arbitrary filesystem paths or the server code.
  const files = new Map()
  for(const name of ['index.html',...fs.readdirSync(path.join(root,'assets')).map(f=>'assets/'+f)]) {
    const file=path.join(root,name), mime=types[path.extname(name)]
    if(!mime || !fs.statSync(file).isFile()) continue
    files.set('/'+name,{file,mime})
  }
  return (req,res)=>{
    const route=req.url.split('?')[0]
    const item=files.get(route==='/'?'/index.html':route)
    if(!item || !['GET','HEAD'].includes(req.method))return res.writeHead(404).end()
    const gzip=/\bgzip\b/.test(req.headers['accept-encoding']||'') && fs.existsSync(item.file+'.gz')
    const file=item.file+(gzip?'.gz':'')
    res.writeHead(200,{
      'Content-Type':item.mime,'Content-Length':fs.statSync(file).size,
      'Cache-Control':route.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-store',
      'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer',
      'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
      'Vary':'Accept-Encoding',...(gzip?{'Content-Encoding':'gzip'}:{})
    })
    if(req.method==='HEAD')return res.end()
    const stream=fs.createReadStream(file)
    res.on('close',()=>stream.destroy())
    stream.on('error',()=>res.destroy()).pipe(res)
  }
}
const shared=new Set(['preview','pick','assetsReady','away','back','rematch','ping','pong'])
function attach(server, waitMs=180000) {
  const rooms=new Map(), attempts=new Map()
  const wss=new WebSocketServer({noServer:true,maxPayload:8192,perMessageDeflate:false})
  server.on('upgrade',(req,sock,head)=>{
    if(req.url!=='/play')return
    if(!req.headers.host||req.headers.origin!=='http://'+req.headers.host||
      req.headers['sec-websocket-protocol']!=='shuttle-v13'||wss.clients.size>=24)
      return sock.destroy()
    const ip=sock.remoteAddress
    const count=(attempts.get(ip)||0)+1
    attempts.set(ip,count)
    if(count>30)return sock.destroy()
    sock.setNoDelay(true)
    wss.handleUpgrade(req,sock,head,ws=>wss.emit('connection',ws))
  })
  const heartbeat=setInterval(()=>{
    attempts.clear()
    for(const ws of wss.clients){
      if(!ws.alive)ws.terminate()
      else if(ws.readyState===WebSocket.OPEN){ws.alive=false; ws.ping()}
    }
  },15000)
  server.on('close',()=>{clearInterval(heartbeat);wss.close()})
  wss.on('connection',ws=>{
    ws.alive=true
    ws.on('pong',()=>{ws.alive=true})
    ws.on('error',()=>ws.terminate())
    let room, host=false, count=0, bytes=0, since=Date.now()
    let timer=setTimeout(()=>ws.close(4000),8000)
    ws.once('close',()=>{
      clearTimeout(timer)
      if(!room || rooms.get(room.pin)!==room)return
      rooms.delete(room.pin)
      const other=host?room.guest:room.host
      if(other)other.close(4003)
    })
    ws.on('message',(raw,binary)=>{
      if(ws.readyState!==WebSocket.OPEN)return
      if(Date.now()-since>=1000){since=Date.now();count=bytes=0}
      bytes+=raw.length
      if(binary||++count>200||bytes>220000)return ws.close(4004)
      let msg
      try{msg=JSON.parse(raw.toString())}catch{return ws.close(4004)}
      if(!msg||typeof msg.type!=='string')return ws.close(4004)
      if(!room){
        clearTimeout(timer)
        if(msg.type==='create'){
          let pin
          do{pin=String(crypto.randomInt(100000,1000000))}while(rooms.has(pin))
          host=true
          room={pin,host:ws,guest:null}
          rooms.set(pin,room)
          timer=setTimeout(()=>{if(!room.guest)ws.close(4001)},waitMs)
          ws.send(JSON.stringify({type:'waiting',pin}))
          return
        }
        const found=msg.type==='join'&&rooms.get(msg.pin)
        if(!found||found.guest||found.host.readyState!==WebSocket.OPEN)return ws.close(4002)
        room=found
        room.guest=ws
        const paired=JSON.stringify({type:'paired',seed:crypto.randomBytes(4).readUInt32BE(0)})
        room.host.send(paired)
        ws.send(paired)
        return
      }
      const other=host?room.guest:room.host
      if(!other||(!shared.has(msg.type)&&msg.type!==(host?'state':'input')))return ws.close(4004)
      if(other.readyState!==WebSocket.OPEN)return ws.close(4003)
      if(other.bufferedAmount>128*1024)return ws.close(4005)
      if(other.bufferedAmount>16384 && msg.type==='state' && msg.skip===true)return
      other.send(raw,{binary:false})
      // Echo only opted-in probes. The peer's original ping/pong still measures
      // the entire path, and clients cannot forward a forged serverPong.
      if(msg.type==='ping'&&msg.probe===true&&Number.isSafeInteger(msg.id)&&ws.bufferedAmount<16384)
        ws.send(JSON.stringify({type:'serverPong',id:msg.id}))
    })
  })
  return wss
}
function createServer(root=path.join(__dirname,'public'),waitMs){
  const server=http.createServer(serve(root))
  server.maxConnections=64
  server.setTimeout(60000)
  server.on('upgrade',(req,sock)=>{if(req.url!=='/play')sock.destroy()})
  attach(server,waitMs)
  return server
}
module.exports={createServer,attach}
if(require.main===module)createServer().listen(Number(process.env.PORT||8787),process.env.HOST||'127.0.0.1',function(){
  console.log('Shuttle Duel HTTP + WebSocket listening on port '+this.address().port)
})
