// Run after npm run build:socket with Playwright on NODE_PATH and Chrome installed.
const {chromium}=require('playwright')
const {createServer}=require('../out/server.cjs')
const {once}=require('node:events')
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')

async function test(){
 const server=createServer()
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const origin='http://127.0.0.1:'+server.address().port
 let browser
 try{
  browser=await chromium.launch({channel:'chrome',headless:true})
  const errors=[]
  async function open(url=origin,{saveData=true,setup}={}){
   const page=await browser.newPage()
   page.setDefaultTimeout(12000)
   await page.addInitScript(saveData=>{
     Object.defineProperty(navigator,'connection',{value:{effectiveType:'4g',saveData}})
   },saveData)
   if(setup)await setup(page)
   page.on('pageerror',e=>errors.push(e.message))
   const files=[]
   page.on('request',r=>files.push(new URL(r.url()).pathname.split('/').pop()))
   await page.goto(url,{waitUntil:'domcontentloaded'})
   await page.waitForSelector('#playSolo:visible')
   const actions=hero=>files.filter(n=>n.startsWith(hero+'-')&&!/palace|theatre|workshop/.test(n))
   assert.equal(files.some(n=>n.endsWith('.ogg')),false)
   if(saveData)for(const id of ['storm','magician','engineer'])assert.equal(actions(id).length,0)
   return {page,actions,files}
  }
  const playing='main:not(.home) #court canvas'
  async function checkPicker(page,hero,skill,team){
   assert.deepEqual(await page.locator('.panorama img:visible').evaluateAll(images=>images.map(i=>i.id)),[hero+'Art'])
   assert.equal(await page.innerText('.skillTitle strong'),skill)
   const intro=page.locator('#skillText')
   assert.equal(await intro.locator('#highlightName').innerText(),{storm:'神罚降临',magician:'压轴演出',engineer:'火力全开'}[hero])
   const lines=await intro.locator('span').evaluateAll(parts=>parts.map(part=>
     Math.round(part.getBoundingClientRect().height/parseFloat(getComputedStyle(part).lineHeight))))
   assert.deepEqual(lines,[2,2],hero+' skill description should fit four lines')
   assert.equal(await page.isVisible('#cpuSkill'),team==='CPU')
   const controls=page.locator('.skillControls span:visible')
   assert.ok(await controls.evaluate(e=>e.offsetHeight<=2*parseFloat(getComputedStyle(e).fontSize)),hero+' controls should fit one line')
   assert.deepEqual(await page.locator('#portraits i:visible').allTextContents(),[team])
   assert.equal(await page.isVisible('.showdown'),false)
   assert.equal(await page.isVisible('.fighterName'),false)
  }
  async function checkVersus(page,left,right){
   await page.waitForSelector('#selection[data-phase=vs] .versus')
   assert.deepEqual(await page.locator('.fighterName strong:visible').allTextContents(),[left,right])
   assert.deepEqual(await page.locator('.fighter canvas').evaluateAll(nodes=>nodes.map(c=>
    c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[3])),[255,255])
   assert.equal(await page.isVisible('.pickDeck'),false)
   assert.equal(await page.isVisible('.skillBar'),false)
  }
  const warm=await open(origin,{saveData:false})
  await warm.page.waitForFunction(()=>performance.getEntriesByType('resource').filter(
    r=>/\/(storm|magician|engineer)-/.test(r.name)&&!/theatre|palace|workshop/.test(r.name)).length>=33)
  assert.equal(await warm.page.isVisible('#assetStatus'),false)
  await warm.page.click('#playSolo')
  await warm.page.click('#portraits button:nth-child(2)')
  await checkPicker(warm.page,'magician','虚实之间','1P')
  await warm.page.click('#fight')
  await checkPicker(warm.page,'magician','虚实之间','CPU')
  assert.match(await warm.page.innerText('#cpuSkill'),/假球/)
  await warm.page.keyboard.press('d')
  await warm.page.keyboard.press('k')
  await checkPicker(warm.page,'magician','虚实之间','1P')
  await warm.page.keyboard.press('j')
  await checkPicker(warm.page,'engineer','霸王重炮','CPU')
  const finale=file=>file.startsWith('grand-finale-')&&file.endsWith('.png')
  assert.equal(warm.files.filter(finale).length,0)
  const lockedAt=await warm.page.evaluate(()=>performance.now())
  await warm.page.keyboard.press('j')
  await checkVersus(warm.page,'幻牌魔术师','天才机械师')
  await warm.page.waitForSelector('.revealTrack:visible')
  await warm.page.waitForFunction(()=>{
    const width=document.querySelector('.revealTrack i').getBoundingClientRect().width
    return width>0&&width<document.querySelector('.revealTrack').getBoundingClientRect().width
  })
  await warm.page.waitForSelector(playing)
  assert.ok(await warm.page.evaluate(()=>performance.now())-lockedAt>=3000)
  for(const [hero,count] of [['storm',14],['magician',12],['engineer',7]])
    assert.equal(warm.actions(hero).length,count)
  assert.equal(warm.files.filter(finale).length,1)
  await warm.page.close()
  console.log('Idle menu prefetch and cached selection passed')

  let unblock
  const stalled=new Promise(resolve=>{unblock=resolve})
  let started
  const requested=new Promise(resolve=>{started=resolve})
  const early=await open(origin,{saveData:false,setup:p=>p.route('**/engineer-smash-*',async route=>{
    started()
    await stalled
    await route.continue().catch(()=>{})
  })})
  await early.page.click('#playPractice')
  await early.page.click('#portraits button:nth-child(3)')
  await Promise.race([requested,early.page.waitForTimeout(5000)])
  assert.equal(early.actions('engineer').length,7)
  assert.equal(await early.page.isVisible('#assetStatus'),false)
  await early.page.click('#fight')
  await early.page.waitForSelector('#assetStatus:visible')
  assert.ok(await early.page.isVisible('#selection'))
  assert.equal(await early.page.isVisible('.versus'),false)
  unblock()
  await early.page.waitForSelector(playing)
  assert.equal(early.actions('engineer').length,7)
  await early.page.close()
  console.log('In-flight preselection request reused at lock')

  const {page,actions,files}=await open()
  await page.click('#music')
  await page.click('#playPractice')
  await page.click('#portraits button:nth-child(3)')
  let attempts=0
  await page.route('**/engineer-smash-*',route=>++attempts===1?route.abort():route.continue())
  await page.click('#fight')
  await page.waitForSelector(playing)
  assert.equal(attempts,2)
  assert.equal(actions('engineer').length,8)
  assert.equal(actions('storm').length+actions('magician').length,0)
  assert.equal(files.filter(finale).length,0)
  assert.ok(!files.some(n=>n.endsWith('.ogg')))
  await page.keyboard.press('Space')
  await page.waitForSelector('#shade:visible')
  await page.close()
  console.log('Practice, music off and single-file retry passed')

  const solo=await open()
  await solo.page.click('#playSolo')
  await solo.page.click('#portraits button:nth-child(2)')
  await solo.page.click('#fight')
  await solo.page.click('#portraits button:nth-child(3)')
  await solo.page.click('#fight')
  await checkVersus(solo.page,'幻牌魔术师','天才机械师')
  await solo.page.waitForSelector(playing)
  await solo.page.waitForSelector('#meters div:nth-child(2)[aria-label*="天才机械师"] .meterLabel')
  assert.equal(solo.actions('magician').length,12)
  assert.equal(solo.files.filter(finale).length,1)
  assert.equal(solo.actions('engineer').length,7)
  assert.equal(solo.actions('storm').length,0)
  await solo.page.waitForFunction(()=>document.querySelector('#bgm').currentTime>0)
  await solo.page.close()
  console.log('Solo and delayed music passed')

  async function pair(h,g){
   await h.click('#proceed')
   await h.waitForFunction(()=>document.querySelector('#code').value.length===6)
   await g.click('#join')
   await g.fill('#paste',await h.inputValue('#code'))
   await g.click('#proceed')
   for(const p of [h,g])await p.waitForSelector('#fight:enabled')
  }
  // Both players can finish loading before either has locked. A slow unused
  // hero must not block start, and preloading must never send assetsReady.
  let resume
  const unused=new Promise(resolve=>{resume=resolve})
  const prepared=await open(origin,{saveData:false,setup:p=>p.route('**/storm-smash-*',async route=>{
    await unused
    await route.continue().catch(()=>{})
  })})
  const peer=await open(origin,{saveData:false})
  for(const p of [prepared.page,peer.page])await p.click('#playOnline')
  await pair(prepared.page,peer.page)
  for(const p of [prepared.page,peer.page]){
    await p.click('#portraits button:nth-child(3)')
    await p.waitForFunction(()=>performance.getEntriesByType('resource').filter(
      r=>r.name.includes('/engineer-')&&!r.name.includes('workshop')).length===7)
  }
  await prepared.page.click('#fight')
  assert.ok(await prepared.page.isVisible('#selection'))
  await peer.page.click('#fight')
  for(const player of [prepared,peer]){
    await player.page.waitForSelector(playing)
    assert.equal(player.actions('engineer').length,7)
  }
  resume()
  await prepared.page.close()
  await peer.page.close()
  console.log('Online prefetch, same hero, idle peer and unrelated stalled sheet passed')

  // Force a cold start to cover the on-demand fallback and assetsReady gate.
  const host=await open(),guest=await open()
  const h=host.page,g=guest.page
  for(const p of [h,g])await p.click('#playOnline')
  await pair(h,g)
  let release
  const gate=new Promise(resolve=>{release=resolve})
  await g.route('**/storm-smash-*',async route=>{await gate;await route.continue().catch(()=>{})})
  await h.click('#fight')
  await g.waitForSelector('#pickLeft:text("好友已锁定")')
  await checkPicker(h,'storm','万雷天牢','1P')
  await checkPicker(g,'magician','虚实之间','2P')
  assert.equal(await g.innerText('#ultimateKey'),'L')
  await g.click('#fight')
  await checkVersus(h,'雷霆帝君','幻牌魔术师')
  await checkVersus(g,'幻牌魔术师','雷霆帝君')
  await h.waitForSelector('#assetStatus:text("等待好友加载")')
  assert.equal(await h.isVisible('.revealTrack'),false)
  assert.ok(await g.isVisible('#selection'))
  assert.match(await g.textContent('#assetStatus'),/MB.*KB\/s/)
  await g.click('#pickBack')
  await h.waitForSelector('#room:visible')
  release()
  await g.unrouteAll({behavior:'wait'})
  await g.click('#playOnline')
  await pair(h,g)
  let finish
  const lastFile=new Promise(resolve=>{finish=resolve})
  await h.route('**/engineer-smash-*',async route=>{await lastFile;await route.continue()})
  for(const p of [h,g])await p.click('#portraits button:nth-child(3)')
  for(const p of [h,g])await p.click('#fight')
  await g.waitForSelector('#assetStatus:text("等待好友加载")')
  assert.ok(await h.isVisible('#selection'))
  finish()
  for(const p of [h,g])await p.waitForSelector(playing)
  for(const player of [host,guest])assert.equal(player.actions('engineer').length,7)
  await h.waitForSelector('#hint:text("发球")')
  await h.keyboard.press('j')
  await g.waitForFunction(()=>!document.querySelector('#hint').textContent.includes('发球'))
  for(const p of [h,g])assert.ok(await p.isVisible('#latency'))
  await h.close()
  await g.waitForSelector('#room:visible')
  await g.close()
  console.log('Slow peer, cancelled start, rejoin, mirrored pick and disconnect passed')

  if(process.argv.includes('--offline')){
   const offline=await open(pathToFileURL(path.resolve('dist/羽球对决.html')).href)
   await offline.page.click('#playSolo')
   await offline.page.click('#fight')
   await offline.page.click('#portraits button:nth-child(1)')
   await offline.page.click('#fight')
   await checkVersus(offline.page,'雷霆帝君','雷霆帝君')
   await offline.page.waitForSelector(playing)
   await offline.page.close()
   console.log('Standalone file passed')
  }
  assert.deepEqual(errors,[])
 }finally{await browser?.close();server.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
