import {choices,heroes,type Choice,type Hero} from '../characters/registry'
import {type Side} from '../core/match'
import {surface} from './pixels'

const el=(q:string)=>document.querySelector<HTMLElement>(q)!
const screen=el('#selection')
const full=el('#fullRage') as HTMLInputElement
const buttons=[el('#fight'),el('#fightRight')] as HTMLButtonElement[]
const names=screen.querySelectorAll<HTMLElement>('.fighterName')
const portraits=screen.querySelectorAll<HTMLCanvasElement>('.fighter canvas')
const faces:Partial<Record<Hero,HTMLCanvasElement>>={}
const sides=[0,1] as const
export type Mode='solo'|'duo'|'online'|'practice'
const indexOf=(pick:Choice|null)=>choices.findIndex(c=>c.hero===pick?.hero)

export class Selection {
  private portraitsReady=false
  private mode:Mode='solo'
  private side:Side=0
  // Index 0 is always the local player's screen position, even for the guest.
  private choices:[Choice|null,Choice|null]=[null,null]
  private locked=[false,false]
  private tiles:HTMLButtonElement[]=[]
  get visible(){return !screen.hidden}

  constructor(private done:(picks:[Choice,Choice],full:boolean)=>void,
    private preview:(choice:Choice|null)=>void,private lock:(choice:Choice)=>void,
    private warm:(hero:Hero)=>void,back:()=>void,private sound:()=>void){
    el('#pickBack').onclick=back
    sides.forEach(i=>buttons[i].onclick=()=>this.confirm(i))
    for(const choice of choices){
      const hero=choice.hero
      const tile=document.createElement('button')
      tile.innerHTML='<canvas width="420" height="216"></canvas><b>'+heroes[hero].name+'</b><i></i><i></i>'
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
    if(this.visible){
      if(this.mode==='online'&&this.locked[1]&&this.choices[1])this.warm(this.choices[1].hero)
      this.render()
    }
  }
  private get active():Side{return this.mode==='duo'&&this.locked[0]?1:0}
  show(mode:Mode,side:Side=0){
    this.mode=mode
    this.side=side
    const net=mode==='online'
    this.choices=[choices[side],choices[1-side]]
    this.locked=[false,mode==='solo'||mode==='practice']
    screen.hidden=false
    screen.dataset.mode=mode
    el('#pickMode').classList.toggle('connected',net)
    el('#pickMode').textContent=net?'已连接 · '+(side+1)+'P':mode==='practice'?'发球机练习':mode==='solo'?'人机陪练':'本地双人'
    el('.draftBar h2').textContent=mode==='practice'?'练习设置':'角色选择'
    el('#pickBack').textContent=net?'‹　离开房间':'‹　返回'
    el('#secondKey').hidden=mode!=='duo'
    el('#fullOption').hidden=net
    this.render()
  }
  hide(){screen.hidden=true}
  remote(choice:Choice|null,locked:boolean){
    if(this.mode!=='online'||this.locked[1])return
    if(locked&&choice&&this.portraitsReady)this.warm(choice.hero)
    this.choices[1]=choice
    this.locked[1]=locked
    this.render()
  }
  private choose(i:Side,choice:Choice|null){
    if(this.locked[i]||(i===1&&this.mode!=='duo'))return
    if(this.choices[i]?.hero===choice?.hero)return
    this.choices[i]=choice
    if(this.mode==='solo'&&choice)this.choices[1]=choices[(indexOf(choice)+1)%choices.length]
    this.render()
    if(this.mode==='online')this.preview(choice)
  }
  private confirm(i:Side){
    if(this.locked[i]||(i===1&&this.mode!=='duo'))return
    const choice=this.choices[i]
    if(!choice)return this.choose(i,choices[this.side===i?0:1])
    this.sound()
    this.locked[i]=true
    this.render()
    if(this.mode==='online'||this.mode==='duo')this.warm(choice.hero)
    if(this.mode==='online')return this.lock(choice)
    const [left,right]=this.choices
    if(left&&right&&this.locked.every(Boolean))this.done([left,right],this.mode!=='practice'&&full.checked)
  }
  private render(){
    const duo=this.mode==='duo'
    for(const i of sides){
      if(i&&this.mode==='practice')continue
      const choice=this.choices[i],locked=this.locked[i],mine=!i||duo
      const number=i===this.side?1:2
      const who=duo?number+'P':!i?'我方':this.mode==='solo'?'电脑':'好友'
      const name=names[i],canvas=portraits[i]
      const hero=choice?.hero??choices[number-1].hero
      if(canvas.dataset.hero!==hero){
        canvas.width=960
        canvas.height=830
        const face=faces[hero]
        if(face){
          canvas.getContext('2d')!.drawImage(face,0,0)
          canvas.dataset.hero=hero
        }else delete canvas.dataset.hero
      }
      canvas.parentElement!.classList.toggle('undecided',!choice)
      name.querySelector('i')!.textContent=number+'P'
      name.querySelector('strong')!.textContent=choice?heroes[choice.hero].name:'待选择'
      name.dataset.team=String(number)
      const status=el(i?'#pickRight':'#pickLeft')
      status.textContent=who+' · '+(locked?'已锁定':choice?'预选中':'选人中')
      status.parentElement!.classList.toggle('locked',locked)
      const button=buttons[i]
      button.disabled=!this.portraitsReady||!mine||locked
      button.textContent=locked?'✓ 已锁定':!mine?'等待锁定':!choice?'重新预选':this.mode==='practice'?'开始练习':'锁定角色'
      el(i?'#rightKeys':'#leftKeys').textContent=!mine?
        (this.mode==='solo'?'自动准备':locked?'等你锁定后开赛':'双方锁定后开赛'):locked?'等待对方锁定':
        i?'← → 切换　O 确认　P 取消':'A D 切换　J 确认　K 取消'
    }
    const hero=this.choices[this.active]?.hero??'storm'
    screen.dataset.hero=hero
    el('#skillKey').textContent=heroes[hero].skill
    el('.skillBar strong').textContent=heroes[hero].skill
    el('#skillText').innerHTML=heroes[hero].description
    this.tiles.forEach((tile,index)=>{
      tile.disabled=!this.portraitsReady||this.locked[this.active]
      tile.setAttribute('aria-pressed',String(indexOf(this.choices[this.active])===index))
      const cursors=tile.querySelectorAll('i')
      for(const i of sides){
        const tag=i===this.side?'1P':'2P'
        cursors[i].dataset.team=tag[0]
        cursors[i].textContent=!(i&&this.mode==='practice')&&indexOf(this.choices[i])===index?tag:''
      }
    })
  }
  key(e:KeyboardEvent){
    if(!this.portraitsReady)return
    if(e.code==='Enter'&&e.target instanceof HTMLButtonElement&&!el('#portraits').contains(e.target))return
    const duo=this.mode==='duo'
    const i:Side=duo&&['ArrowLeft','ArrowRight','KeyO','KeyP'].includes(e.code)?1:0
    if(!['KeyA','KeyD','ArrowLeft','ArrowRight','KeyJ','KeyK','Enter',...(duo?['KeyO','KeyP']:[])].includes(e.code))return
    e.preventDefault()
    if(e.repeat)return
    if(e.code==='Enter')return this.confirm(this.active)
    if(e.code==='KeyJ'||e.code==='KeyO')return this.confirm(i)
    if(e.code==='KeyK'||e.code==='KeyP')return this.choose(i,null)
    const direction=e.code==='KeyA'||e.code==='ArrowLeft'?-1:1
    const index=this.choices[i]?indexOf(this.choices[i]):(i===this.side?0:1)
    this.choose(i,choices[(index+direction+choices.length)%choices.length])
  }
}
