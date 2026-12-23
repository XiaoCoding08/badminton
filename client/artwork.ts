import {artwork,spriteGroups,type Picture} from '../characters/assets'
import {heroes,type Hero} from '../characters/registry'
import {presentation} from '../characters/presentation'

const sleep=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms))
const mb=(n:number)=>(n/1e6).toFixed(2)
function retry(status:HTMLElement,label:string,run:()=>void){
  status.textContent=label+'加载失败'
  const button=document.createElement('button')
  button.type='button'
  button.textContent='重新加载'
  button.onclick=run
  status.append(button)
}

// The browser can start the cover before the game script arrives.
export async function cover(status:HTMLElement){
  const image=document.getElementById('poster') as HTMLImageElement
  const url=new URL(image.src)
  for(let attempt=0;;attempt++){
    if(attempt){
      if(attempt%4===0)await new Promise<void>(ok=>retry(status,'主菜单海报',ok))
      else await sleep(400*(attempt%4))
      status.textContent='正在加载封面…'
      if(url.protocol.startsWith('http'))url.searchParams.set('retry',String(Date.now()))
      image.src=url.href
    }
    try{await image.decode();return}catch{/* Retry only this image. */}
  }
}

type Job=Picture & {label:string,image:HTMLImageElement,loaded:number,attempt:number}
const decoded=new Map<string,HTMLImageElement>()
const prepared=new Set<Hero>()

// A slow transfer is fine. Only time out when there has been no progress.
async function download(job:Job,signal:AbortSignal,progress:(bytes:number)=>void){
  const url=new URL(job.url,location.href)
  if(url.protocol==='data:'){
    job.image.src=job.url
    await job.image.decode()
    return
  }
  if(job.attempt>1)url.searchParams.set('retry',String(Date.now()))
  const controller=new AbortController()
  const abort=()=>controller.abort()
  signal.addEventListener('abort',abort)
  let timer=window.setTimeout(abort,30000)
  try{
    const response=await fetch(url,{signal:controller.signal})
    if(!response.ok||!response.body)throw Error('HTTP '+response.status)
    const reader=response.body.getReader()
    const parts:BlobPart[]=[]
    for(;;){
      const {done,value}=await reader.read()
      if(done)break
      parts.push(value)
      progress(value.length)
      clearTimeout(timer)
      timer=window.setTimeout(abort,30000)
    }
    const blob=new Blob(parts,{type:response.headers.get('Content-Type')||''})
    if(blob.size!==job.bytes)throw Error('Incomplete image')
    const src=URL.createObjectURL(blob)
    try{
      job.image.src=src
      await job.image.decode()
    }finally{URL.revokeObjectURL(src)}
  }finally{
    clearTimeout(timer)
    signal.removeEventListener('abort',abort)
  }
}

// One queue per selection. A second lock appends jobs without restarting the first.
export class Downloads {
  private status=document.getElementById('assetStatus')!
  private jobs=new Map<string,Job>()
  private pending:Job[]=[]
  private failed:Job[]=[]
  private active=0
  private controller=new AbortController()
  private timer?:number
  private last=0
  private received=0
  private speed=0
  private finish?:()=>void

  private add(file:Picture,label:string,image?:HTMLImageElement){
    if(this.jobs.has(file.url)||decoded.has(file.url))return
    const job={...file,label,image:image??new Image(),loaded:0,attempt:0}
    this.jobs.set(file.url,job)
    this.pending.push(job)
  }
  portraits(done:()=>void){
    for(const file of artwork)this.add(file,heroes[file.hero].name+'海报',
      document.getElementById(file.hero+'Art') as HTMLImageElement)
    this.finish=done
    this.pump()
  }
  fighters(lineup:Hero[],done?:()=>void){
    for(const {hero,sprites} of spriteGroups){
      if(lineup.includes(hero))for(const file of sprites)this.add(file,heroes[hero].name+'动作')
    }
    if(done)this.finish=()=>{
      for(const {hero,sprites} of spriteGroups){
        if(!lineup.includes(hero)||prepared.has(hero))continue
        presentation[hero].prepare(Object.fromEntries(sprites.map(s=>[s.name,decoded.get(s.url)!])))
        prepared.add(hero)
      }
      done()
    }
    this.pump()
  }
  cancel(){
    this.controller.abort()
    clearInterval(this.timer)
    this.status.hidden=true
    this.status.replaceChildren()
  }
  private progress(){
    const files=[...this.jobs.values()]
    const total=files.reduce((n,j)=>n+j.bytes,0)
    const loaded=files.reduce((n,j)=>n+j.loaded,0)
    const label=files.find(j=>j.loaded<j.bytes)?.label
    const now=performance.now()
    if(now-this.last>=500){
      this.speed=Math.round(this.received/(now-this.last))
      this.last=now
      this.received=0
    }
    this.status.hidden=false
    this.status.style.setProperty('--progress',100*loaded/total+'%')
    this.status.textContent=(label?'加载'+label+' · '+Math.floor(100*loaded/total)+'%':'正在准备角色')+
      '　'+mb(loaded)+' / '+mb(total)+' MB　'+this.speed+' KB/s'
  }
  private pump(){
    if(this.controller.signal.aborted)return
    while(this.active<4&&this.pending.length){
      if(!this.active){
        this.last=performance.now()
        this.received=this.speed=0
        this.timer=window.setInterval(()=>this.progress(),250)
      }
      this.active++
      void this.run(this.pending.shift()!)
    }
    if(this.active)return this.progress()
    clearInterval(this.timer)
    if(this.failed.length){
      retry(this.status,this.failed[0].label,()=>{
        this.pending=this.failed.splice(0)
        this.pump()
      })
      return
    }
    this.status.hidden=true
    const done=this.finish
    this.finish=undefined
    done?.()
  }
  private async run(job:Job){
    const {signal}=this.controller
    for(const delay of [0,400,1000,2000]){
      if(delay)await sleep(delay)
      if(signal.aborted)return
      job.attempt++
      job.loaded=0
      try{
        await download(job,signal,n=>{
          job.loaded+=n
          this.received+=n
        })
        if(signal.aborted)return
        job.loaded=job.bytes
        decoded.set(job.url,job.image)
        break
      }catch{
        if(signal.aborted)return
        job.loaded=0
        if(delay===2000)this.failed.push(job)
      }
    }
    this.active--
    this.pump()
  }
}
