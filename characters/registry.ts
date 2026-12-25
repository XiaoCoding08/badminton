import naiwa from './naiwa/index.ts'
import storm from './storm/index.ts'
import magician from './magician/index.ts'
import engineer from './engineer/index.ts'

// Insertion order is the draft order. Keep the registry usable without a DOM.
export const heroes={storm,magician,engineer,naiwa} as const
export type Hero = keyof typeof heroes
export type Lineup = [Hero,Hero]
export function isHero(id:unknown):id is Hero{
  return typeof id==='string' && Object.hasOwn(heroes,id)
}

export type Choice={hero:Hero}
export const choices:Choice[]=(Object.keys(heroes) as Hero[]).map(hero=>({hero}))
export function isChoice(value:unknown):value is Choice{
  return !!value&&typeof value==='object'&&'hero' in value&&isHero(value.hero)
}
