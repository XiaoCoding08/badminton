import { readFileSync, writeFileSync } from 'node:fs'
const read = path => readFileSync(path,'utf8')
const html = read('dist/index.html')
const notices = ['phaser/LICENSE.md','eventemitter3/LICENSE'].map(f=>read('node_modules/'+f)).join('\n')
// Only the single-file edition embeds the images. dist/index.html stays lazy.
const inlinePictures = script => script.replace(/"\/(assets\/[^"/]+\.(webp|png))"/g,(_,path,ext)=>
  '"data:image/'+ext+';base64,'+readFileSync('dist/'+path).toString('base64')+'"')
const standalone = html
  .replace(/src="\/(assets\/[^"]+\.webp)"/g,(_,path)=>
    'src="data:image/webp;base64,'+readFileSync('dist/'+path).toString('base64')+'"')
  .replace(/src="\/(assets\/[^"]+\.ogg)"/,(_,path)=>
    'src="data:audio/ogg;base64,'+readFileSync('dist/'+path).toString('base64')+'"')
  .replace(/<script type="module" crossorigin src="\/(.*?)"><\/script>/,(_,path)=>
    '<!--\n'+notices+'\n-->\n<script type="module">'+inlinePictures(read('dist/'+path)).replace(/<\/script/gi,'<\\/script')+'</script>')
  .replace(/<link rel="stylesheet" crossorigin href="\/(.*?)">/,(_,path)=>
    '<style>'+read('dist/'+path)+'</style>')
if (!standalone.includes('data:audio/ogg;base64,') || !standalone.includes('data:image/webp;base64,') || standalone.includes('src="/assets/') || standalone.includes('"/assets/') || standalone.length<500000) throw Error('Bundling failed')
writeFileSync('dist/羽球对决.html',standalone)
