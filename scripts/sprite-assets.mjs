import {readFileSync,statSync} from 'node:fs'
import {basename,relative,sep} from 'node:path'
import {createRequire} from 'node:module'
import {PNG} from 'pngjs'
import encode,{init as initEncoder} from '@jsquash/webp/encode.js'
import decode,{init as initDecoder} from '@jsquash/webp/decode.js'

const require=createRequire(import.meta.url)
const wasm=name=>new WebAssembly.Module(readFileSync(require.resolve('@jsquash/webp/codec/'+name+'.wasm')))
async function codecs(){
  await initEncoder(wasm('enc/webp_enc'))
  await initDecoder(wasm('dec/webp_dec'))
}

// Read the originals without changing them. Never ship a changed pixel, even at zero alpha.
async function compress(file){
  const original=readFileSync(file)
  const image=PNG.sync.read(original)
  const webp=await encode(image,{lossless:1,exact:1,method:5})
  const check=await decode(webp)
  if(check.width!==image.width||check.height!==image.height||!image.data.equals(Buffer.from(check.data.buffer,check.data.byteOffset,check.data.byteLength)))
    throw new Error('WebP pixel mismatch: '+file)
  return webp.byteLength<original.length?{data:Buffer.from(webp),ext:'webp'}:{data:original,ext:'png'}
}

export function spriteAssets(){
  let config,queue
  const pictures=new Set()
  return {
    name:'sprite-assets', enforce:'pre',
    configResolved(value){config=value},
    resolveFileUrl({fileName,referenceId}){
      if(pictures.has(referenceId))return JSON.stringify(config.base+fileName)
    },
    async load(id){
      if(!id.endsWith('?sheet'))return
      const file=id.split('?')[0]
      this.addWatchFile(file)
      if(config.command==='serve'){
        return 'export default '+JSON.stringify({url:'/'+relative(config.root,file).split(sep).join('/'),bytes:statSync(file).size})
      }
      // Serialize large RGBA buffers to stay within the deploy service's memory limit.
      let data,ext
      if(file.endsWith('.webp')){
        data=readFileSync(file)
        ext='webp'
      }else{
        queue??=codecs()
        const result=queue.then(()=>compress(file))
        queue=result.then(()=>{},()=>{})
        ;({data,ext}=await result)
      }
      const name=basename(file).replace(/\.png$/,'.'+ext)
      const ref=this.emitFile({type:'asset',name,source:data})
      pictures.add(ref)
      return 'export default {url:import.meta.ROLLUP_FILE_URL_'+ref+',bytes:'+data.length+'}'
    }
  }
}
