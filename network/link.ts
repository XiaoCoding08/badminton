import type {Packet} from './online'
import type {Choice} from '../characters/registry'
import {payloadSize} from './diagnostics.ts'
export type Message = Packet | {type:'assetsReady',game:number} | {type:'rematch'|'away'|'back',game:number}
  | {type:'preview',game:number,choice:Choice|null}
  | {type:'pick',game:number,choice:Choice}
type Hooks={
  waiting:(pin:string)=>void, connected:()=>void, message:(m:Message)=>void,
  stats:(samples:number[])=>void, lost:(reason:string)=>void
}
const errors:Record<number,string>={
  4001:'房间等待超过 3 分钟，请重新创建。',
  4002:'房间不存在、已满或已过期，请确认房间号。',
  4003:'好友已离开或连接中断，请重新开房。',
  4004:'联机数据异常，请双方刷新页面后再试。',
  4005:'网络拥堵，请重新连接。'
}
export class Link{
  readonly mode='WebSocket'
  private ws?:WebSocket
  private seed=0
  private closed=false
  private paired=false
  private timer?:ReturnType<typeof setInterval>
  private timeout?:ReturnType<typeof setTimeout>
  private pings=new Map<number,number>()
  private localProbe?:{ms:number,at:number}
  private remoteProbe?:{ms:number,at:number}
  private sentBytes=0
  private snapshots=0
  private samples:number[]=[]
  private pingId=0
  private lastSeen=0
  private hooks:Hooks
  constructor(hooks:Hooks){this.hooks=hooks}
  stormSeed(game:number){return (this.seed+Math.imul(game,0x9e3779b9))>>>0}
  start(pin:string,origin=location.origin){
    if(!/^https?:\/\//.test(origin))return this.fail('请通过服务器网址打开游戏后联机。')
    const url=new URL('/play',origin)
    url.protocol=url.protocol==='https:'?'wss:':'ws:'
    let ws:WebSocket
    try{ws=this.ws=new WebSocket(url,'shuttle-v19')}catch{return this.fail('浏览器未能连接对战服务器。')}
    this.timeout=setTimeout(()=>this.fail('服务器没有响应，请检查网络和端口。'),10000)
    ws.onopen=()=>this.write(pin?{type:'join',pin}:{type:'create'})
    ws.onmessage=e=>this.receive(e.data)
    ws.onclose=e=>this.fail(errors[e.code]||(this.paired?'与对战服务器的连接中断。':'无法连接对战服务器，请检查网络或刷新页面。'))
  }
  close(){
    if(this.closed)return
    this.closed=true
    clearTimeout(this.timeout)
    clearInterval(this.timer)
    this.ws?.close()
  }
  private fail(text:string){
    if(this.closed)return
    this.close()
    this.hooks.lost(text)
  }
  send(data:Message,reliable=true){
    if(!this.paired)return
    const sent=this.write(reliable?data:{...data,skip:true},!reliable)
    if(sent&&data.type==='state')this.snapshots++
  }
  private write(msg:object,skip=false){
    const ws=this.ws
    if(this.closed||ws?.readyState!==WebSocket.OPEN)return
    if(ws.bufferedAmount>128*1024)return this.fail(errors[4005])
    if(skip&&ws.bufferedAmount>8192)return
    try{
      const raw=JSON.stringify(msg)
      ws.send(raw)
      this.sentBytes+=payloadSize(raw)
      return true
    }catch{this.fail('网络连接已中断。')}
  }
  diagnostics(now=performance.now()){
    const recent=(probe?:{ms:number,at:number})=>probe&&now-probe.at<3000?probe.ms:undefined
    return {local:recent(this.localProbe),remote:recent(this.remoteProbe),
      queued:this.ws?.bufferedAmount??0,bytes:this.sentBytes,snapshots:this.snapshots}
  }
  private ping(){
    const now=performance.now()
    if(now-this.lastSeen>15000)return this.fail('超过 15 秒没有收到好友的回应。')
    this.pings.set(++this.pingId,now)
    this.pings.delete(this.pingId-30)
    this.write({type:'ping',id:this.pingId,probe:true,serverMs:this.diagnostics(now).local})
  }
  private receive(raw:unknown){
    if(this.closed||typeof raw!=='string'||raw.length>8192)return
    let msg
    try{msg=JSON.parse(raw)}catch{return}
    if(!msg||typeof msg.type!=='string')return
    const now=performance.now()
    if(!this.paired){
      if(msg.type==='waiting'&&/^\d{6}$/.test(msg.pin)){
        clearTimeout(this.timeout)
        this.timeout=setTimeout(()=>this.fail(errors[4001]),185000)
        this.hooks.waiting(msg.pin)
      }else if(msg.type==='paired'&&Number.isInteger(msg.seed)){
        clearTimeout(this.timeout)
        this.paired=true
        this.seed=msg.seed
        this.lastSeen=now
        this.hooks.connected()
        this.timer=setInterval(()=>this.ping(),500)
        this.ping()
      }
      return
    }
    // A relay echo must never keep an unresponsive peer alive.
    if(msg.type==='serverPong'){
      const start=this.pings.get(msg.id)
      if(start!==undefined)this.localProbe={ms:now-start,at:now}
      return
    }
    this.lastSeen=now
    if(msg.type==='ping'&&Number.isSafeInteger(msg.id)){
      if(Number.isFinite(msg.serverMs)&&msg.serverMs>=0&&msg.serverMs<=15000)
        this.remoteProbe={ms:msg.serverMs,at:now}
      this.write({type:'pong',id:msg.id})
    }else if(msg.type==='pong'){
      const start=this.pings.get(msg.id)
      if(start===undefined)return
      this.pings.delete(msg.id)
      this.samples.push(now-start)
      if(this.samples.length>60)this.samples.shift()
      this.hooks.stats(this.samples)
    }else{
      if(msg.type==='state')this.snapshots++
      this.hooks.message(msg)
    }
  }
}
