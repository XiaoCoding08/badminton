import {rates,latencyStats} from '../network/diagnostics'
import type {Link} from '../network/link'
import type {OnlineMatch} from '../network/online'

const panel=document.querySelector<HTMLElement>('#networkPanel')!
const toggle=document.querySelector<HTMLButtonElement>('#latency')!
const graph=panel.querySelector('polyline')!
const fields=panel.querySelectorAll('dd')
const labels=panel.querySelectorAll('dt')
const value=(n:number|undefined,unit:string)=>n===undefined?'—':Number(n.toFixed(1))+' '+unit

export class NetworkPanel {
  private timer?:number
  private samples:number[]=[]
  private stats?:ReturnType<typeof latencyStats>
  private rate?:ReturnType<typeof rates>
  private current?:ReturnType<Link['diagnostics']>

  constructor(){
    toggle.onclick=()=>this.toggle()
    panel.querySelector('button')!.onclick=()=>this.toggle()
  }
  toggle(){
    if(toggle.hidden)return
    panel.hidden=!panel.hidden
    toggle.setAttribute('aria-expanded',String(!panel.hidden))
    if(!panel.hidden)this.draw()
  }
  stop(){
    clearInterval(this.timer)
    panel.hidden=true
    toggle.setAttribute('aria-expanded','false')
    this.current=this.rate=this.stats=undefined
    this.samples=[]
  }
  start(link:Link,match:OnlineMatch){
    panel.querySelector('strong')!.textContent=match.side?'2P · 访客':'1P · 房主'
    panel.querySelector('[data-sync]')!.textContent=match.side?'快照接收':'快照发送'
    const read=()=>{
      const at=performance.now()
      this.current=link.diagnostics(at)
      return {...this.current,at,rewinds:match.rewinds}
    }
    let last=read()
    this.timer=window.setInterval(()=>{
      const next=read()
      this.rate=rates(last,next)
      last=next
      if(!panel.hidden)this.draw()
    },1000)
  }
  update(samples:number[],stats:NonNullable<ReturnType<typeof latencyStats>>){
    this.samples=samples
    this.stats=stats
    if(!panel.hidden)this.draw()
  }
  private values(){
    const c=this.current,r=this.rate
    return [value(c?.local,'ms'),value(c?.remote,'ms'),value(this.stats?.jitter,'ms'),
      value(this.stats?.p95,'ms'),value(r?.hz,'Hz'),value(r?.rollbacks,'次/s'),
      value(r?.kbps,'kbps'),value(c?.queued,'B')]
  }
  summary(){
    return this.values().map((v,i)=>labels[i].textContent+' '+v).join('，')
  }
  private draw(){
    this.values().forEach((v,i)=>fields[i].textContent=v)
    const ceiling=Math.max(20,...this.samples)*1.1
    graph.setAttribute('points',this.samples.map((v,i)=>
      (60-this.samples.length+i)*2+','+(22-v*20/ceiling)).join(' '))
  }
}
