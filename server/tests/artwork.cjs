// Run after npm run build:socket with Playwright on NODE_PATH and Chrome installed.
const {chromium}=require('playwright')
const {createServer}=require('../out/server.cjs')
const {once}=require('node:events')
const assert=require('node:assert/strict')
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function test(){
 const server=createServer()
 const [serve]=server.listeners('request')
 let partial=false
 server.removeListener('request',serve)
 server.on('request',(req,res)=>{
  if(!partial||!req.url.includes('/storm-palace-'))return serve(req,res)
  const fs=require('node:fs')
  const dir=__dirname+'/../out/public/assets/'
  const bytes=fs.readFileSync(dir+fs.readdirSync(dir).find(n=>n.startsWith('storm-palace-')))
  res.writeHead(200,{'Content-Type':'image/webp','Content-Length':bytes.length})
  res.write(bytes.subarray(0,32768))
  setTimeout(()=>res.end(bytes.subarray(32768)),2500)
 })
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 let browser
 try{
  browser=await chromium.launch({channel:'chrome',headless:true})
  const origin='http://127.0.0.1:'+server.address().port
  let bad=0
  const modes=process.argv.slice(2)
  for(const mode of modes.length?modes:['normal','partial','slow','abort','manual','corrupt']){
   partial=mode==='partial'
   const page=await browser.newPage()
   page.setDefaultTimeout(9000)
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   let requests=0
   await page.route('**/storm-palace-*.webp*',async route=>{
    requests++
    if(mode==='abort'&&requests===1)return route.abort('connectionreset')
    if(mode==='manual'&&requests<=4)return route.abort('failed')
    if(mode==='corrupt'&&requests===1)return route.fulfill({contentType:'image/webp',body:'invalid image'})
    if(mode==='slow')await sleep(2500)
    return route.continue()
   })
   try{
    await page.goto(origin,{waitUntil:'domcontentloaded'})
    await page.click('#playSolo')
    await page.waitForSelector('#selection:visible')
    if(partial||mode==='slow'){
     assert.equal(await page.isEnabled('#fight'),false)
     await page.waitForSelector('#assetStatus:visible')
     assert.match(await page.textContent('#assetStatus'),/MB.*KB\/s/)
    }
    if(mode==='manual'){
     await page.waitForSelector('#assetStatus button')
     await page.click('#pickBack')
     await page.click('#playSolo')
     await page.click('#assetStatus button')
    }
    await page.waitForSelector('#fight:enabled')
    assert.ok(await page.evaluate(()=>stormArt.complete&&stormArt.naturalWidth>0))
    const result=await page.evaluate(()=>{
     const nonEmpty=c=>c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[3]>0
     const poster=document.querySelector('.panorama img:not([hidden])')
     const {width,height}=poster.getBoundingClientRect()
     const frame=document.querySelector('#selection').getBoundingClientRect()
     return {portrait:width>0&&Math.abs(width-frame.width)<1&&Math.abs(width/height-poster.naturalWidth/poster.naturalHeight)<.01,
       thumb:nonEmpty(document.querySelector('#portraits canvas')),
       rival:document.querySelector('.showdown').getClientRects().length>0}
    })
    console.log(mode,{requests,...result,errors})
    assert.equal(requests,mode==='manual'?5:['abort','corrupt'].includes(mode)?2:1)
    assert.ok(result.portrait&&result.thumb&&!result.rival&&!errors.length)
   }catch(e){bad++;console.error(e.message.slice(0,200))}
   await page.close()
  }
  assert.equal(bad,0)
 }finally{await browser?.close();server.close()}
}
test().catch(e=>{console.error(e.message);process.exitCode=1})
