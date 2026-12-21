import {choices,heroes} from '../characters/registry'

const sleep=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms))

async function decoded(image:HTMLImageElement){
  // WebP dimensions can be available long before its pixels are drawable.
  let timer:number|undefined
  try{
    await Promise.race([
      image.decode(),
      new Promise<never>((_,reject)=>{timer=window.setTimeout(reject,30000)})
    ])
    return image.complete&&image.naturalWidth>0&&image.naturalHeight>0
  }catch{return false}
  finally{clearTimeout(timer)}
}

function retryButton(status:HTMLElement,names:string[]){
  status.textContent=names.join('、')+'加载失败'
  const retry=document.createElement('button')
  retry.type='button'
  retry.textContent='重新加载'
  status.append(retry)
  return new Promise<void>(resolve=>{retry.onclick=()=>resolve()})
}

// Keep the original DOM images for the title and ultimate cut-ins. Only give
// failed downloads a new URL, so successful assets retain their HTTP cache.
export async function loadArtwork(status:HTMLElement){
  const images=[{id:'poster',name:'主菜单海报'},...choices.map(({hero})=>({
    id:hero+'Art',name:heroes[hero].name
  }))].map(({id,name})=>{
    const image=document.getElementById(id) as HTMLImageElement
    return {image,name,source:image.src,attempt:0}
  })
  const pending=new Set(images)
  while(pending.size){
    const progress=()=>{status.textContent='正在加载海报 · '+(images.length-pending.size)+' / '+images.length}
    progress()
    await Promise.all(Array.from(pending,async item=>{
      for(const delay of [0,400,1000,2000]){
        if(delay)await sleep(delay)
        if(item.attempt++>0){
          const url=new URL(item.source)
          if(/^https?:$/.test(url.protocol))url.searchParams.set('retry',Date.now()+'-'+item.attempt)
          item.image.src=url.href
        }
        if(await decoded(item.image)){
          pending.delete(item)
          progress()
          return
        }
        if(!/^https?:/.test(item.source))break
      }
    }))
    if(pending.size)await retryButton(status,Array.from(pending,item=>item.name))
  }
}
