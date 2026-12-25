import {choices,heroes,type Choice,type Hero} from '../characters/registry'
import {type Side} from '../core/match'
import {surface} from './pixels'

const el=(q:string)=>document.querySelector<HTMLElement>(q)!
const screen=el('#selection')
const full=el('#fullRage') as HTMLInputElement
const fight=el('#fight') as HTMLButtonElement
const names=screen.querySelectorAll<HTMLElement>('.fighterName')
const portraits=screen.querySelectorAll<HTMLCanvasElement>('.fighter canvas')
const faces:Partial<Record<Hero,HTMLCanvasElement>>={}
const sides=[0,1] as const
const revealMs=3500
export type Mode='solo'|'duo'|'online'|'practice'
const indexOf=(pick:Choice|null)=>choices.findIndex(c=>c.hero===pick?.hero)
export function showSkillKey(hero:Hero){
  el('#skillKey').textContent=heroes[hero].skill
  el('#skillTrigger').textContent=hero==='naiwa'?'笑意满后回球':hero==='engineer'?'充满后跳起扣杀':hero==='magician'?'地面回球自动出牌':'天威满后开雷场'
  el('aside kbd[data-code=KeyL]').hidden=hero!=='storm'&&hero!=='naiwa'
}

export class Selection {
  private portraitsReady=false
  private revealUntil=0
  private revealTimer?:number
  private revealAnimation?:Animation
  private mode:Mode='solo'
  private side:Side=0
  // Index 0 is always the local player's screen position, even for the guest.
  private choices:[Choice|null,Choice|null]=[null,null]
  private locked=[false,false]
  private tiles:HTMLButtonElement[]=[]
  get visible(){return !screen.hidden}

  constructor(private done:(picks:[Choice,Choice],full:boolean)=>void,
    private preview:(choice:Choice|null)=>void,private lock:(choice:Choice)=>void,
    private warm:(lineup:Hero[])=>void,back:()=>void,private sound:()=>void){
    el('#pickBack').onclick=()=>this.pickingCpu?this.reselectPlayer():back()
    fight.onclick=()=>this.confirm(this.active)
    for(const choice of choices){
      const hero=choice.hero
      const tile=document.createElement('button')
      tile.innerHTML='<canvas width="420" height="216"></canvas><b>'+heroes[hero].name+'</b><i></i>'
      tile.setAttribute('aria-label',heroes[hero].name)
      tile.onclick=()=>this.choose(this.active,choice)
      el('#portraits').append(tile)
      this.tiles.push(tile)
    }
  }
  preparePortraits(){
    choices.forEach(({hero},index)=>{
      const image=el('#'+hero+'Art') as HTMLImageElement
      const tile=this.tiles[index]
      // Frame each panorama, then mirror the
      // local portrait so the players face each other across the court.
      const base=surface(960,830)
      base.imageSmoothingEnabled=true
      base.imageSmoothingQuality='high'
      const width=image.naturalHeight*960/830
      base.translate(960,0)
      base.scale(-1,1)
      const offset=(image.naturalWidth-width)*heroes[hero].crop
      base.drawImage(image,offset,0,width,image.naturalHeight,0,0,960,830)
      faces[hero]=base.canvas
      const thumb=tile.querySelector('canvas')!.getContext('2d')!
      const x=heroes[hero].thumbnailX
      thumb.drawImage(base.canvas,x,55,700,360,0,0,420,216)
    })
    this.portraitsReady=true
    if(this.visible)this.render()
  }
  private get active():Side{return (this.mode==='duo'||this.mode==='solo')&&this.locked[0]?1:0}
  private get pickingCpu(){return this.mode==='solo'&&this.locked[0]&&!this.locked[1]}
  private reselectPlayer(){
    this.locked[0]=false
    this.render()
  }
  show(mode:Mode,side:Side=0){
    this.mode=mode
    this.side=side
    const net=mode==='online'
    this.choices=[choices[side],choices[1-side]]
    this.locked=[false,mode==='practice']
    screen.hidden=false
    screen.dataset.mode=mode
    el('#pickMode').classList.toggle('connected',net)
    el('#pickMode').textContent=net?'已连接 · '+(side+1)+'P':mode==='practice'?'发球机练习':mode==='solo'?'人机陪练':'本地双人'
    el('.draftBar h2').textContent=mode==='practice'?'练习设置':'角色选择'
    el('#pickBack').textContent=net?'‹　离开房间':'‹　返回'
    screen.dataset.phase=mode==='practice'?'practice':'pick'
    el('#fullOption').hidden=net
    this.render()
  }
  hide(){
    clearTimeout(this.revealTimer)
    this.revealAnimation?.cancel()
    this.revealUntil=0
    screen.hidden=true
  }
  private reveal(){
    for(const i of sides)this.portrait(i)
    screen.dataset.phase='vs'
    el('.draftBar h2').textContent='对阵揭晓'
    if(this.mode==='solo')el('#pickBack').textContent='‹　返回'
    this.revealUntil=performance.now()+revealMs
    // Jitter each step within its own interval so the bar never moves backwards.
    const frames=Array.from({length:9},(_,i)=>{
      const fraction=(i===0||i===8?i:i+Math.random()-.5)/8
      return {transform:'scaleX('+fraction+')',easing:'ease-out'}
    })
    this.revealAnimation=el('.revealTrack i').animate(frames,{duration:revealMs-150,fill:'forwards'})
  }
  // Load on the VS screen. A slow download already covers the reveal time.
  afterReveal(ready:()=>void){
    const remaining=this.revealUntil-performance.now()
    if(remaining>0)this.revealTimer=window.setTimeout(ready,remaining)
    else ready()
  }
  remote(choice:Choice|null,locked:boolean){
    if(this.mode!=='online'||this.locked[1])return
    this.choices[1]=choice
    this.locked[1]=locked
    this.render()
  }
  private choose(i:Side,choice:Choice|null){
    if(i!==this.active||this.locked[i])return
    if(this.choices[i]?.hero===choice?.hero)return
    this.choices[i]=choice
    this.render()
    if(this.mode==='online')this.preview(choice)
  }
  private confirm(i:Side){
    if(i!==this.active||this.locked[i])return
    const choice=this.choices[i]
    if(!choice)return this.choose(i,choices[this.side===i?0:1])
    this.sound()
    this.locked[i]=true
    this.render()
    if(this.mode==='online')return this.lock(choice)
    const [left,right]=this.choices
    if(left&&right&&this.locked.every(Boolean))this.done([left,right],this.mode==='practice'?(el('#practiceFullRage') as HTMLInputElement).checked:full.checked)
  }
  private portrait(i:Side){
    const number=i===this.side?1:2
    const choice=this.choices[i]
    const hero=choice?.hero??choices[number-1].hero
    const canvas=portraits[i],face=faces[hero]
    if(face&&canvas.dataset.hero!==hero){
      canvas.width=face.width
      canvas.height=face.height
      canvas.getContext('2d')!.drawImage(face,0,0)
      canvas.dataset.hero=hero
    }
    canvas.parentElement!.classList.toggle('undecided',!choice)
    const name=names[i]
    name.dataset.team=String(number)
    name.querySelector('i')!.textContent=i&&this.mode==='solo'?'CPU':number+'P'
    name.querySelector('strong')!.textContent=choice?heroes[hero].name:'待选择'
  }
  private render(){
    const practice=this.mode==='practice'
    const both=this.locked.every(Boolean)
    if(both&&!practice)return this.reveal()
    if(this.portraitsReady&&!both){
      const picks=practice?this.choices.slice(0,1):this.choices
      this.warm(picks.flatMap(choice=>choice?[choice.hero]:[]))
    }
    this.renderPicker()
  }
  private renderPicker(){
    const practice=this.mode==='practice'
    const i=this.active,choice=this.choices[i],locked=this.locked[i]
    const number=i===this.side?1:2
    const cpu=this.pickingCpu
    const badge=cpu?'CPU':number+'P'
    const hero=choice?.hero??choices[number-1].hero
    const info=heroes[hero]
    if(practice)this.portrait(0)
    if(i===0)showSkillKey(hero)
    screen.dataset.hero=hero
    screen.classList.toggle('undecided',!choice)
    screen.style.setProperty('--hero',info.color)
    const title=el('.heroName')
    title.dataset.team=String(number)
    title.querySelector('i')!.textContent=badge
    title.querySelector('strong')!.textContent=choice?info.name:'待选择'
    el('.skillTitle strong').textContent=info.skill
    el('.skillTitle small').textContent=info.portrait.title
    el('#skillEffect').innerHTML=choice?info.description[0]:'点击下方角色，查看海报和技能。'
    el('#highlightName').textContent=info.highlight
    el('#highlightEffect').innerHTML=choice?info.description[1]:''
    el('#ultimateKey').textContent=i?'I':'L'
    const magician=hero==='magician'
    el('#skillVerb').textContent=hero==='naiwa'?'大笑回球':'开雷场'
    const passive=hero==='engineer'
    el('#manualSkill').hidden=cpu||passive||magician
    el('#cpuSkill').hidden=!cpu
    el('#cpuSkill').textContent=info.tip
    el('#passiveSkill').hidden=cpu||!passive
    el('#cardSkill').hidden=cpu||!magician
    const smash=i?'O':'J'
    el('#cardSkill').textContent='地面 '+smash+'/'+(i?'P':'K')+' 出牌，跳杀留牌'
    el('#passiveSkill').textContent='跳到高点，按 '+smash+' 扣杀'
    el('#feedSkill').textContent=hero==='naiwa'?'笑意满后按 L 回球，金圈扣杀，青圈挑高':passive?'回球充满橙条后，跳起按 J 打出重炮':magician?'地面按 J 或 K 自动出牌，勾选满充可试王牌':'天威攒满后按 L 开雷场，回球就能召唤落雷'
    const status=el('#pickLeft')
    if(this.mode==='online')status.textContent=locked?'等待好友锁定…':this.locked[1]?'好友已锁定':'好友选人中'
    else if(this.mode==='duo')status.textContent=number+'P 选择角色'
    else if(practice)status.textContent=locked?'我方 · 已锁定':choice?'我方 · 预选中':'我方 · 选人中'
    else {
      el('#pickBack').textContent=cpu?'‹　重选我方':'‹　返回'
      status.textContent=cpu?'2 / 2　选择电脑对手':'1 / 2　选择你的角色'
    }
    status.parentElement!.classList.toggle('locked',locked)
    fight.disabled=!this.portraitsReady||locked
    fight.textContent=locked?'✓ 已锁定':!choice?'重新预选':practice?'开始练习':cpu?'确认对手':'锁定角色'
    el('#leftKeys').textContent=locked?'':cpu?'A D 切换　J 确认　K 上一步':
      i?'← → 切换　O 确认　P 取消':'A D 切换　J 确认　K 取消'
    this.tiles.forEach((tile,index)=>{
      const selected=indexOf(choice)===index
      el('#'+choices[index].hero+'Art').hidden=choices[index].hero!==hero||!this.portraitsReady
      tile.disabled=!this.portraitsReady||locked
      tile.setAttribute('aria-pressed',String(selected))
      const tag=tile.querySelector('i')!
      tag.dataset.team=String(number)
      tag.textContent=selected?badge:''
    })
  }
  key(e:KeyboardEvent){
    if(!this.portraitsReady||this.locked.every(Boolean))return
    if(e.code==='Enter'&&e.target instanceof HTMLButtonElement&&!el('#portraits').contains(e.target))return
    const duo=this.mode==='duo'
    const i:Side=duo?(['ArrowLeft','ArrowRight','KeyO','KeyP'].includes(e.code)?1:0):this.active
    if(!['KeyA','KeyD','ArrowLeft','ArrowRight','KeyJ','KeyK','Enter',...(duo?['KeyO','KeyP']:[])].includes(e.code))return
    e.preventDefault()
    if(e.repeat)return
    if(e.code==='Enter')return this.confirm(this.active)
    if(e.code==='KeyJ'||e.code==='KeyO')return this.confirm(i)
    if(e.code==='KeyK'&&this.pickingCpu)return this.reselectPlayer()
    if(e.code==='KeyK'||e.code==='KeyP')return this.choose(i,null)
    const direction=e.code==='KeyA'||e.code==='ArrowLeft'?-1:1
    const index=this.choices[i]?indexOf(this.choices[i]):(i===this.side?0:1)
    this.choose(i,choices[(index+direction+choices.length)%choices.length])
  }
}
