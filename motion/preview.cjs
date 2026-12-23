const {mkdirSync}=require('node:fs')
const {join}=require('node:path')

// Exporters change cwd to their source directory. Keep review media out of it.
module.exports=function preview(hero,action){
  const dir=join(__dirname,'..','previews','characters',hero,action)
  mkdirSync(dir,{recursive:true})
  return name=>join(dir,name)
}
