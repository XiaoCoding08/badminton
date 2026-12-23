import {surface} from '../client/pixels'
import {CELL,BASE,ORIGIN,COLUMNS,indexClips} from '../characters/common/sheet'
import {prepareFrames} from '../characters/common/prepareFrames'
import {engineerFrames,options as engineerOptions} from '../characters/engineer/drafts'
import {gallery,options as magicianOptions} from '../characters/magician/drafts'
import {actions as engineer} from '../characters/engineer/animation'
import {actions as magician} from '../characters/magician/animation'
import {paint,prepare,sample} from '../characters/storm/drafts'
import {tracks,type Track} from '../characters/storm/animation'
import {checkEngineerScale} from './sprite-scale'

// Keep the same baseline and native pixel scale across different sheets.
// This also makes head/boot discrepancies visible when the area check passes.
function scaleBoard(sheets:Record<string,HTMLCanvasElement>,last:number){
  const samples:[string,number,string][]=[
    ['idle',0,'待机'],['run',0,'跑步'],['run',1,'跑步'],['smash',0,'蓄力'],
    ['smash',1,'起跳'],['smash',5,'腾空'],['smash',last,'回位']
  ]
  const width=236
  const board=surface(width*samples.length,300)
  board.fillStyle='#14283b'
  board.fillRect(0,0,board.canvas.width,300)
  board.fillStyle='#476479'
  for(const y of [BASE-180,BASE])board.fillRect(0,y-34,board.canvas.width,1)
  board.font='bold 16px sans-serif'
  board.textAlign='center'
  samples.forEach(([name,index,label],i)=>{
    const x=i*width,sheet=sheets[name]
    board.drawImage(sheet,index%COLUMNS*CELL+ORIGIN-width/2,Math.floor(index/COLUMNS)*CELL+34,
      width,BASE-24,x,0,width,BASE-24)
    board.fillStyle='#76e6d5'
    board.fillRect(x+width/2-6,BASE-34,12,2)
    board.fillStyle='#ecf4ff'
    board.fillText(label+'  ·  '+(index+1),x+width/2,281)
  })
  return board.canvas.toDataURL('image/png').split(',')[1]
}

function pack(){
  const images=Array.from(document.images)
  const sources=Object.fromEntries(images.map(img=>[img.id,img]))
  const id=document.body.id
  const storm=id==='storm'
  const clips:Record<string,readonly (number|string)[]>=storm?tracks:id==='engineer'?engineer:magician
  const cells=storm?{}:id==='engineer'?prepareFrames(sources,engineerFrames,engineerOptions):
    prepareFrames(sources,gallery,magicianOptions)
  if(storm)prepare(sources)
  else indexClips(id==='engineer'?engineer:magician)
  const frames=cells as Record<string,{image:HTMLCanvasElement,x:number,y:number}>
  const files:Record<string,string>={}
  const sheets:Record<string,HTMLCanvasElement>={}
  const areas:Record<string,number[]>={}
  const anchors:Record<string,number[][]>={}
  const cell=surface(CELL,CELL)
  for(const [key,poses] of Object.entries(clips)){
    const dest=surface(Math.min(COLUMNS,poses.length)*CELL,Math.ceil(poses.length/COLUMNS)*CELL)
    anchors[key]=[]
    areas[key]=[]
    poses.forEach((pose,i)=>{
      cell.clearRect(0,0,CELL,CELL)
      cell.save()
      cell.translate(ORIGIN,BASE)
      if(typeof pose==='number'){
        cell.scale(3,3)
        const meta=paint(cell,sample(key as Track,pose))
        anchors[key].push(meta.map(value=>+value.toFixed(4)))
      }else{
        const f=frames[pose]
        cell.drawImage(f.image,f.x,f.y)
      }
      cell.restore()
      const pixels=cell.getImageData(0,0,CELL,CELL).data
      // The head bobs with each footfall. Test the interior of the face
      // relative to the rig's neck, allowing for resampled alpha.
      if(id==='engineer'&&key==='run'){
        const neck=[146,151,156,160,160,155,149,145][i%8]
        for(let y=neck-22;y<=neck-10;y++)for(let x=169;x<=184;x++){
          if(pixels[(y*CELL+x)*4+3]<240)
            throw Error('Transparent engineer face in run frame '+(i+1)+' at '+x+','+y)
        }
      }
      let opaque=0
      for(let n=0;n<CELL*CELL;n++)if(pixels[n*4+3]){
        opaque++
        if(n<CELL||n>=CELL*(CELL-1)||n%CELL===0||n%CELL===CELL-1)
          throw Error('Clipped '+id+' '+key+' '+pose+' at '+n%CELL+','+Math.floor(n/CELL))
      }
      if(opaque<100)throw Error('Empty '+id+' '+pose)
      areas[key].push(opaque)
      dest.drawImage(cell.canvas,i%COLUMNS*CELL,Math.floor(i/COLUMNS)*CELL)
    })
    files[key]=dest.canvas.toDataURL('image/png').split(',')[1]
    if(key==='idle'||key==='run'||key==='smash')sheets[key]=dest.canvas
  }
  if(id==='engineer')checkEngineerScale(areas)
  return {files,anchors,board:scaleBoard(sheets,clips.smash.length-1)}
}
window.addEventListener('load',()=>{
  try{document.body.textContent=JSON.stringify(pack())}
  catch(err){document.body.textContent='ERROR '+String(err)}
})
