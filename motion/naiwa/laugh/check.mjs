import assert from 'node:assert/strict'
import {Drill,cast,shots,windowFor,ticks,MIN_SMASH_DEPTH} from './drill.mjs'
import {Match,NET,FLOOR} from '../../../core/match.ts'

// The receiver begins reacting 180 ms after the laugh. A single buffered
// clear should be enough if they move back for a deep clear.
for(const k in shots){
 const frames=windowFor(k)
 assert.ok(frames.length)
 const attacks=frames.filter(p=>p.smash).length
 console.log(k,frames.length,'timings,',attacks,'smashes')
 if(k==='clear'){
   const first=frames.find(f=>f.smash)
   assert.ok(first&&first.t-frames[0].t>=ticks(.15))
   assert.equal(frames.at(-1).smash,false)
 }
 assert.ok(frames.every(f=>NET-f.x>=MIN_SMASH_DEPTH||!f.smash))
 if(shots[k].jump)assert.equal(attacks,0)
 for(const f of frames){
   const d=new Drill(k)
   assert.equal(d.laugh(),false)
   while(d.tick<f.t){
     if(d.tick===1)assert.equal(d.laugh(),false)
     d.step()
   }
   assert.equal(d.frog.rage,100)
   assert.equal(d.laugh(),true)
   assert.equal(d.laugh(),false)
   const b=d.m.ball
   assert.deepEqual([b.x,b.y,b.smash,d.frog.rage,d.m.rally],[f.x,f.y,f.smash,0,3])
   assert.equal(Math.sign(b.vy),f.smash?1:-1)
   const mirror=new Match(0,['magician','naiwa'])
   mirror.phase='play';mirror.rally=2;mirror.players[1].rage=100
   Object.assign(mirror.ball,{x:2*NET-f.x,y:f.y})
   assert.ok(cast(mirror,1))
   const reverse=mirror.ball
   assert.ok(Math.abs(b.vx+reverse.vx)<1e-7)
   while(!d.done){
     assert.ok(b.y>38)
     d.step()
   }
   assert.equal(d.m.reason,'落地')
   assert.ok(Math.abs(b.x-NET-(f.smash?159:208))<.05)
   const defence=new Drill(k)
   while(defence.tick<f.t)defence.step()
   defence.laugh()
   while(!defence.done){
     const chase=defence.tick-f.t>ticks(.18)&&defence.attacker.x<(f.smash?408:445)
     defence.step(chase?1:0,defence.tick===d.done-ticks(.12))
   }
   assert.ok(defence.returned!==null,'unreachable '+k+' '+f.t)
 }
}
for(const side of [0,1]){
 const m=new Match(1-side,['naiwa','naiwa'])
 m.phase='play';m.rally=4
 const p=m.players[side]
 const highAt=gap=>{
   const game=new Match(1-side,['naiwa','naiwa'])
   game.phase='play';game.rally=2;game.players[side].rage=100
   Object.assign(game.ball,{x:NET-p.facing*gap,y:64})
   assert.ok(cast(game,side))
   return game.ball
 }
 assert.equal(highAt(MIN_SMASH_DEPTH-.01).smash,false)
 assert.equal(highAt(MIN_SMASH_DEPTH).smash,true)
 assert.ok(Number.isFinite(highAt(3).vy))
 Object.assign(m.ball,{x:NET-p.facing*14,y:100})
 p.rage=99
 assert.ok(!cast(m,side))
 p.rage=100
 m.ball.y=FLOOR-3
 assert.ok(!cast(m,side))
 m.ball.y=100
 m.pending={winner:1-side,reason:'落地',left:3}
 assert.ok(!cast(m,side))
 m.pending=null
 m.ball.x=NET
 assert.ok(!cast(m,side))
 m.ball.x-=4*p.facing
 p.buffer=.15
 assert.ok(cast(m,side))
 assert.equal(m.ball.smash,false)
 assert.deepEqual([p.buffer,p.rage,m.last],[0,0,side])
 assert.ok(!cast(m,1-side))
}
