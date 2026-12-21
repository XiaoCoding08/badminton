import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'

const dir=fileURLToPath(new URL('.',import.meta.url))
const template=readFileSync(dir+'preview.html','utf8')
const licenses=['phaser/LICENSE.md','eventemitter3/LICENSE'].map(path=>readFileSync(dir+'../node_modules/'+path,'utf8')).join('\n')
const script=await build({absWorkingDir:dir,entryPoints:['preview.ts'],bundle:true,write:false,minify:true,
  target:'es2022',loader:{'.png':'dataurl','.webp':'dataurl'}})
mkdirSync(dir+'../dist',{recursive:true})
const inline=path=>'data:image/'+path.split('.').pop()+';base64,'+readFileSync(dir+path).toString('base64')
const sheets=['guard','run','takeoff','landing','shots','stride','saves','block','aim','float','uncoil','accelerate','scissor','wrap','descent','recover','plant','whip','brush','recenter','flick']
const mech=["dash","stride","spring","rise","coil","snap","strike","wrap","brake","land","brace","pivot","power","carry","reset","scoop","reach","save","aim","turn","elbow"]
for(const [hero,name] of [['storm','雷霆帝君'],['magician','幻牌魔术师'],['engineer','天才机械师']]){
  const output=template
    .replace('data-hero="storm"',`data-hero="${hero}"`)
    .replaceAll('雷霆帝君',name)
    .replace('平地挥拍',hero==='engineer'?'平地掌击':'平地挥拍')
    .replace(/<img id="atlas"[^]+?<\/div>/,html=>hero==='storm'?
      html.replace('./storm-emperor-sheet-v2.png',inline('storm-emperor-sheet-v2.png'))
          .replace('./storm-emperor-idle-v3.png',inline('storm-emperor-idle-v3.png')):
      '<div id="load">'+(hero==='engineer'?mech:sheets).map(key=>'<img data-sheet="'+key+'" src="'+inline('../client/assets/'+hero+'-'+key+'.webp')+'">').join('')+'</div>')
    .replace(/<script>[\s\S]*?<\/script>/,()=>`<!--\n${licenses}\n-->\n<script>${script.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')}</script>`)
  writeFileSync(dir+'../dist/'+name+'-动作样板.html',output)
}
