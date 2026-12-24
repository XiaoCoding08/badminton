import {relayBonus} from './cards.ts'

export const config={
  name:'幻牌魔术师',skill:'虚实之间',color:'#d5bcff',
  description:'普通牌回球自动产生幻影，跳杀留牌。王牌在地面回球时自动触发瞬移扣杀。<br>每 3 张王牌，第 3 张升级为黑金牌，打出时触发「压轴演出」。',
  tip:'普通牌自动用，扣杀留牌。地面 J/K 触发王牌瞬杀 +'+relayBonus(false)+'%，黑金王牌「压轴演出」 +'+relayBonus(true)+'%。',
  crop:1,thumbnailX:90,
  // Face center and full-strip zoom in the 480 × 240 draft image.
  portrait:{x:343,y:68,zoom:1.17,title:'SLEIGHT OF HAND',ink:'#51268c'}
} as const
