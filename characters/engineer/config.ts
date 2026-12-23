import {OVERDRIVE} from './skill.ts'

export const config={
  name:'天才机械师',skill:'霸王重炮',color:'#ffb052',
  description:`充满后下一次扣杀加速 ${OVERDRIVE.speedBonus}%，击退并减速对手。挡网必弹高。<br>接回后下一拍完美扣杀触发「火力全开」，免费强化，球速 +${OVERDRIVE.followBonus}%。`,
  tip:'重炮会让挡网必定弹高。对手接回后，下一拍完美扣杀可免费追击。',
  crop:.52,thumbnailX:90,
  // Face center and full-strip zoom in the 480 × 240 draft image.
  portrait:{x:249,y:68,zoom:1.15,title:'OVERDRIVE',ink:'#b1390c'}
} as const
