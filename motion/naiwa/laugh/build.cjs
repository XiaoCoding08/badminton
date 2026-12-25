const fs=require('node:fs')
const {buildSync}=require('esbuild')
process.chdir(__dirname)
const assets={}
for(const key of ['smash','lift','idle','ground','run']){
  assets[key]=fs.readFileSync('../../../characters/magician/assets/sprites/magician-'+key+'.png').toString('base64')
}
assets.laugh=require('./laugh.cjs')().toString('base64')
const js=buildSync({absWorkingDir:__dirname,entryPoints:['view.mjs'],bundle:true,write:false,format:'iife',minify:true,
 define:{SHEETS:JSON.stringify(assets)}}).outputFiles[0].text
fs.writeFileSync('捧腹大笑.html',fs.readFileSync('viewer.template.html','utf8').replace('/*BUNDLE*/',()=>js))
