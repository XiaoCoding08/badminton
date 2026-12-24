import {MAX_SHOCK,shockPercent} from './skill.ts'

export const config={
  name:'雷霆帝君',skill:'万雷天牢',color:'#5cf5ff',
  highlight:'神罚降临',
  description:[
    `回球攒满<b>天威</b>，开雷场后每拍引雷。<br>落雷命中减速 <b>${shockPercent(1)}%</b>，最多叠 ${MAX_SHOCK} 层。`,
    '雷场内首次<b>完美扣杀</b>化作闪电，<br>球速更快，落雷范围更大。'
  ],
  tip:'跑出雷圈，起跳躲不掉',
  crop:1,thumbnailX:225,
  // Face center and full-strip zoom in the 480 × 240 draft image.
  portrait:{x:311,y:75,zoom:1.12,title:'THUNDER PRISON',ink:'#142977'}
} as const
