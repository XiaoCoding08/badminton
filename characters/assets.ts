import {choices,isHero} from './registry'

// Vite embeds sheets in the offline HTML. The server build emits hashed URLs.
const images=import.meta.glob<string>('./*/assets/sprites/*.{webp,png}',
  {eager:true,query:'?inline',import:'default'})
const sheets=Object.entries(images).map(([path,url])=>{
  const [,hero,,,file]=path.split('/')
  if(!isHero(hero)||!file.startsWith(hero+'-'))throw Error('Unknown character sprite '+path)
  const key=file.slice(0,file.lastIndexOf('.'))
  return {hero,key,name:key.slice(hero.length+1),url}
})

export const spriteGroups=choices.map(({hero})=>({
  hero,sprites:sheets.filter(sheet=>sheet.hero===hero)
}))
