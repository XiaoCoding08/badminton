export const heroes = {
  storm:{name:'雷霆帝君',skill:'万雷天牢',color:'#5cf5ff'},
  magician:{name:'幻牌魔术师',skill:'三重幻影',color:'#d5bcff'},
  engineer:{name:'天才机械师',skill:'霸王重炮',color:'#ffb052'}
} as const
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
