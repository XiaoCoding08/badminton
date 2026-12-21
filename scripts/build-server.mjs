import {build as vite} from 'vite'
import {build} from 'esbuild'
import {readFileSync as read, writeFileSync as write, readdirSync, mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
const dir='server/out'
await vite({build:{outDir:dir+'/public',emptyOutDir:true},logLevel:'warn',plugins:[{
  name:'cacheable-sprites',enforce:'pre',
  transform(code,id){if(id.endsWith('/characters/assets.ts'))return code.replaceAll('?inline','?url')}
}]})
await build({entryPoints:['server/server.cjs'],platform:'node',bundle:true,target:'node12.22',
  external:['bufferutil','utf-8-validate'],outfile:dir+'/server.cjs'})
for(const name of ['index.html',...readdirSync(dir+'/public/assets').map(f=>'assets/'+f)]){
  if(!/\.(js|css|html)$/.test(name))continue
  const file=dir+'/public/'+name
  write(file+'.gz',gzipSync(read(file),{level:9}))
}
write(dir+'/LICENSES.txt',['server/node_modules/ws/LICENSE','node_modules/phaser/LICENSE.md','node_modules/eventemitter3/LICENSE'].map(f=>read(f,'utf8')).join('\n'))
const data=execFileSync('tar',['-czf','-','server.cjs','LICENSES.txt','public'],{
  cwd:dir,maxBuffer:64*1024*1024,env:{...process.env,COPYFILE_DISABLE:'1'}})
const sha=createHash('sha256').update(data).digest('hex')
mkdirSync('dist',{recursive:true})
write('dist/shuttle.run',Buffer.concat([Buffer.from(read('scripts/install.sh','utf8').replace('DIGEST',sha)),data]))
