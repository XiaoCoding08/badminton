import {choices,isHero} from './registry'

// The Vite plugin supplies the exact size of the smaller lossless representation.
export type Picture={url:string,bytes:number}
const portraits=import.meta.glob<Picture>('./*/assets/*.webp',
  {eager:true,query:'?sheet',import:'default'})
export const artwork=choices.map(({hero})=>{
  const file=Object.entries(portraits).find(([path])=>path.startsWith('./'+hero+'/'))
  if(!file)throw Error('Missing portrait for '+hero)
  return {hero,...file[1]}
})
const images=import.meta.glob<Picture>('./*/assets/sprites/*.png',
  {eager:true,query:'?sheet',import:'default'})
const sheets=Object.entries(images).map(([path,picture])=>{
  const [,hero,,,file]=path.split('/')
  if(!isHero(hero)||!file.startsWith(hero+'-'))throw Error('Unknown character sprite '+path)
  return {hero,name:file.slice(hero.length+1,-4),...picture}
})

export const spriteGroups=choices.map(({hero})=>({
  hero,sprites:sheets.filter(sheet=>sheet.hero===hero)
}))
