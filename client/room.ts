import { OnlineMatch } from '../network/online'
import {Link,type Message} from '../network/link'
import {latencyStats} from '../network/diagnostics'
import {NetworkPanel} from './networkPanel'
import {isChoice,type Choice,type Lineup} from '../characters/registry'
import type {Side} from '../core/match'

const el = (s:string)=>document.querySelector<HTMLElement>(s)!
const code = el('#code') as HTMLInputElement
const paste = el('#paste') as HTMLInputElement
const action = el('#proceed') as HTMLButtonElement
const note = el('#notice')
const latency = el('#latency')
const stats = el('#stats')
const copyButton = el('#copy')
const summary = el('#summary')
const ms = (n:number)=>Math.round(n)+' ms'
type UI = {
  select:(side:Side)=>void
  prepare:(lineup:Lineup,ready:()=>void)=>void
  picked:(choice:Choice|null,locked:boolean)=>void
  start:(session:OnlineMatch)=>void
  lobby:()=>void
  exit:()=>void
  away:(other:boolean)=>void
  waiting:(self:boolean,other:boolean)=>void
}

async function copyText(text:string, field?:HTMLInputElement) {
  try {await navigator.clipboard.writeText(text);return true}
  catch {
    const box=field??document.createElement('textarea')
    if(!field){box.value=text;document.body.append(box)}
    box.select()
    const done=document.execCommand('copy')
    if(!field)box.remove()
    return done
  }
}

export class Room {
  readonly diagnostics=new NetworkPanel()
  private peer?:Link
  private session?:OnlineMatch
  private draft?:{game:number,local?:Choice,remote?:Choice,prepared?:boolean,peerPrepared?:boolean}
  private ui:UI
  private host=true
  private progress=''
  private meReady=false
  private otherReady=false
  private results=''
  private busy=false
  private revision=0
  private hiddenPeer=false
  private medianRtt=0

  constructor(ui:UI){
    this.ui=ui
    el('#host').onclick=()=>{if(!this.host)this.open(true)}
    el('#join').onclick=()=>{if(this.host)this.open(false)}
    el('#dismiss').onclick=()=>ui.exit()
    action.onclick=()=>this.proceed()
    copyButton.onclick=async()=>{
      if(await copyText(code.value,code))copyButton.textContent='已复制'
      else note.textContent='已选中房间号，请按 Ctrl+C 或 ⌘C 复制。'
    }
    code.onclick=()=>code.select()
    paste.oninput=()=>{paste.value=paste.value.replace(/\D/g,'').slice(0,6)}
    paste.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();this.proceed()}}
    window.addEventListener('pagehide',()=>this.close())
    summary.onclick=async()=>{
      if(!this.results)return
      summary.textContent=await copyText(this.results+'\n'+this.diagnostics.summary())?'已复制':'复制失败'
      setTimeout(()=>summary.textContent='复制数据',1400)
    }
    document.addEventListener('visibilitychange',()=>{
      if(!this.session)return
      this.peer?.send({type:document.hidden?'away':'back',game:this.session.game})
      ui.away(this.hiddenPeer||document.hidden)
    })
  }
  close(){
    this.diagnostics.stop()
    this.results=''
    this.revision++
    this.medianRtt=0
    this.peer?.close()
    this.peer=undefined
    this.session=undefined
    this.draft=undefined
    this.hiddenPeer=false
    this.busy=false
    stats.hidden=latency.hidden=el('#room').hidden=true
    code.value=paste.value=''
  }
  open(host=true){
    this.close()
    this.ui.lobby()
    el('#room').hidden=false
    this.host=host
    this.progress=''
    el('#host').setAttribute('aria-pressed',String(host))
    el('#join').setAttribute('aria-pressed',String(!host))
    note.textContent=''
    copyButton.textContent='复制'
    this.render()
  }
  private render(){
    el('#outgoing').hidden=!code.value
    el('#incoming').hidden=this.host||this.busy
    el('#guide').textContent=this.progress||(this.host?'创建一个房间，把六位房间号发给好友。':'输入好友发来的六位房间号。')
    action.hidden=this.busy
    action.textContent=this.host?'创建房间':'加入房间'
    if(!this.host&&!this.busy)paste.focus()
  }
  private proceed(){
    if(this.busy)return
    if(!this.host&&!/^\d{6}$/.test(paste.value)){
      note.textContent='请输入完整的六位房间号。'
      paste.focus()
      return
    }
    const id=this.revision
    this.busy=true
    note.textContent=''
    const pin=paste.value
    this.progress=this.host?'正在创建房间…':'正在查找房间…'
    this.render()
    this.peer=new Link({
      waiting:pin=>{
        if(id!==this.revision)return
        code.value=pin
        this.progress='等待好友加入，把房间号发给对方。'
        this.render()
      },
      connected:()=>this.select(0),
      message:data=>this.message(data),
      stats:values=>this.stats(values),
      lost:text=>{
        if(id!==this.revision)return
        this.open(this.host)
        note.textContent=text
      }
    })
    this.peer.start(this.host?'':pin)
  }
  private stats(samples:number[]){
    const result=latencyStats(samples)
    if(!result)return
    const {now,mean,p95,median,max}=result
    this.diagnostics.update(samples,result)
    if(this.draft)el('#pickMode').textContent=this.peer!.mode+' · '+ms(median)+' · '+(this.host?'1P':'2P')
    this.medianRtt=median
    if(this.session)this.session.rtt=this.medianRtt
    el('#now').textContent=ms(now)
    el('#mean').textContent=ms(mean)
    el('#p95').textContent=ms(p95)
    latency.textContent=this.peer!.mode+' '+ms(now)
    latency.className=now>110?'bad':now>65?'slow':''
    this.results='羽球对决 · '+this.peer!.mode+' · '+(this.host?'房主':'访客')+' · 最近 '+samples.length+' 次往返延迟，当前 '+ms(now)+'，平均 '+ms(mean)+'，P95 '+ms(p95)+'，最高 '+ms(max)
    stats.title=this.results
  }
  private select(game:number){
    this.diagnostics.stop()
    this.draft={game}
    code.value=paste.value=''
    el('#room').hidden=stats.hidden=latency.hidden=true
    this.ui.select(this.host?0:1)
    el("#pickMode").textContent=this.peer!.mode+" · "+(this.host?"1P":"2P")
  }
  preview(choice:Choice|null){
    if(!this.draft||this.draft.local)return
    this.peer!.send({type:'preview',game:this.draft.game,choice})
  }
  lock(choice:Choice){
    if(!this.draft||this.draft.local)return
    this.draft.local=choice
    this.peer!.send({type:'pick',game:this.draft.game,choice})
    this.prepareIfPicked()
  }
  private prepareIfPicked(){
    const draft=this.draft
    if(!draft?.local||!draft.remote)return
    this.ui.prepare([draft.local.hero,draft.remote.hero],()=>{
      // Leaving the room or opening another draft invalidates pending downloads.
      if(this.draft!==draft)return
      draft.prepared=true
      this.peer!.send({type:'assetsReady',game:draft.game})
      this.startIfReady()
    })
  }
  private startIfReady(){
    if(!this.draft?.prepared||!this.draft.peerPrepared)return
    if(!this.draft?.local||!this.draft.remote)return
    const {game,local,remote}=this.draft
    this.draft=undefined
    const link=this.peer!
    const [one,two]=this.host?[local,remote]:[remote,local]
    const simulation=new OnlineMatch(this.host?0:1,game,(data,reliable)=>link.send(data,reliable),
      [one.hero,two.hero],link.stormSeed(game))
    simulation.rtt=this.medianRtt
    if(!this.medianRtt){
      this.results=''
      stats.title='统计最近 60 次往返延迟'
      for(const id of ['#now','#mean','#p95'])el(id).textContent='—'
      latency.textContent=link.mode+' 测速中'
    }
    this.session=simulation
    this.diagnostics.start(link,simulation)
    code.value=paste.value=''
    this.meReady=this.otherReady=false
    el('#room').hidden=true
    stats.hidden=latency.hidden=false
    this.ui.start(simulation)
    link.send({type:document.hidden?'away':'back',game})
    if(document.hidden||this.hiddenPeer)this.ui.away(true)
  }
  private message(data:Message){
    if(data.type==='preview'||data.type==='pick'){
      if(!this.draft||data.game!==this.draft.game||this.draft.remote)return
      if(data.type==='preview'){
        if(data.choice===null||isChoice(data.choice))this.ui.picked(data.choice,false)
      }else if(isChoice(data.choice)){
        this.draft.remote=data.choice
        this.ui.picked(data.choice,true)
        this.prepareIfPicked()
      }
      return
    }
    if(data.type==='assetsReady'){
      if(this.draft?.local&&this.draft.remote&&data.game===this.draft.game){
        this.draft.peerPrepared=true
        this.startIfReady()
      }
      return
    }
    if(this.draft)return
    const session=this.session
    if(!session||data.game!==session.game)return
    switch(data.type){
      case 'rematch':
        this.otherReady=true
        this.checkReady()
        break
      case 'away':
      case 'back':
        this.hiddenPeer=data.type==='away'
        this.ui.away(this.hiddenPeer||document.hidden)
        break
      default:session.receive(data)
    }
  }
  private checkReady(){
    if(this.meReady&&this.otherReady)this.select(this.session!.game+1)
    else this.ui.waiting(this.meReady,this.otherReady)
  }
  rematch(){
    if(!this.session||this.meReady)return
    this.meReady=true
    this.peer!.send({type:'rematch',game:this.session.game})
    this.checkReady()
  }
}
