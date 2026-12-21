import {OVERDRIVE} from './skill.ts'

export const config={
  name:'天才机械师',skill:'霸王重炮',color:'#ffb052',
  description:`接下来 3 次扣杀球速提高 ${OVERDRIVE.speedBonus}%。<br>接球者被击退，移速降低 ${OVERDRIVE.slowPercent}%，持续 ${OVERDRIVE.slowSeconds} 秒。`,
  tip:'机械师强化三次扣杀，接球会被击退并减速。',
  crop:.52,thumbnailX:90,
  // Eye position and zoom in the 480 × 240 draft image.
  portrait:{x:239,y:70,zoom:3.5,title:'OVERDRIVE',ink:'#b1390c'}
} as const
