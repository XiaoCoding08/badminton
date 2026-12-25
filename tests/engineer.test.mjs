import test from 'node:test'
import assert from 'node:assert/strict'
import {Match,FLOOR,empty,STEP,KNOCK,SLOW,RUN_SPEED,GAME_SPEED,CUT_IN_TICKS} from '../core/match.ts'
import {OnlineMatch} from '../network/online.ts'
import {Practice} from '../core/practice.ts'
import {Footwork} from '../client/footwork.ts'
import {HitStop} from '../client/impact.ts'
import {actions,breathDuration,engineerPose} from '../characters/engineer/animation.ts'
import {thrust} from '../characters/engineer/thrusters.ts'
import {draw,prepare} from '../characters/engineer/renderer.ts'
import {CELL,COLUMNS} from '../characters/common/sheet.ts'
import {overheadAge} from '../characters/common/overhead.ts'
import {checkEngineerScale} from '../scripts/sprite-scale.ts'

const idle=[empty(),empty()]
const lineup=['engineer','engineer']
const hit={dir:0,shot:'clear'}
test('jump smash paints only the current pose from contact through follow-through',()=>{
  prepare({smash:'smash'})
  for(const [ms,index] of [[0,21],[24,22],[44,23],[64,24],[89,25]]){
    const samples=[]
    const ctx={drawImage(sheet,x,y){samples.push([sheet,(y*COLUMNS+x)/CELL])}}
    draw(ctx,{charges:0},1,{id:12,height:50,vy:-5,progress:0,
      hit:{age:ms/1000,kind:'perfect',ahead:17,height:62}})
    assert.deepEqual(samples,[['smash',index]],actions.smash[index])
  }
})
test('backpack thrust fades on ascent, then brakes only before touchdown',()=>{
  const power=(height,vy)=>thrust({height,vy})
  assert.ok(power(5,260)>power(22,200))
  assert.equal(power(40,130),0)
  assert.equal(power(52,0),0)
  assert.equal(power(40,-130),0)
  assert.ok(power(22,-200)>0)
  assert.ok(power(5,-260)>power(22,-200))
  assert.ok(power(5,-260)<power(5,260))
  assert.equal(power(0,-270),0)
  assert.equal(thrust({height:5,vy:260,reduced:true}),0)
})
test('breathing reverses smoothly and yields immediately to movement and strokes',()=>{
  const rest={id:8,feet:8,height:0,vy:0,progress:0}
  const poses=[]
  for(let ms=0;ms<=breathDuration*1000;ms+=10){
    const {name,x,y}=engineerPose(rest,ms/1000)
    assert.equal(x,0)
    assert.equal(y,0)
    if(poses.at(-1)!==name)poses.push(name)
  }
  assert.deepEqual(poses,[...actions.idle,...actions.idle.slice(0,-1).reverse()])
  assert.equal(engineerPose(rest).name,'idle')
  assert.equal(engineerPose({...rest,feet:0},1.2).name,actions.run[0])
  assert.equal(engineerPose({...rest,age:-.19},1.2).name,'guard')
})
function play(m,i,input){
  m.step(i?[empty(),input]:[input,empty()])
}
function receive(m,i,shot='clear',lift=50,ahead=18,height=53){
  const p=m.players[i]
  m.phase='play'
  m.last=1-i
  Object.assign(p,{height:lift,vy:0,swing:0,recovery:0})
  Object.assign(m.ball,{x:p.x+ahead*p.facing,y:FLOOR-lift-height,vx:0,vy:0,gravity:0,drag:1,path:null})
  play(m,i,{dir:0,shot})
  assert.equal(m.last,i)
}
test('only a clean smash spends a full meter, before earning this shot’s points',()=>{
  const m=new Match(0,lineup),p=m.players[0]
  p.rage=100
  play(m,0,{...hit,ultimate:true})
  assert.equal(m.ball.skill,null)
  assert.equal(p.cutIn,0)
  play(m,0,hit)
  for(let i=0;i<34;i++)m.step(idle)
  for(const args of [['clear',0],['drop',42],['clear',45,-12],['clear',12]]){
    receive(m,0,...args)
    assert.equal(m.ball.skill,null)
    assert.equal(p.rage,100)
    assert.equal(p.hand.length,0)
  }
  p.rage=97
  receive(m,0)
  assert.equal(p.rage,100)
  assert.equal(m.ball.skill,null)
  receive(m,0)
  assert.equal(m.ball.skill,'engineer')
  assert.equal(p.rage,11)
  assert.equal(p.pursuit,false)
  assert.equal(p.cutIn,0)
  while(m.phase==='play')m.step(idle)
  assert.equal(p.pursuit,false)
  assert.equal(p.rage,19)
})

test('a perfect pursuit refills immediately and the next smash spends it as a new first cannon',()=>{
  for(const i of [0,1]){
    const m=new Match(i,lineup),p=m.players[i],q=m.players[1-i]
    p.rage=100
    receive(m,i)
    assert.equal(p.pursuit,false)
    receive(m,1-i,'clear',0,17,37)
    assert.equal(p.pursuit,true)
    const plain=Object.assign(new Match(),structuredClone(m))
    plain.players[i].pursuit=false
    receive(plain,i)
    receive(m,i)
    assert.equal(m.ball.followUp,true)
    assert.equal(m.ball.skill,'engineer')
    assert.equal(p.rage,100)
    assert.equal(m.events.filter(e=>e==='charged').length,1)
    assert.equal(p.pursuit,false)
    assert.equal(p.cutIn,CUT_IN_TICKS)
    assert.equal(m.events.filter(e=>e==='awaken').length,1)
    assert.ok(Math.abs(plain.ball.duration/m.ball.duration-1.3)<1e-8)
    assert.ok(Math.abs(m.ball.vx/plain.ball.vx-1.3)<1e-8)
    receive(m,1-i,'drop',0,18,35)
    assert.equal(m.ball.quality,'weak')
    assert.equal(m.ball.defence,'drop')
    assert.equal(m.ball.drop,false)
    assert.equal(q.knock,KNOCK)
    assert.equal(p.pursuit,false)
    assert.equal(p.rage,100)
    receive(m,i)
    assert.equal(m.ball.skill,'engineer')
    assert.equal(p.rage,11)
    assert.equal(m.ball.followUp,false)
    assert.ok(!m.events.includes('awaken'))
    receive(m,1-i,'clear',0,17,37)
    assert.equal(p.pursuit,true)
  }
})

test('only the first return after a cannon widens the perfect contact window on both sides',()=>{
  for(const i of [0,1]){
    const m=new Match(i,lineup),p=m.players[i]
    function grade(jump,ahead,height){
      p.height=jump
      m.ball.x=p.x+p.facing*ahead
      return m.smashContact(p,FLOOR-jump-height)
    }
    p.rage=100
    const edges=[[44,18,50],[48,3,50],[48,35,50],[48,18,40],[48,18,65]]
    for(const args of edges)assert.equal(grade(...args),'clean')
    receive(m,i,'clear',45,34,41)
    assert.equal(m.ball.quality,'normal')
    assert.equal(m.ball.skill,'engineer')
    receive(m,1-i,'clear',0,17,37)
    for(const args of edges)assert.equal(grade(...args),'perfect')
    for(const args of [[43,18,50],[48,2,50],[48,36,50],[48,18,39],[48,18,66]])
      assert.equal(grade(...args),'clean')
    assert.equal(grade(44,18,37),'low')
    assert.equal(grade(48,-1,50),'edge')
    receive(m,i,'clear',45,34,41)
    assert.equal(m.ball.followUp,true)
    assert.equal(m.ball.quality,'perfect')
    for(const args of edges)assert.equal(grade(...args),'clean')
  }
})

test('pursuit helps a slightly early contact without rewarding the full jump buffer',()=>{
  const m=new Match(0,lineup)
  m.players[1].rage=100
  for(let t=0;t<=109;t++)m.step([t===0?hit:empty(),{dir:0,jump:t===75,shot:t===109?'clear':undefined}])
  for(let t=1;t<=32;t++)m.step([t===32?hit:empty(),empty()])
  while(m.rally===2 && m.phase==='play')m.step(idle)
  assert.ok(m.players[1].pursuit)
  for(const [at,perfect] of [[109,false],[118,false],[119,true],[121,true],[122,true],[130,true],[131,false]]){
    const trial=Object.assign(new Match(),structuredClone(m))
    for(let t=1;t<=145 && trial.rally===3;t++){
      trial.step([empty(),{dir:t>=20&&t<70?1:0,jump:t===90,shot:t===at?'clear':undefined}])
    }
    assert.equal(trial.rally,4)
    assert.equal(trial.ball.followUp,perfect,'press at '+at)
  }
})

test('returning with a drop, clear or non-perfect smash ends pursuit, as does a lost point',()=>{
  for(const args of [['drop',0],['clear',0],['clear',36],['clear',12],null]){
    const m=new Match(0,lineup),p=m.players[0]
    p.rage=100
    receive(m,0)
    receive(m,1,'drop',0,17,32)
    assert.ok(p.pursuit)
    if(args){
      receive(m,0,...args)
      assert.equal(m.ball.skill,null)
      assert.equal(p.cutIn,0)
    }else{
      while(m.phase==='play')m.step(idle)
      assert.equal(m.phase,'point')
    }
    assert.ok(p.rage<100)
    assert.equal(p.pursuit,false)
  }
})

test('both directions get a 20% speed boost with the same arc and landing depth',()=>{
  for(const side of [0,1])for(const lift of [50,36]){
    const a=new Match(0,lineup),b=new Match(0,lineup)
    b.players[side].rage=100
    for(const m of [a,b])receive(m,side,'clear',lift)
    assert.equal(b.ball.skill,'engineer')
    for(const key of ['vx','vy','drag','gravity','duration']){
      const factor=key==='gravity'?1.44:key==='duration'?1/1.2:1.2
      assert.ok(Math.abs(a.ball[key]*factor-b.ball[key])<1e-6)
    }
    for(const m of [a,b])while(m.phase==='play')m.step(idle)
    assert.equal(a.reason,b.reason)
    if(a.reason==='落地')assert.ok(Math.abs(a.ball.x-b.ball.x)<.1)
  }
})
test('knockback starts on a successful return, slows without locking, continues in cut-ins and respects lines',()=>{
  for(const i of [0,1]){
    const m=new Match(0,lineup),p=m.players[i]
    m.players[1-i].rage=100
    receive(m,1-i)
    assert.equal(p.slow,0)
    for(let n=0;n<90&&m.last!==i;n++){
      play(m,i,Math.abs(p.x-m.ball.x)<28?hit:empty())
    }
    assert.equal(m.last,i)
    assert.deepEqual([p.knock,p.slow,m.ball.skill],[KNOCK,SLOW,null])
    const x=p.x
    p.rage=100
    play(m,i,{dir:0,ultimate:true})
    assert.deepEqual([p.knock,p.slow],[KNOCK-1,SLOW-1])
    assert.notEqual(p.x,x)
    for(let n=1;n<KNOCK;n++)m.step(idle)
    assert.ok(Math.abs(x-p.x-48*p.facing)<1e-6)
    const y=p.x
    play(m,i,{dir:p.facing,jump:true})
    assert.ok(p.height>0)
    assert.ok(Math.abs((p.x-y)*p.facing-RUN_SPEED*.6*STEP)<1e-6)
    // Keep the rally alive. A clear now comes back before the slow expires.
    for(let n=KNOCK+1;n<SLOW;n++){
      const opponent=m.players[1-i]
      if(n>=90&&n<120)play(m,1-i,{dir:-opponent.facing})
      else if(m.last===i&&Math.abs(m.ball.x-opponent.x)<24&&m.ball.y>145){
        assert.ok(p.slow>0)
        play(m,1-i,hit)
      }else m.step(idle)
    }
    assert.equal(m.phase,'play')
    assert.equal(m.last,1-i)
    assert.equal(p.slow,0)
    p.knock=KNOCK
    p.x=i?455:25
    m.step(idle)
    assert.equal(p.x,i?456:24)
    p.slow=SLOW
    m.ball.y=FLOOR
    m.step(idle)
    assert.deepEqual([p.slow,p.knock],[0,0])
  }
})
test('a guest replays the mechanical smash and knockback without a second charge',()=>{
  let tick=0
  const packets=[],send=pkt=>packets.push({at:tick+4,pkt:structuredClone(pkt)})
  const host=new OnlineMatch(0,0,send,lineup),guest=new OnlineMatch(1,0,send,lineup)
  for(const peer of [host,guest])peer.state.players[1].rage=100
  const seen=new Set(),history=new Map()
  for(tick=0;tick<270;tick++){
    for(const {pkt} of packets.filter(p=>p.at===tick)){
      const peer=pkt.type==='state'?guest:host
      peer.receive(pkt)
      peer.receive(pkt)
    }
    guest.step(tick===75?{dir:0,jump:true}:tick===109?hit:empty())
    const m=host.state
    host.step(tick===0||m.last===1&&Math.abs(m.players[0].x-m.ball.x)<28?hit:empty())
    history.set(host.tick,structuredClone(host.state.players))
    for(const p of [host,guest])if(p.state.players[0].knock)seen.add(p.side)
  }
  assert.equal(seen.size,2)
  assert.equal(host.state.players[1].rage,11)
  assert.equal(host.state.players[1].pursuit,true)
  // The guest renders several ticks behind the host at this latency.
  assert.ok(guest.state.players[0].slow>0)
  assert.deepEqual(history.get(guest.tick),guest.state.players)
  assert.equal(host.state.players[0].x,guest.state.players[0].x)
})
test('both peers see exactly one free cannon after a deep return despite delayed duplicate packets',()=>{
  for(const attacker of [0,1]){
    let tick=0
    const queue=[],seen=[0,0],history=new Map()
    const send=packet=>queue.push({at:tick+4,packet:structuredClone(packet)})
    const peers=[0,1].map(i=>new OnlineMatch(i,1-attacker,send,lineup,0))
    for(const peer of peers)peer.state.players[attacker].rage=100
    for(tick=0;tick<315;tick++){
      for(const {at,packet} of queue)if(at===tick){
        const receiver=peers[packet.type==='state'?1:0]
        receiver.receive(packet)
        receiver.receive(packet)
      }
      for(const peer of peers){
        // Backpedal after the defender lifts the first cannon. Jump a second time.
        const attack={dir:tick>=177&&tick<226?(attacker?1:-1):0,
          shot:tick===109||tick===284?'clear':undefined,jump:tick===75||tick===246}
        const m=peer.step(peer.side===attacker?attack:tick===0||tick===153?hit:empty())
        if(m.events.includes('awaken')){
          seen[peer.side]++
          assert.equal(m.rally,4)
          assert.equal(m.ball.followUp,true)
          assert.equal(m.players[attacker].rage,100)
        }
        if(!peer.side)history.set(peer.tick,structuredClone(m.players))
      }
    }
    assert.deepEqual(seen,[1,1])
    assert.deepEqual(history.get(peers[1].tick),peers[1].state.players)
  }
})
test('sprite export catches a small takeoff and an isolated bad frame without penalising crouches',()=>{
  const areas={idle:[11735],run:Array(16).fill(10900),smash:Array(36).fill(11000)}
  // Measurements from the original short takeoff and the recalibrated poses.
  areas.smash.splice(0,6,10820,9477,9128,9120,9261,9713)
  assert.throws(()=>checkEngineerScale(areas),/起跳与跑步/)
  areas.smash.splice(0,6,12419,10880,10448,10459,10611,11108)
  assert.doesNotThrow(()=>checkEngineerScale(areas))
  areas.smash[2]=8000
  assert.throws(()=>checkEngineerScale(areas),/第 3 帧/)
})

test('standard jump smash visits all 36 cells in order and meets the shuttle on cell 22',()=>{
  const poses=[]
  for(let ms=-120;ms<=1500;ms++){
    const age=(ms-345)/1000,u=Math.max(0,Math.min(1,ms/710))
    const hit=age<0?undefined:{kind:'perfect',ahead:17,height:62,age}
    const pose=engineerPose({id:ms<0?9:age<0?10:ms<710?12:15,progress:0,
      height:208*u*(1-u),vy:208*(1-2*u)/.71,age:ms<0?undefined:age,hit,
      landing:ms<710?undefined:(ms-710)/1000})
    if(pose.name!==poses.at(-1))poses.push(pose.name)
    if(ms===345){
      assert.equal(poses.length,22)
      assert.equal(pose.name,'strike')
      assert.ok(Math.abs(pose.x)<1,'standard contact should not kick the whole rig backward')
      assert.ok(Math.hypot(pose.palm.x-hit.ahead,pose.palm.y+hit.height)<1)
    }
  }
  assert.equal(actions.smash.length,36)
  assert.deepEqual(poses,[...actions.smash,'idle'])
})

test('rig crosses the forearm after cell 25 and resets after landing compression',()=>{
  const pose=age=>engineerPose({id:12,height:50,vy:-5,progress:0,hit:{age,kind:'perfect',ahead:17,height:62}})
  for(const [ms,index] of [[0,21],[23,21],[24,22],[44,23],[64,24],[89,25],[114,26],[140,27]]){
    const body=pose(ms/1000)
    assert.equal(body.name,actions.smash[index])
    assert.equal(Boolean(body.palm),index<25)
  }
  const step=new Footwork(),p=new Match(0,lineup).players[0]
  step.pose({...p,height:5},.95,{age:.21,kind:'perfect',ahead:17,height:62})
  const poses=[]
  for(let tick=0;tick<=46;tick++){
    const id=step.pose(p,1+tick/60)
    const {name}=engineerPose({id,landing:step.landing,hit:step.followThrough,progress:0,height:0,vy:0})
    if(poses.at(-1)!==name)poses.push(name)
  }
  assert.deepEqual(poses,[...actions.smash.slice(31),'idle'])
})

test('the extra recovery steps yield to movement and a new grounded hit',()=>{
  for(const action of ['move','hit','jump']){
    const step=new Footwork(),p=new Match(0,lineup).players[0]
    step.pose({...p,height:4},.95,{age:.19,kind:'perfect',ahead:17,height:62})
    step.pose(p,1)
    const hit=action==='hit'?{kind:'clear',age:0,ahead:3,height:66}:undefined
    if(action==='move'){p.x+=2;p.run=1}
    if(action==='jump'){p.height=2;p.vy=245}
    step.pose(p,1.32,hit)
    assert.equal(step.landing,undefined)
    assert.notEqual(step.followThrough?.kind,'perfect')
  }
})

test('a practice clear reaches the overhead transition just before a perfect smash',()=>{
  const m=new Practice(lineup,{feed:'clear',speed:'normal'}),foot=new Footwork()
  const poses=[]
  for(let tick=0;tick<=310;tick++){
    play(m,0,{dir:0,jump:tick===270,shot:tick===310?'clear':undefined})
    if(tick%2===0)continue
    const p=m.players[0],id=foot.pose(p,tick*STEP,undefined,m)
    const {name}=engineerPose({id,age:overheadAge(foot),progress:0,height:p.height,vy:p.vy})
    if(poses.at(-1)!==name)poses.push(name)
  }
  assert.equal(m.ball.quality,'perfect')
  assert.deepEqual(poses.slice(-6),['draw','pull','loadPalm','lead','cock','whip'])
  const p=m.players[0],ahead=m.ball.x-p.x,height=FLOOR-p.height-m.ball.y
  const pose=engineerPose({id:12,progress:0,height:p.height,vy:p.vy,
    hit:{age:0,kind:'perfect',ahead,height}})
  assert.ok(Math.hypot(pose.x,pose.y)<3,'the rig must not jump again on impact')
  assert.ok(Math.hypot(pose.palm.x-ahead,pose.palm.y+height)<=4.01)
})

test('actual feed prepares the right elbow before input and stays in follow-through after a whiff',()=>{
  const m=new Practice(lineup,{feed:'clear',speed:'normal'}),foot=new Footwork()
  const poses=[]
  for(let tick=0;tick<390;tick++){
    if(tick===317)m.ball.x=212
    play(m,0,{dir:0,jump:tick===270,shot:tick===317?'clear':undefined})
    const p=m.players[0]
    const id=foot.pose(p,tick*STEP,undefined,m)
    const {name}=engineerPose({id,age:overheadAge(foot),feet:foot.feet,landing:foot.landing,progress:foot.progress,height:p.height,vy:p.vy})
    poses.push(name)
  }
  assert.ok(poses.indexOf('arch')>0)
  assert.ok(poses.indexOf('lead')>poses.indexOf('arch')&&poses.indexOf('lead')<315)
  assert.ok(!poses.slice(317).includes('arch'))
  assert.ok(poses.indexOf('cross')>317)
  assert.ok(!poses.slice(poses.indexOf('cross')).includes('arch'))
  assert.equal(m.result,'漏接')
})

function standing(hit){
  return engineerPose({id:12,feet:8,hit,height:0,vy:0,progress:0})
}

test('planted forehand transfers weight through the backpack and never teleports the feet on contact',()=>{
  const poses=[]
  const m=new Practice(lineup,{feed:'clear',speed:'normal'}),foot=new Footwork()
  let contact
  for(let tick=0;tick<415;tick++){
    play(m,0,tick===320?hit:empty())
    const p=m.players[0],b=m.ball
    if(m.events.includes('clear'))contact={kind:'drive',height:FLOOR-b.y,ahead:b.x-p.x}
    const stroke=contact&&p.swing?{...contact,age:.21-p.swing}:undefined
    const id=foot.pose(p,tick*STEP,stroke,m)
    const pose=engineerPose({id,hit:stroke??foot.followThrough,age:overheadAge(foot),feet:foot.feet,height:0,vy:0,progress:0})
    assert.equal(pose.x,0)
    assert.equal(pose.y,0)
    if(pose.name==='meet'){
      assert.ok(stroke)
      assert.ok(Math.hypot(pose.palm.x-contact.ahead,pose.palm.y+contact.height)<4)
    }
    if(poses.at(-1)!==pose.name)poses.push(pose.name)
  }
  assert.deepEqual(poses,['idle','guard','braceUp','rock','point','drawBack','driveHip','leadElbow','reachUp',
    'meet','accelerate','diagonal','level','sweepDown','dipPalm','drawIn','farHip','finishTurn','pivotBack',
    'releaseElbow','unwind','easeBack','lowerArm','restArms','square','idle'])
})

test('low lifts rise from the floor, drives start level and blocks stop short',()=>{
  function path(kind,ahead,height){
    const poses=[]
    for(let i=0;i<660;i++){
      const action=standing({kind,ahead,height,age:i/1000})
      if(poses.at(-1)!==action.name)poses.push(action.name)
      assert.equal(action.x,0)
    }
    return poses
  }
  assert.deepEqual(path('clear',17,6),actions.lift.slice(5))
  assert.deepEqual(path('clear',20,18),actions.lift.slice(6))
  assert.equal(path('weak',30,5)[0],'lunge')
  assert.ok(!actions.lift.includes(path('serve',17,45)[0]))
  assert.deepEqual(path('drive',22,41),['drive','level','sweepDown','drawIn','unwind','easeBack','square'])
  assert.deepEqual(path('block',17,30),['waist','easeBack','square'])
  assert.equal(path('drop',4,65)[0],'meet')
  const far=standing({kind:'clear',ahead:48,height:37,age:0})
  assert.equal(far.name,'stepFlat')
  assert.ok(Math.hypot(far.palm.x-48,far.palm.y+37)<4)
})

test('short practice feed plays the rig lift in order and only follows through after contact',()=>{
  for(const playShot of [true,false]){
    const m=new Practice(lineup,{feed:'drop',speed:'normal'}),foot=new Footwork(),p=m.players[0]
    p.x=188
    const poses=[]
    let contact
    for(let tick=0;tick<395;tick++){
      const shot=playShot&&m.phase==='play'&&m.last===1&&FLOOR-m.ball.y<=20
      play(m,0,shot?hit:empty())
      if(m.last===0&&!contact)contact={kind:'clear',ahead:m.ball.x-p.x,height:FLOOR-m.ball.y,tick}
      const age=contact?(tick-contact.tick)*STEP:Infinity
      const stroke=age<.21?{...contact,age}:undefined
      const id=foot.pose(p,tick*STEP,stroke,m)
      const pose=engineerPose({id,age:overheadAge(foot),hit:stroke??foot.followThrough,progress:0,height:0,vy:0})
      if(poses.at(-1)!==pose.name)poses.push(pose.name)
      if(age===0){
        assert.equal(pose.name,'knee')
        assert.ok(Math.hypot(pose.palm.x-contact.ahead,pose.palm.y+contact.height)<3)
      }
      if(age>=.19&&age<.31)assert.equal(pose.name,'liftTurn')
    }
    assert.equal(actions.lift.length,16)
    assert.deepEqual(poses,['idle',...actions.lift.slice(0,playShot?16:6),'idle'])
  }
})

test('a buffered smash defence stays low until contact on either side',()=>{
  for(const i of [0,1]){
    const m=new Match(0,lineup),p=m.players[i],foot=new Footwork()
    m.phase='play'
    m.last=1-i
    Object.assign(m.ball,{smash:true,x:p.x+p.facing*63,y:FLOOR-39,vx:-p.facing*300,vy:130,drag:1})
    for(let tick=0;tick<16;tick++){
      play(m,i,tick===0?hit:empty())
      if(m.last===i)break
      const id=foot.pose(p,tick*STEP,undefined,m)
      const pose=engineerPose({id,age:overheadAge(foot),height:0,vy:0,progress:0})
      assert.equal(pose.name,'check')
    }
    assert.equal(m.last,i)
  }
})

test('holding forward can soften the push without cancelling it, then recover before the slow ends',()=>{
  for(const side of [0,1]){
    const m=new Match(0,lineup),p=m.players[side]
    m.players[1-side].rage=100
    receive(m,1-side)
    receive(m,side,'clear',0,17,37)
    const x=p.x
    for(let t=0;t<KNOCK;t++)play(m,side,{dir:p.facing})
    const lost=(x-p.x)*p.facing
    const stride=RUN_SPEED*.6*STEP
    assert.ok(Math.abs(lost-(48-KNOCK*stride))<1e-6)
    const recoveryTicks=Math.ceil(48/stride)
    for(let t=KNOCK;t<recoveryTicks-1;t++)play(m,side,{dir:p.facing})
    assert.ok((p.x-x)*p.facing<0)
    play(m,side,{dir:p.facing})
    assert.ok((p.x-x)*p.facing>0)
    assert.ok(p.slow>0)
    assert.equal(p.stun,0)
  }
})

test('the rig plants its boots before takeoff and uses a single jump height',()=>{
  for(const vy of [150,-150]){
    let prev=0
    for(let height=1;height<=52;height++){
      const pose=engineerPose({id:10,progress:0,height,vy})
      const visible=height-pose.y
      assert.ok(visible>=prev&&visible<=height)
      if(height<=19)assert.equal(visible,0)
      if(height>=38)assert.equal(visible,height)
      prev=visible
    }
  }
  const drive=standing({kind:'drive',age:0,ahead:22,height:41})
  assert.ok(Math.hypot(drive.palm.x-22,drive.palm.y+41)<3)
})

test('at 60 Hz the high smash shows elbow lead and keeps the downward extension visible',()=>{
  for(let phase=0;phase<1;phase+=.125){
    const seen=[]
    const stop=new HitStop()
    stop.start('perfect',0,{palm:true})
    let motionTime=0
    for(let frame=-7;frame<=9;frame++){
      const clock=(frame+phase)*GAME_SPEED/60
      if(frame>=0)motionTime+=stop.advance(frame===0?clock:GAME_SPEED/60)
      const age=frame<0?clock:motionTime
      const hit=age<0?undefined:{kind:'perfect',age,ahead:17,height:62}
      const p=engineerPose({id:hit?12:11,age,height:51,vy:0,hit,progress:0})
      if(p.name!==seen.at(-1)?.name)seen.push(p)
    }
    const first=seen.findIndex(p=>p.name==='lead')
    const arc=seen.slice(first,first+8)
    assert.deepEqual(arc.map(p=>p.name),['lead','cock','whip','strike','driveThrough','press','snap','cross'])
    const [a,b,c,d]=arc.slice(3,7).map(p=>p.palm)
    assert.ok(a.y<b.y&&b.y<c.y&&c.y<d.y)
    assert.ok(a.x<b.x&&b.x<c.x&&c.x>d.x)
    assert.ok(b.y-a.y<18&&c.y-b.y<18)
    assert.equal(arc.at(-1).palm,undefined)
  }
})
