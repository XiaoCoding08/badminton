import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync,readdirSync} from 'node:fs'
import {heroes} from '../characters/registry.ts'
import {CELL,COLUMNS,indexClips} from '../characters/common/sheet.ts'
import {actions as engineer,engineerPose} from '../characters/engineer/animation.ts'
import {actions as magician,magicianPose} from '../characters/magician/animation.ts'
import {engineerFrames} from '../characters/engineer/drafts.ts'
import {gallery} from '../characters/magician/drafts.ts'
import {tips as palms} from '../characters/engineer/tips.ts'
import {tips as rackets} from '../characters/magician/tips.ts'
import {actions as naiwa} from '../characters/naiwa/animation.ts'
import {tracks,stormPose,landingAt} from '../characters/storm/animation.ts'
import {anchors} from '../characters/storm/anchors.ts'

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
const actions={engineer,magician,storm:tracks,naiwa}
const drafts={
  naiwa:['run','ground','lift','smash','laugh'],
  storm:['emperor-sheet-v2.png','emperor-idle-v3.png'],
  magician:Object.values(gallery).map(frame=>frame.sheet+'.png'),
  engineer:Object.values(engineerFrames).map(frame=>frame.sheet+'.png')
}

for(const [id,hero] of Object.entries(heroes)){
  test(id+' keeps source art separate from every playable sheet',()=>{
    const dir=new URL('../characters/'+id+'/assets/',import.meta.url)
    const portraits=readdirSync(dir).filter(file=>file.endsWith('.webp'))
    assert.equal(portraits.length,1)
    const image=html.match(new RegExp('<img[^>]*id="'+id+'Art"[^>]*>'))?.[0]
    assert.ok(image&&!image.includes(' src='),'portrait is assigned after menu startup')
    assert.ok(hero.name&&hero.skill&&hero.description&&hero.tip)
    const images=sub=>readdirSync(new URL(sub+'/',dir)).filter(file=>/\.(png|webp)$/.test(file))
    if(id==='naiwa'){
      for(const name of drafts.naiwa){
        const file=name==='laugh'?'laugh/laugh.cjs':(name==='smash'?'smash':'court')+'/naiwa-'+name+'.png'
        const src=readFileSync(new URL('../motion/naiwa/'+file,import.meta.url))
        if(name!=='laugh')assert.deepEqual(src,readFileSync(new URL('sprites/naiwa-'+name+'.png',dir)))
      }
    }else{
      const sources=images('drafts')
      for(const name of drafts[id])assert.ok(sources.includes(id+'-'+name),name)
    }
    assert.deepEqual(new Set(images('sprites')),new Set(Object.keys(actions[id]).map(k=>id+'-'+k+'.png')))
    for(const [sheet,frames] of Object.entries(actions[id])){
      const png=readFileSync(new URL('sprites/'+id+'-'+sheet+'.png',dir))
      assert.equal(png.readUInt32BE(16),Math.min(COLUMNS,frames.length)*CELL,sheet)
      assert.equal(png.readUInt32BE(20),Math.ceil(frames.length/COLUMNS)*CELL,sheet)
      assert.equal(png[25],6,'RGBA')
      if(id==='storm')assert.equal(anchors[sheet].length,frames.length)
    }
  })
}

test('whole-body sheets preserve contact geometry and contain each selected pose once',()=>{
  for(const [clips,source,tips] of [[engineer,engineerFrames,palms],[magician,gallery,rackets]]){
    const slots=indexClips(clips)
    for(const [name,slot] of Object.entries(slots)){
      assert.ok(source[name],name)
      assert.equal(clips[slot.sheet][slot.index],name)
      assert.deepEqual(tips[name],source[name].tip)
    }
  }
  assert.equal(engineer.ground[8],'meet')
  assert.equal(magician.ground[7],'top')
  for(const name of engineer.idle)assert.equal(engineerFrames[name].sheet,'rig-idle')
  for(const name of ['guard','square'])assert.equal(engineerFrames[name].sheet,'rig-ground')
})

for(const [id,clips] of Object.entries(actions)){
  // Storm's existing higher-density rig export predates the whole-body standard.
  if(id==='storm')continue
  test(id+' uses 16 running frames, 24 planted frames and about 36 smash frames',()=>{
    assert.equal(clips.run.length,16)
    assert.equal(clips.ground.length,24)
    assert.ok(Math.abs(clips.smash.length-36)<=2)
    if(id==='naiwa')return // Timeline and poses are covered by naiwa.test.mjs.
    const pose={engineer:engineerPose,magician:magicianPose}[id]
    const base={id:11,height:0,vy:0,progress:0}
    const cycle=Array.from({length:96},(_,i)=>pose({...base,id:i/12|0,feet:i/12|0,progress:i%12/12}).name)
    assert.deepEqual(cycle,clips.run.flatMap(name=>Array(6).fill(name)))
    const swing=[]
    for(let ms=-190;ms<660;ms++){
      const age=ms/1000
      const hit=age<0?undefined:{age,ahead:id==='magician'?16:3,height:66,kind:'clear'}
      const {name}=pose({...base,age,hit,feet:8})
      if(ms>=180&&ms<360)assert.equal(name,'finishTurn')
      if(ms>=360&&ms<600)assert.notEqual(name,clips.ground.at(-1))
      if(name!==swing.at(-1))swing.push(name)
    }
    assert.deepEqual(swing,clips.ground)
  })
}

test('storm runs forward and backwards and the whole attack progresses through landing',()=>{
  const sample={id:11,height:0,vy:0,progress:0}
  for(let i=0;i<32;i++){
    assert.deepEqual(stormPose({...sample,feet:i>>2,progress:(i%4)/4}),{sheet:'run',index:i})
  }
  for(const [index,age] of tracks.smash.entries()){
    const motion={...sample,age,height:age<=.205?52:39*(.34-age)/.135,
      hit:age<0?undefined:{kind:'perfect',ahead:17,height:62,age},
      landing:age>=landingAt?age-landingAt:undefined}
    assert.deepEqual(stormPose(motion),{sheet:'smash',index})
  }
})
