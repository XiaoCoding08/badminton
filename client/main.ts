import {cover,Downloads,preload} from './artwork'
import {Room} from './room'
import {playStrike,playThunder} from './racketAudio'
import Phaser from 'phaser'
import './style.css'
import './selection.css'
import {Court,DETAIL} from './game'
import {prepareHighlight} from './ultimate'
import {FIELD} from '../characters/storm/skill'
import {rallyBoost,OVERDRIVE,REAL_STEP} from '../core/match'
import {relayBonus} from '../characters/magician/cards'
import {type Level} from '../core/partner'
import {heroes,type Hero} from '../characters/registry'
import {Selection,showSkillKey,type Mode} from './selection'
import {feeds,speeds,type Settings} from '../core/practice'
import {machinePreview} from './machine'
import './practice.css'

const court=new Court()
const el=(q:string)=>document.querySelector<HTMLElement>(q)!
const main=el('main')
const bindings = [
  ['KeyA','KeyD','KeyW','KeyJ','KeyK','KeyL'],
  ['ArrowLeft','ArrowRight','ArrowUp','KeyO','KeyP','KeyI']
]
const names=[['A','D','W','J','K','L'],['←','→','↑','O','P','I']]
const caps = new Map<string,HTMLElement>()
for(const cap of document.querySelectorAll<HTMLElement>('aside kbd[data-code]')){
  caps.set(cap.dataset.code!,cap)
}
const settings=el('.partner')
const drill:Settings={feed:'clear',speed:'normal'}
machinePreview(el('#feedSetup canvas') as HTMLCanvasElement)
const controls: Array<()=>void>=[]
for(const panel of document.querySelectorAll<HTMLElement>('.feedControls')){
  function options<K extends keyof Settings>(name:K,label:string,items:Record<Settings[K],string>){
    const row=document.createElement('div'),group=document.createElement('div')
    row.append(label,group)
    group.className='choice'
    group.setAttribute('role','group')
    group.setAttribute('aria-label',label)
    for(const key of Object.keys(items) as Settings[K][]){
      const button=document.createElement('button')
      button.textContent=items[key]
      button.onclick=()=>{
        drill[name]=key
        controls.forEach(refresh=>refresh())
        if(!court.atMenu&&court.practice){
          court.practice.configure(drill)
          court.report()
        }
        beep(730,.07)
      }
      controls.push(()=>button.setAttribute('aria-pressed',String(drill[name]===key)))
      group.append(button)
    }
    panel.append(row)
  }
  options('feed','球路',feeds)
  options('speed','速度',speeds)
}
controls.forEach(refresh=>refresh())
let difficulty: Level = 'easy'
const difficulties: Record<Level,string> = { easy:'轻松', normal:'标准', hard:'挑战' }
for(const level of Object.keys(difficulties) as Level[]){
  const button=document.createElement('button')
  button.textContent=difficulties[level]
  button.setAttribute('aria-pressed',String(difficulty===level))
  button.onclick=()=>{
    if(!court.partner)return
    difficulty=level
    court.partner.level=level
    settings.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
  }
  settings.querySelector('.choice')!.append(button)
}
let audio:AudioContext|undefined, muted=false
function unlock(){
  if(!muted&&window.AudioContext){
    audio??=new AudioContext()
    if(audio.state==='suspended')void audio.resume()
  }
}
function beep(hz:number,duration:number,delay=0,end=hz){
  if(muted||!audio)return
  const osc=audio.createOscillator(),amp=audio.createGain()
  const start=audio.currentTime+delay
  osc.type='triangle'
  osc.frequency.setValueAtTime(hz,start)
  osc.frequency.exponentialRampToValueAtTime(end,start+duration)
  amp.gain.setValueAtTime(.16,start)
  amp.gain.exponentialRampToValueAtTime(.001,start+duration)
  osc.connect(amp).connect(audio.destination)
  osc.start(start)
  osc.stop(start+duration)
}
court.playEffect=(e,impact,caster)=>{
  if(impact){
    const machine=court.practice&&impact.kind==='serve'
    if(!muted&&audio)playStrike(audio,impact.kind,impact.x,impact.palm&&!machine,impact.overdrive)
    if(impact.recoil)beep(128,.17,0,44)
    if(court.practice||e!=='win'&&e!=='point')return
  }
  if(e==='field'){
    for(let i=0;i<5;i++)beep(160+i*24,.12,i*.052,68)
  }else if(e==='awaken'&&caster==='engineer'){
    for(let i=0;i<3;i++)beep(135+i*78,.10,i*.055,410+i*110)
    beep(125,.23,.155,55)
  }else if(e==='awaken'&&caster==='magician'){
    ;[523,659,784,1047,1568].forEach((hz,i)=>beep(hz,.19,i*.045))
  }else if(e==='awaken'||e==='strike'||e==='shock'){
    if(!muted&&audio)playThunder(audio,e)
  }else if(e==='charged'){
    beep(988,.24)
    beep(1319,.32,.08)
  }else if(e==='win'||e==='point'){
    const notes=e==='win'?[523,659,784,1047,784,1047]:[659,988]
    notes.forEach((n,i)=>beep(n,.3,.105+i*.11))
  }else if(e==='jump')beep(220,.10,0,440)
  else if(e==='miss')beep(110,.06)
}
function toggle(id:string,active:boolean,title:string){
  const btn=el(id)
  btn.classList.toggle('toggled',active)
  btn.title=title
  btn.setAttribute('aria-label',title)
}
el('#audio').onclick=()=>{
  muted=!muted
  toggle('#audio',muted,muted?'打开音效':'关闭音效')
  unlock()
  beep(784,.19)
}
type Destination=Mode|'home'
let mode:Mode='solo'
let previous:Destination='home'
let target:Destination='solo'
let dialog='',first:0|1=0
const music=el('#bgm') as HTMLAudioElement
music.volume=.22
let musicEnabled=true
try{musicEnabled=localStorage.getItem('shuttle.music')!=='off'}catch{}
function musicButton(){
  toggle('#music',!musicEnabled,musicEnabled?'关闭背景音乐 · Arcade Run':'播放背景音乐 · Arcade Run')
  el('#music').setAttribute('aria-pressed',String(musicEnabled))
}
musicButton()
let musicRequested=false
let interacted=false
function syncMusic(){
  if(!musicEnabled || document.hidden || ['pause','reset','switch','away'].includes(dialog)){
    music.pause()
    return
  }
  // Leave bandwidth to the fighters until the first match, unless explicitly requested.
  if(interacted && music.paused && (!court.atMenu||musicRequested)){
    void music.play().catch((error:DOMException)=>{
      if(error.name==='AbortError')return
      // A blocked play() is retried on the next user gesture.
      el('#music').title='点击播放背景音乐 · Arcade Run'
    })
  }
}
function startMusic(){
  interacted=true
  syncMusic()
}
el('#music').onclick=()=>{
  musicEnabled=!musicEnabled
  musicRequested=musicEnabled
  try{localStorage.setItem('shuttle.music',musicEnabled?'on':'off')}catch{}
  musicButton()
  startMusic()
}
document.addEventListener('click',e=>{
  if(e.target instanceof Element && !e.target.closest('#music,#audio'))startMusic()
})
document.addEventListener('visibilitychange',syncMusic)
const down=new Set<string>()
function startLocal(){
  court.restart(first,mode==='solo'?difficulty:null,mode==='practice'?drill:undefined)
}
let downloads:Downloads|undefined
function matchAssets(){
  return downloads??=new Downloads()
}
function prepareMatch(lineup:Hero[],ready:()=>void){
  // Overlap optional artwork with the action sheets. Never gate room readiness.
  for(const hero of lineup)void prepareHighlight(hero,DETAIL)
  matchAssets().fighters(lineup,()=>selection.afterReveal(ready))
}
const selection=new Selection(([one,two],full)=>{
  prepareMatch(mode==='practice'?[one.hero]:[one.hero,two.hero],()=>{
    court.fullRage=full
    court.lineup=[one.hero,two.hero]
    endSelection()
    startLocal()
    syncMode()
  })
},choice=>room.preview(choice),choice=>room.lock(choice),lineup=>preload.plan(lineup),
  ()=>switchMode(mode==='online'?previous:'home'),()=>{
    unlock()
    beep(850,.1)
  })
function showMenu(picking=false){
  if(!picking)preload.plan([])
  court.online=null
  court.setMenu(true)
  main.classList.add('home')
  el('#live').textContent=''
}
function beginSelection(side:0|1=0){
  modal('')
  showMenu(true)
  main.classList.add('picking')
  setPracticeUI(mode==='practice')
  selection.show(mode,side)
  document.title='羽球对决 · 选择角色'
}
function hideSelection(){
  if(downloads)preload.stop()
  downloads?.cancel()
  downloads=undefined
  selection.hide()
  main.classList.remove('picking')
}
function endSelection(){
  hideSelection()
  court.setMenu(false)
  syncMusic()
  main.classList.remove('home')
  release()
}
const room=new Room({
  select:beginSelection,
  prepare:(lineup,ready)=>prepareMatch(lineup,()=>{
    const status=el('#assetStatus')
    status.textContent='已就绪，等待好友加载…'
    status.hidden=false
    ready()
  }),
  picked:(choice,locked)=>selection.remote(choice,locked),
  lobby(){
    hideSelection()
    showMenu()
    modal('room')
    syncMode()
    document.title='羽球对决 · 好友联机'
  },
  start(session){
    endSelection()
    court.online=session
    modal('')
    court.restart(0,null)
    syncMode()
  },
  exit:()=>switchMode(previous),
  away(blocked){
    if(!court.online||court.match.phase==='over')return
    if(blocked)modal('away')
    else if(dialog==='away')modal('')
  },
  waiting(me,other){
    if(dialog!=='over')return
    el('#action').textContent=me?'等待好友…':other?'好友已准备 · 再来一局':'再来一局'
  }
})
function setPracticeUI(active:boolean){
  main.classList.toggle('training',active)
  el('header .feedControls').hidden=!active
  el('#guideLabel').textContent=active?'练习操作':'对战操作'
}
function syncMode(){
  const online=mode==='online'
  const connected=!!court.online
  settings.hidden=mode!=='solo'
  setPracticeUI(mode==='practice')
  for(const m of ['solo','practice','duo','online'])el('#'+m).setAttribute('aria-pressed',String(mode===m))
  el('#pause').hidden=el('#reset').hidden=online
  el('#leave').hidden=!connected
  document.title=court.atMenu?'羽球对决':'羽球对决 · '+el('#'+mode).textContent
}
syncMode()
function release(){
  down.clear()
  caps.forEach(k=>k.classList.remove('pressed'))
  court.clearKeys()
}
function playerName(side:number){
  if(court.online)return side===court.online.side?'你':'好友'
  return court.partner ? (side===1?'电脑':'你') : (side+1)+'P'
}
function switchMode(next:Destination){
  if(next==='online')previous=court.atMenu?'home':mode
  hideSelection()
  mode=next==='home'?'solo':next
  first=0
  if(next==='online')return room.open()
  room.close()
  if(next!=='home')return beginSelection()
  showMenu()
  modal('')
  syncMode()
}
function chooseMode(next:Destination){
  if(next===mode)return
  target=next
  const m=court.match
  if((court.online&&m.phase!=='over')||
    (mode!=='online'&&m.phase!=='over'&&(m.phase!=='ready'||court.practice?.total||m.players.some(p=>p.points))))modal('switch')
  else switchMode(next)
}
for(const name of ['solo','practice','duo','online'] as const)el('#'+name).onclick=()=>chooseMode(name)
el('#leave').onclick=()=>chooseMode(previous)
el('#home').onclick=()=>chooseMode('home')

const modes=['solo','practice','online'] as const
const menuButtons=Array.from(document.querySelectorAll<HTMLButtonElement>('#modes button:not([hidden])'))
let selected=0
function selectMode(index:number){
  selected=(index+menuButtons.length)%menuButtons.length
  menuButtons.forEach((button,i)=>button.classList.toggle('selected',i===selected))
}
menuButtons.forEach((button,i)=>{
  button.onfocus=()=>selectMode(i)
  button.onpointermove=()=>{
    if(selected!==i)selectMode(i)
  }
  button.onclick=()=>{
    if(!el('#loading').hidden)return
    unlock()
    beep(660,.16)
    beep(990,.2,.07)
    switchMode(modes[i])
  }
})
let beachSelected=false
el('#venue').onclick=()=>{
  beachSelected=!beachSelected
  court.setVenue(beachSelected?'beach':'arena')
  el('#venue span').textContent=beachSelected?'海滨球场':'奥运赛场'
  unlock()
  beep(520,.1)
}
function menuKey(e:KeyboardEvent){
  if(e.repeat)return
  if(['KeyW','ArrowUp','KeyS','ArrowDown'].includes(e.code)){
    e.preventDefault()
    selectMode(selected+(['KeyW','ArrowUp'].includes(e.code)?-1:1))
    menuButtons[selected].focus()
  }else if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
    e.preventDefault()
    el('#venue').click()
  }else if(e.code==='Enter'&&(!(e.target instanceof HTMLButtonElement)||menuButtons.includes(e.target))){
    e.preventDefault()
    menuButtons[selected].click()
  }
}
function modal(kind:string){
  dialog=kind
  syncMusic()
  release()
  court.frozen=!!kind
  const over=kind==='over',reset=kind==='reset',change=kind==='switch',away=kind==='away'
  el('#shade').hidden=!kind||kind==='room'
  toggle('#pause',!!kind,over?'再来一局':kind?'继续比赛':'暂停 (Esc)')
  if(!kind||kind==='room')return
  const m=court.match
  el('#shade h2').textContent=over?playerName(m.server)+' 获胜！':
    change?(target==='home'?'返回主菜单？':court.online?'离开房间？':'切换到'+el('#'+target).textContent+'？'):reset?'重新开始？':away?'比赛暂停':'暂停'
  el('#shade p').textContent=over?court.orderedPlayers.map(p=>p.points).join('  :  ')+'　最长回合 '+m.best+' 拍':
    away?'双方回到游戏页面后自动继续':change&&court.online?'离开后需要重新开房':
    reset||change?(mode==='practice'?'本次练习统计和技能状态将重置':'本局比分将清零'):''
  el('#cancel').hidden=!(reset||change||over)
  el('#cancel').textContent=over?(court.online?'离开房间':'重新选人'):mode==='practice'?'继续练习':'继续比赛'
  el('#action').textContent=over?'再来一局':change?(target==='home'?'返回主菜单':court.online?'离开房间':'切换模式'):reset?'重新开始':away?'离开房间':'继续'
}
function action(){
  if(dialog==='switch')return switchMode(target)
  if(dialog==='away')return switchMode(previous)
  if(dialog==='pause')return modal('')
  if(dialog==='over'&&court.online)return room.rematch()
  if(dialog==='over'||dialog==='reset'){
    first=dialog==='over'?(first?0:1):0
    modal('')
    startLocal()
  }
}
el('#cancel').onclick=()=>dialog==='over'?switchMode(court.online?previous:mode):modal('')
el('#action').onclick=action
function pause(){
  if(dialog==='room')return switchMode(previous)
  if(dialog==='switch')return modal('')
  if(mode!=='online'&&dialog!=='over')modal(dialog?'':'pause')
}
el('#pause').onclick=()=>dialog==='over'?action():pause()
el('#reset').onclick=()=>court.match.phase==='over'?action():modal('reset')
function expand(on:boolean){
  main.classList.toggle('expanded',on)
  toggle('#full',on,on?'退出全屏':'全屏')
}
el('#full').onclick=async()=>{
  if(document.fullscreenElement)await document.exitFullscreen()
  else if(main.classList.contains('expanded'))expand(false)
  else try{await document.documentElement.requestFullscreen()}catch{expand(true)}
}
document.addEventListener('fullscreenchange',()=>expand(!!document.fullscreenElement))
court.report=()=>{
  if(court.atMenu)return
  const m=court.match
  const b=m.ball
  const contact=el('#contact')
  const placement=b.quality==='placed' ? (b.drop?'贴网快吊':'高远压底') : ''
  const defence=b.defence==='drop' ? (b.quality==='perfect'?'精准挡网':b.quality==='weak'?'挡网弹高':'挡网偏高') :
    b.defence==='clear' ? (b.quality==='placed'?'挑球压底':b.quality==='weak'?'被动挑球':'挑回后场') : ''
  const shot=defence || placement || (b.quality==='perfect' ? (b.smash?'完美扣杀':'精准挡网') :
    b.quality==='weak' ? '被动挑球' : b.quality==='low' ? '低点扣杀' : b.smash ? '扣杀' : '')
  const skill=b.skill?heroes[b.skill]:null
  const relay=(b.blackGold?'压轴演出':'幻牌瞬杀')+(b.smash?' · 球速 +'+relayBonus(b.blackGold)+'%':' · 挑起')
  const feedback=b.relay?relay:b.followUp?'火力全开 · 球速 +'+OVERDRIVE.followBonus+'%':b.judgment?'神罚降临 · 球速 +20%':b.skill==='magician'?heroes.magician.skill:skill?[skill.skill,shot].filter(Boolean).join(' · '):shot
  contact.style.borderColor=b.blackGold?'#ffcf51':skill?.color??''
  const meters=el('#meters')
  const practice=court.practice,stats=el('#practiceStats')
  stats.hidden=!practice
  meters.hidden=dialog==='room'
  court.orderedPlayers.forEach((p,i)=>{
    if(practice&&i)return
    const bar=meters.children[i] as HTMLElement
    const key=court.online?(p.side===court.online.side?'L':'好友'):i===1&&court.partner?'电脑':names[i][5]
    const hero=heroes[p.hero??'storm']
    const emperor=p.hero==='storm'
    const hidden=key==='好友'||key==='电脑'
    const card=p.hand[0]==='B'?'黑金王牌':p.hand[0]==='J'?'王牌':'幻影'
    const trigger=p.hand[0]==='N'?'自动':names[court.online?0:i].slice(3,5).join('/')
    const hand=hidden?'手牌 × '+p.hand.length:trigger+' · '+card+'  '+p.hand.length+'/3'
    const trio=bar.querySelector('small')!
    trio.hidden=hidden||p.hero!=='magician'
    if(!trio.hidden){
      const black=p.hand.includes('B')
      trio.classList.toggle('merged',black&&!p.jokers)
      trio.setAttribute('aria-label',(black?'持有黑金王牌，':'')+'王牌累计 '+p.jokers+'/3')
      for(let j=0;j<3;j++)trio.children[j].classList.toggle('lit',j<p.jokers)
    }
    bar.dataset.side=String(p.side)
    bar.dataset.hero=p.hero??''
    bar.className=(p.field||p.hand?'active':p.rage===100?'ready':'')+
      (emperor?' emperor':'')+(p.judgmentReady?' primed':'')+(p.stun?' stun':p.slow?' slow':'')
    bar.style.setProperty('--amount',(p.field?p.field*100/FIELD:p.rage)+'%')
    if(!i)showSkillKey(p.hero??'storm')
    bar.children[0].textContent=(practice?'':(p.side+1)+'P ')+hero.name
    const ready=p.hero==='engineer'?'重炮就绪':emperor&&!practice&&m.phase!=='play'?'天威已满':key.length===1?'按 '+key+' 开大':emperor?'天威已满':'充能已满'
    bar.children[1].textContent=p.stun?'眩晕 · 无法行动':p.pursuit?'追击 · 完美扣杀':p.knock?'击退':p.slow?'减速 · '+OVERDRIVE.slowPercent+'%':
      p.field?(p.judgmentReady?'◆ ':'')+'雷场 '+(Math.ceil(p.field*REAL_STEP*10)/10).toFixed(1)+'s':
      p.hand?hand:p.rage===100?ready:(emperor?'天威 ':'充能 ')+p.rage
  })
  if(practice){
    const {total,good,streak,record,result,feed}=practice
    const values=[good+' / '+total,total?Math.round(100*good/total)+'%':'—',streak,record]
    stats.querySelectorAll('b').forEach((node,i)=>node.textContent=String(values[i]))
    const hint=el('#hint')
    hint.className='combo'
    const loading=m.phase==='ready'
    hint.textContent=loading?'下一球 · '+feeds[feed]:m.last===1?'来球 · '+feeds[feed]:'已击回'
    contact.textContent=loading?result||'准备接球':m.last===0?feedback||(b.drop?'吊球':'高远球'):''
    contact.hidden=!contact.textContent
    contact.className=loading?(!total?'':result==='回球成功'?'block':'weak'):b.quality
    el('#live').textContent=hint.textContent+' '+contact.textContent+' 成功回球 '+good+' / '+total
    return
  }
  contact.hidden=m.phase!=='play'||!feedback
  contact.textContent=feedback
  contact.className=b.skill==='magician'?'normal':b.quality==='perfect' && b.drop ? 'block' : b.quality
  const hint=el('#hint')
  hint.classList.toggle('combo',m.phase==='play')
  const boost=rallyBoost(m.rally)
  hint.classList.toggle('fast',m.phase==='play' && boost>=6)
  const net=court.online
  const who=net?('左侧 '+(net.side+1)+'P · '):''
  const reason=m.reason==='落地'&&placement ? placement : m.ball.smash&&m.reason==='下网'?'扣杀下网':m.reason
  hint.innerHTML=m.phase==='ready'&&net?
    who+(m.server===net.side?'按 <kbd>J</kbd> 发球':'等待好友发球'):
    m.phase==='ready'?
    (m.server===1&&court.partner?'电脑发球':'按 <kbd>'+names[m.server][3]+'</kbd> 发球'):
    m.phase==='point'?'<b>'+playerName(m.server)+' 得分</b> '+reason:
    m.phase==='play'&&boost?m.rally+' 拍连击 <b>球速 +'+boost+'%</b>':''
  el('#live').textContent=court.orderedPlayers.map(p=>p.points).join(' 比 ')+' '+hint.textContent+(contact.hidden?'':' '+feedback)
  if(m.phase==='over')modal('over')
}
function move(){
  bindings.forEach(([left,right],i)=>{
    if(i===1&&mode!=='duo')return
    court.inputs[i].dir=court.view.direction(Number(down.has(right))-Number(down.has(left)))
  })
}
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return
  if(e.code==='Escape'&&!e.repeat){
    if(main.classList.contains('expanded')){if(!document.fullscreenElement)expand(false)}
    else if(selection.visible)el('#pickBack').click()
    else if(dialog==='room'||!court.atMenu)pause()
    return
  }
  if(selection.visible)return selection.key(e)
  if(dialog==='room')return
  if(court.atMenu)return menuKey(e)
  if(court.online&&e.code==='KeyN'){
    if(!e.repeat)room.diagnostics.toggle()
    return
  }
  if(mode==='practice'&&e.code==='Space'){
    e.preventDefault()
    if(!e.repeat&&(!dialog||dialog==='pause'))pause()
    return
  }
  if(dialog&&e.code==='Enter'&&!e.repeat&&!(e.target instanceof HTMLButtonElement)){action();return}
  if(dialog)return
  const side=bindings[0].includes(e.code)?0:1
  if(side===1&&(mode!=='duo'||!bindings[1].includes(e.code)))return
  e.preventDefault()
  if(e.repeat)return
  unlock()
  startMusic()
  down.add(e.code)
  move()
  const k=bindings[side].indexOf(e.code)
  if(k<3||mode!=='duo')caps.get(e.code)?.classList.add('pressed')
  if(k===2)court.inputs[side].jump=true
  if(k===5&&court.orderedPlayers[side].hero==='storm')court.inputs[side].ultimate=true
  if(k===3||k===4)court.inputs[side].shot=k===3?'clear':'drop'
})
window.addEventListener('keyup',e=>{
  down.delete(e.code)
  caps.get(e.code)?.classList.remove('pressed')
  move()
})
window.addEventListener('blur',()=>{
  if(court.atMenu)return
  release()
  const m=court.match
  if(mode!=='online' && !dialog && (court.practice||m.phase==='play' || (court.partner && m.server===1 && m.phase!=='over')))modal('pause')
})
async function boot(){
  const status=el('#loading')
  const sceneReady=new Promise<void>(resolve=>{court.ready=resolve})
  new Phaser.Game({
    type:Phaser.CANVAS,width:480*DETAIL,height:252*DETAIL,parent:'court',pixelArt:true,
    scene:[court],audio:{noAudio:true},input:{keyboard:false,touch:false,mouse:false},banner:false
  })
  await Promise.all([cover(status),sceneReady])
  status.hidden=true
  new Downloads().portraits(()=>{
    selection.preparePortraits()
    preload.start()
  })
}
void boot()
