// One full-charge exchange. The match runs on its native fixed time step.
import {Match,empty,FLOOR,NET,REAL_STEP} from '../../../core/match.ts'
import {laughAttack,LAUGH_STOP,windUpLaugh} from '../../../characters/naiwa/skill.ts'
export {MIN_SMASH_DEPTH} from '../../../characters/naiwa/skill.ts'
import {tips} from '../../../characters/magician/tips.ts'

export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b))
export const ticks=sec=>Math.round(sec/REAL_STEP)
export const shots={
 clear:{label:'高远球',x:402},
 smash:{label:'普通扣杀',x:389,jump:66},
 perfect:{label:'完美扣杀',x:405,jump:46},
 drop:{label:'网前轻吊',x:339}
}
export const start=-ticks(.83)
export function cast(m,side=0){return m.castLaugh(m.players[side])}

export class Drill{
 constructor(kind){
   this.kind=kind
   this.shot=shots[kind]
   this.m=new Match(0,['naiwa','magician'],0)
   this.frog=this.m.players[0]
   this.attacker=this.m.players[1]
   this.attacker.x=this.shot.x
   this.frog.x=110
   this.frog.rage=100
   this.tick=start
   this.contact=null
   this.windup=0
   this.queuedHit=false
   this.landed=null
   this.ready=null
   this.returned=null
   this.done=null
   this.steps=0
   this.trail=[]
 }
 laugh(){
   if(this.done!==null||this.contact||!cast(this.m))return false
   const {x,y,smash}=this.m.ball
   this.contact={x,y,smash,t:this.tick}
   this.trail=[]
   return true
 }
 step(dir=0,hit=false){
   if(this.done!==null)return
   const t=++this.tick,{m,attacker:p,shot:s}=this,b=m.ball
   if(this.contact&&this.windup<LAUGH_STOP){
     this.windup++
     this.queuedHit ||= hit
     windUpLaugh(this.frog)
     return
   }
   hit ||= this.queuedHit
   this.queuedHit=false
   const x0=p.x
   const input={dir:t>0?dir:0,jump:s.jump!==undefined&&t===-s.jump}
   if(t===0){
     m.phase='play'
     m.rally=1
     const tip=s.jump?tips.strikeHigh:tips.meet
     input.shot=this.kind==='drop'?'drop':'clear'
     Object.assign(b,{x:p.x-tip.x,y:FLOOR-p.height+tip.y,drag:1,vx:0,vy:0,gravity:0})
   }else if(t>0&&hit&&this.contact)input.shot='clear'
   m.step([empty(),input])
   this.steps+=Math.abs(p.x-x0)
   if(t<0)return
   if(!p.height&&this.landed===null)this.landed=t
   if(!p.height&&!p.recovery&&this.ready===null)this.ready=t
   if(m.phase!=='play'){this.done=t;return}
   if(this.contact&&m.last===1&&this.returned===null){
     this.returned=t
     this.trail=[]
   }
   if(this.returned!==null&&t-this.returned>=ticks(.38))this.done=t
   this.trail.push({x:b.x,y:b.y})
   if(this.trail.length>10)this.trail.shift()
 }
}

// Cache actual ball positions for the timing slider. Never rewind a live cast.
export function windowFor(kind){
 const drill=new Drill(kind),positions=[]
 while(drill.done===null&&drill.tick<400){
   drill.step()
   const {x,y}=drill.m.ball
   if(drill.tick>0&&drill.done===null&&x<NET)positions.push({t:drill.tick,x,y,smash:laughAttack({x,y},1)})
 }
 return positions
}
