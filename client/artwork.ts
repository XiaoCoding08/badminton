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
async function fetchImage(file:Picture,signal:AbortSignal,progress:(bytes:number)=>void,attempt=0){
  const url=new URL(file.url,location.href)
  if(attempt>1)url.searchParams.set('retry',String(Date.now()))
  const controller=new AbortController()
  const abort=()=>controller.abort()
  signal.addEventListener('abort',abort)
  let timer=window.setTimeout(abort,30000)
  try{
    const response=await fetch(url,{signal:controller.signal,priority:attempt?'high':'low'})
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
    if(blob.size!==file.bytes)throw Error('Incomplete image')
    return blob
  }finally{
    clearTimeout(timer)
    signal.removeEventListener('abort',abort)
  }
}

async function decode(image:HTMLImageElement,blob:Blob){
  const src=URL.createObjectURL(blob)
  try{
    image.src=src
    await image.decode()
  }finally{URL.revokeObjectURL(src)}
}

type Transfer={
  controller:AbortController,loaded:number,report?:(bytes:number)=>void,done:Promise<void>
}
const sheets=spriteGroups.flatMap(({hero,sprites})=>sprites.map(file=>({...file,hero})))
const connection=(navigator as Navigator & {connection?:{saveData?:boolean,effectiveType?:string}}).connection

// Keep menu downloads compressed. Expanding every sheet would cost ~243 MB.
// Only the current picks get speculative decodes, never a blocking progress UI.
class Preload {
  private blobs=new Map<string,Blob>()
  private previews=new Map<string,HTMLImageElement>()
  private running=new Map<string,Transfer>()
  private failed=new Set<string>()
  private queue:Picture[]=[]
  private focus=new Set<string>()
  private limit=0
  private enabled=false
  private lineup?:Hero[]=[]

  start(){
    this.enabled=true
    const resume=()=>{if(this.lineup)this.plan(this.lineup)}
    document.addEventListener('visibilitychange',resume)
    resume()
  }
  plan(lineup:Hero[]){
    this.lineup=lineup
    if(!this.enabled)return
    const slow=connection?.saveData||['slow-2g','2g'].includes(connection?.effectiveType??'')
    const menu=!lineup.length
    this.limit=slow||document.hidden||menu&&connection?.effectiveType==='3g'?0:menu?2:4
    const picks=sheets.filter(s=>lineup.includes(s.hero))
    this.focus=new Set(picks.map(s=>s.url))
    for(const url of this.previews.keys())if(!this.focus.has(url))this.previews.delete(url)
    // Favour the last lineup on repeat visits, then finish small files first.
    let recent:string[]=[]
    if(menu)try{recent=localStorage.getItem('shuttle.lineup')?.split(',')??[]}catch{}
    this.queue=(menu?[...sheets]:picks).sort((a,b)=>
      Number(recent.includes(b.hero))-Number(recent.includes(a.hero))||a.bytes-b.bytes)
    this.pump()
  }
  private pump(){
    while(this.running.size<this.limit&&this.queue.length){
      const file=this.queue.shift()!
      const url=file.url
      if(decoded.has(url)||this.previews.has(url)||this.failed.has(url)||this.running.has(url)||
         url.startsWith('data:')||this.blobs.has(url)&&!this.focus.has(url))continue
      const task:Transfer={controller:new AbortController(),loaded:0,done:Promise.resolve()}
      this.running.set(url,task)
      task.done=this.warm(file,task).catch(()=>{
        if(!task.controller.signal.aborted)this.failed.add(url)
      }).finally(()=>{
        this.running.delete(url)
        this.pump()
      })
    }
  }
  private async warm(file:Picture,task:Transfer){
    const {url}=file
    const {signal}=task.controller
    const blob=this.blobs.get(url)??await fetchImage(file,signal,n=>{
      task.loaded+=n
      task.report?.(n)
    })
    if(signal.aborted)return
    this.blobs.set(url,blob)
    if(!this.focus.has(url))return
    const image=new Image()
    try{await decode(image,blob)}catch(e){this.blobs.delete(url);throw e}
    if(!signal.aborted&&this.focus.has(url))this.previews.set(url,image)
  }

  // Adopt matching transfers, including their byte counts. No unselected
  // sprite can block a match or keep competing with a locked lineup.
  stop(lineup:Hero[]=[]){
    this.lineup=undefined
    this.limit=0
    this.focus=new Set(sheets.filter(s=>lineup.includes(s.hero)).map(s=>s.url))
    for(const [url,task] of this.running)if(!this.focus.has(url))task.controller.abort()
    for(const url of this.previews.keys())if(!this.focus.has(url))this.previews.delete(url)
  }
  async download(job:Job,signal:AbortSignal,progress:(n:number)=>void){
    const {url}=job
    if(url.startsWith('data:')){
      job.image.src=url
      return job.image.decode()
    }
    const task=this.running.get(url)
    if(task){
      progress(task.loaded)
      task.report=progress
      await task.done
      if(signal.aborted)return
    }
    const preview=this.previews.get(url)
    const blob=this.blobs.get(url)
    this.blobs.delete(url)
    this.previews.delete(url)
    if(preview){job.image=preview;return}
    if(!blob)job.loaded=0
    const attempt=this.failed.has(url)?job.attempt+1:job.attempt
    await decode(job.image,blob??await fetchImage(job,signal,progress,attempt))
  }
}
export const preload=new Preload()

// Only required files participate in progress, retries and match readiness.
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
  private showAt=0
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
  fighters(lineup:Hero[],done:()=>void){
    preload.stop(lineup)
    this.showAt=performance.now()+180
    for(const {hero,sprites} of spriteGroups){
      if(lineup.includes(hero))for(const file of sprites)this.add(file,heroes[hero].name+'动作')
    }
    this.finish=()=>{
      for(const {hero,sprites} of spriteGroups){
        if(!lineup.includes(hero)||prepared.has(hero))continue
        presentation[hero].prepare(Object.fromEntries(sprites.map(s=>[s.name,decoded.get(s.url)!])))
        prepared.add(hero)
      }
      try{localStorage.setItem('shuttle.lineup',lineup.join(','))}catch{}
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
    if(performance.now()<this.showAt)return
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
        await preload.download(job,signal,n=>{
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
