import {readFileSync,writeFileSync,readdirSync,mkdirSync} from 'node:fs'
import {build} from 'esbuild'
import {heroes} from '../characters/registry.ts'
import {fileURLToPath} from 'node:url'

const dir=fileURLToPath(new URL('.',import.meta.url))
const template=readFileSync(dir+'preview.html','utf8')
const licenses=['phaser/LICENSE.md','eventemitter3/LICENSE'].map(path=>readFileSync(dir+'../node_modules/'+path,'utf8')).join('\n')
const script=await build({absWorkingDir:dir,entryPoints:['preview.ts'],bundle:true,write:false,minify:true,
  target:'es2022',loader:{'.png':'dataurl','.webp':'dataurl'}})
mkdirSync(dir+'../dist',{recursive:true})
const inline=path=>'data:image/'+path.split('.').pop()+';base64,'+readFileSync(dir+path).toString('base64')

for(const [hero,{name}] of Object.entries(heroes)){
  const folder='../characters/'+hero+'/assets/sprites/'
  const images=readdirSync(dir+folder).filter(file=>/\.(webp|png)$/.test(file)).map(file=>{
    const key=file.slice(hero.length+1,file.lastIndexOf('.'))
    return '<img data-sheet="'+key+'" src="'+inline(folder+file)+'">'
  })
  const output=template
    .replace('data-hero="storm"',`data-hero="${hero}"`)
    .replaceAll('雷霆帝君',name)
    .replace('平地挥拍',hero==='engineer'?'平地掌击':'平地挥拍')
    .replace('<div id="load"></div>','<div id="load">'+images.join('')+'</div>')
    .replace(/<script>[\s\S]*?<\/script>/,()=>`<!--\n${licenses}\n-->\n<script>${script.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')}</script>`)
  writeFileSync(dir+'../dist/'+name+'-动作样板.html',output)
}
