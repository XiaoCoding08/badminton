// Run after build:socket with Chrome installed and Playwright on NODE_PATH.
const {chromium}=require('playwright')
const {createServer}=require('../out/server.cjs')
const {once}=require('node:events')
const assert=require('node:assert/strict')

async function test(){
  const server=createServer()
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const origin='http://127.0.0.1:'+server.address().port
  let browser
  try{
    browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
    const errors=[]
    async function open(){
      const page=await browser.newPage({viewport:{width:1280,height:860},permissions:['clipboard-read','clipboard-write']})
      page.setDefaultTimeout(12000)
      page.on('pageerror',e=>errors.push(e.message))
      await page.addInitScript(()=>localStorage.setItem('shuttle.music','off'))
      await page.goto(origin)
      await page.keyboard.press('n')
      assert.equal(await page.isVisible('#networkPanel'),false)
      await page.click('#playOnline')
      return page
    }
    const host=await open(),guest=await open()
    await host.click('#proceed')
    await host.waitForFunction(()=>document.querySelector('#code').value.length===6)
    await guest.click('#join')
    await guest.fill('#paste',await host.inputValue('#code'))
    await guest.click('#proceed')
    for(const p of [host,guest])await p.click('#fight')
    for(const p of [host,guest]){
      await p.waitForSelector('#latency:visible')
      assert.equal(await p.isVisible('#networkPanel'),false)
      const before=await p.locator('#court').boundingBox()
      if(p===host)await p.keyboard.press('n')
      else await p.click('#latency')
      await p.waitForSelector('#networkPanel:visible')
      assert.equal(await p.isVisible('aside'),false)
      assert.deepEqual(await p.locator('#court').boundingBox(),before)
      await p.waitForFunction(()=>[...document.querySelectorAll('#networkPanel dd')].every(d=>d.textContent!=='—'))
      const data=await p.locator('#networkPanel dd').allTextContents()
      assert.ok(parseFloat(data[4])>0&&parseFloat(data[6])>0)
      assert.equal(await p.innerText('#networkPanel [data-sync]'),p===host?'快照发送':'快照接收')
      console.log(p===host?'host':'guest',data.join(' · '))
    }
    await host.keyboard.press('j')
    await guest.waitForFunction(()=>!document.querySelector('#hint').textContent.includes('发球'))
    await guest.click('#summary')
    assert.match(await guest.evaluate(()=>navigator.clipboard.readText()),/双方抖动.*快照接收.*房主回滚.*发送队列/)
    if(process.env.PANEL_PREVIEW)await host.screenshot({path:process.env.PANEL_PREVIEW})
    await host.keyboard.press('n')
    assert.equal(await host.isVisible('aside'),true)
    await guest.click('#networkPanel button')
    assert.equal(await guest.getAttribute('#latency','aria-expanded'),'false')
    await guest.keyboard.press('n')
    await host.close()
    await guest.waitForSelector('#room:visible')
    assert.equal(await guest.isVisible('#networkPanel'),false)
    assert.deepEqual(errors,[])
    console.log('Network panel, clipboard, live rally and disconnect passed')
  }finally{await browser?.close();server.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
