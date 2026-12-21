import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {heroes} from '../characters/registry.ts'
import {engineerFrames} from '../characters/engineer/animation.ts'
import {gallery} from '../characters/magician/animation.ts'

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
const required={
  storm:['emperor-sheet-v2.png','emperor-idle-v3.png'],
  magician:Object.values(gallery).map(frame=>frame.sheet+'.webp'),
  engineer:Object.values(engineerFrames).map(frame=>frame.sheet+'.webp')
}

for(const [id,hero] of Object.entries(heroes)){
  test(id+' has a draft portrait and all animation sheets',()=>{
    const dir=new URL('../characters/'+id+'/assets/',import.meta.url)
    const portraits=readdirSync(dir).filter(file=>file.endsWith('.webp'))
    assert.equal(portraits.length,1)
    const image=html.match(new RegExp('<img[^>]*id="'+id+'Art"[^>]*>'))?.[0]
    assert.ok(image?.includes('src="/characters/'+id+'/assets/'+portraits[0]+'"'))
    assert.ok(hero.name&&hero.skill&&hero.description&&hero.tip)
    const sheets=readdirSync(new URL('sprites/',dir)).filter(file=>/\.(png|webp)$/.test(file))
    assert.deepEqual(new Set(sheets),new Set(required[id].map(file=>id+'-'+file)))
  })
}
