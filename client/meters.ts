import {heroes,type Hero} from '../characters/registry.ts'
import {SMASH_NOTE,CLEAR_NOTE,DUET} from '../characters/naiwa/skill.ts'
import {FIELD} from '../characters/storm/skill.ts'
import {chargeLimit,OVERDRIVE,REAL_STEP,type Player,type Side} from '../core/match.ts'
import {meterArt} from './meterArt.ts'

type Mode='charge'|'ready'|'field'|'spent'|'pursuit'|'encore'
export interface Meter {
  hero:Hero
  side:Side
  mode:Mode
  progress:number
  label:string
  warning:string
  cards:string
  jokers:number
  duetNotes:number
  encoreHint?:string
  concealed:boolean
}

// Keys belong to the local seat, not the server side. Conceal before rendering
// so neither the artwork nor accessible descriptions reveal an opponent's draw.
export function meterState(p:Player,keys:readonly string[]|null,canCast:boolean,receivingServe=false):Meter{
  const hero=p.hero??'storm'
  const view:Meter={
    hero,side:p.side,mode:'charge',progress:p.rage/chargeLimit(p),label:'',
    warning:p.stun?'眩晕':p.knock?'击退':p.slow?'减速 '+OVERDRIVE.slowPercent+'%':'',
    cards:'',duetNotes:0,jokers:0,concealed:false
  }
  if(hero==='magician'){
    if(!keys){
      view.concealed=true
      view.cards=p.hand?'?':''
      view.progress=0
      view.label=p.hand?'手牌就绪':'抽牌中'
      return view
    }
    view.cards=p.hand
    view.jokers=p.hand==='B'?3:p.jokers
    view.label=!p.hand?'抽牌 '+Math.round(view.progress*100)+'%':p.hand==='N'?'自动 · 幻影':
      keys[3]+'/'+keys[4]+' · '+(p.hand==='B'?'黑金王牌':'王牌')
  }else if(hero==='naiwa'){
    view.duetNotes=p.duetNotes
    if(keys&&receivingServe&&p.rage===100){
      view.label='接发球禁用'
      return view
    }
    view.mode=p.encore?'encore':p.rage===100?'ready':'charge'
    const key=keys&&canCast?keys[5]+' ':''
    if(p.encore&&keys)view.encoreHint=key?'按 '+key+'再笑一次':'免费再笑一次'
    view.label=p.encore?key+'再笑一次':p.rage<100?'笑意 '+p.rage+'%':
      p.duetNotes===DUET?key+'星夜二重奏':key?key+'捧腹大笑':'笑意已满'
  }else if(hero==='engineer'){
    view.mode=p.pursuit?'pursuit':p.rage===100?'ready':'charge'
    view.label=p.pursuit?'追击就绪':p.rage===100?'重炮就绪':'充能 '+p.rage+'%'
  }else if(p.field){
    view.mode=p.judgmentReady?'field':'spent'
    view.label='雷场 '+(Math.ceil(p.field*REAL_STEP*10)/10).toFixed(1)+'s'
    view.progress=p.field/FIELD
  }else if(p.rage===100){
    view.mode='ready'
    view.label=keys&&canCast?keys[5]+' 开启雷场':'天威已满'
  }else view.label='天威 '+p.rage+'%'
  return view
}

// Reuse gradients, emblems and animations through countdowns and charge gains.
export function createMeter(root:HTMLElement,slot:number){
  let previous:Meter|undefined
  let caption:SVGTextElement,clip:SVGRectElement|null,tip:SVGGElement|null
  return (v:Meter)=>{
    const old=previous
    const redraw=!old||old.hero!==v.hero||old.side!==v.side||old.mode!==v.mode||
      old.cards!==v.cards||old.jokers!==v.jokers||old.duetNotes!==v.duetNotes||old.concealed!==v.concealed
    if(redraw){
      root.dataset.hero=v.hero
      root.dataset.side=String(v.side)
      root.dataset.mode=v.mode
      root.innerHTML=meterArt(v,slot)
      caption=root.querySelector<SVGTextElement>('.meterLabel')!
      clip=root.querySelector<SVGRectElement>('.meterFill')
      tip=root.querySelector<SVGGElement>('.meterTip')
    }
    if(redraw||v.progress!==old?.progress){
      if(clip&&tip){
        const x=Number(clip.getAttribute('x'))
        const width=Number(clip.dataset.length)*v.progress
        clip.setAttribute('width',String(width))
        tip.setAttribute('transform','translate('+(x+width)+' 0)')
        tip.style.display=width>0?'':'none'
      }
    }
    if(redraw||v.label!==old?.label||v.warning!==old?.warning||v.progress!==old?.progress){
      caption.textContent=v.warning||v.label
      root.classList.toggle('impaired',!!v.warning)
      const extra=v.hero==='naiwa'?'，'+
        (v.duetNotes===DUET?'黄青音符已集齐':v.duetNotes===SMASH_NOTE?'已有黄色扣杀音符':
          v.duetNotes===CLEAR_NOTE?'已有青色高远球音符':'待收集黄青音符'):v.hero==='magician'&&!v.concealed?
        '，手牌 '+v.cards.length+' 张，王牌累计 '+v.jokers+'/3'+(v.cards==='B'?'，持有黑金王牌':'')+
        (v.progress===1?'，出牌后立即补牌':''):
        v.mode==='field'?'，神罚可用':v.mode==='spent'?'，神罚已用':''
      root.setAttribute('aria-label',(v.side+1)+'P '+heroes[v.hero].name+'，'+v.label+extra+(v.warning?'，'+v.warning:''))
    }
    previous=v
  }
}
