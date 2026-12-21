import {jumpLeg,jumpBelt} from '../characters/common/jump.ts'
import {overhead,overheadHit} from '../characters/common/overhead.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Match,FLOOR} from '../core/match.ts'
import {Footwork} from '../client/footwork.ts'
import {views} from '../client/perspective.ts'

test('both receivers coil before a high return without spending a shot',()=>{
  for(const side of [0,1]){
    const m=new Match(1-side), steps=views.map(()=>new Footwork())
    for(let tick=0;tick<128;tick++){
      const inputs=[{dir:0},{dir:0}]
      if(!tick)inputs[1-side].shot='clear'
      m.step(inputs)
      for(const view of views){
        const step=steps[view.left]
        const id=step.pose(view.player(m.players[side]),tick/120,undefined,m)
        if(tick===116){
          assert.equal(id,11)
          assert.equal(step.feet,8)
          assert.ok(step.turnTime<0)
        }
        if(tick<60)assert.equal(id,8)
      }
    }
    assert.equal(m.rally,1)
    assert.equal(m.players[side].swing,0)
  }
})

test('pelvis leads the shoulder, the free arm folds and the racket follows across',()=>{
  const smash={kind:'perfect',ahead:28,height:53}
  const at=t=>overhead(t,26,t>=0?smash:undefined)
  const loaded=at(-.13),drive=at(-.06),follow=at(.11),guard=at(.21)
  assert.ok(loaded.hipX<0 && loaded.shoulderX<loaded.freeX)
  assert.ok(drive.hips>0 && drive.shoulders<0)
  assert.ok(follow.shoulderX>follow.freeX && follow.freeAngle>2)
  assert.ok(follow.bat.y>follow.shoulderY && follow.bat.angle>Math.PI/2)
  assert.ok(guard.bat.angle<0 && Math.abs(guard.shoulders)<.01)
  assert.ok(overhead(.08,26,{...smash,kind:'slice'}).shoulders<at(.08).shoulders)
})

test('the string bed meets the high shuttle at contact, including in stride',()=>{
  for(const [ahead,height] of [[6,60],[22,46],[28,53],[32,62]]){
    for(const belt of [24,26,27]){
      const {bat}=overhead(0,belt,{kind:'perfect',ahead,height})
      assert.ok(Math.hypot(bat.x+bat.reach*Math.cos(bat.angle)-ahead,
                           bat.y+bat.reach*Math.sin(bat.angle)+height)<1)
    }
  }
  for(const kind of ['serve','block','weak'])assert.ok(!overheadHit({kind,ahead:19,height:42}))
  assert.ok(!overheadHit({kind:'drop',ahead:15,height:23}))
  assert.ok(!overheadHit({kind:'clear',ahead:-17,height:55}))
})

test('a jump smash keeps its follow-through until touchdown and bends the knees on landing',()=>{
  const p=new Match().players[0],step=new Footwork()
  const hit={kind:'perfect',age:0,ahead:17,height:62,color:'white'}
  p.height=51
  step.pose(p,1,hit)
  p.height=26
  p.vy=-185
  step.pose(p,1.28)
  assert.equal(step.followThrough?.kind,'perfect')
  assert.ok(step.followThrough.age>.27)
  p.height=p.vy=0
  step.pose(p,1.39)
  assert.equal(step.landing,0)
  step.pose(p,1.47)
  assert.ok(step.landing>.07)
  step.pose(p,1.7)
  assert.equal(step.followThrough,undefined)
  assert.equal(step.landing,undefined)
})

test('a full jump return from a simulated serve unwinds once and releases after landing',()=>{
  const m=new Match(1),step=new Footwork()
  let contact,landed=false
  for(let tick=0;tick<205;tick++){
    m.step([{dir:0,jump:tick===75,shot:tick===109?'clear':undefined},{dir:0,shot:tick===0?'clear':undefined}])
    const p=m.players[0]
    if(tick===109){
      assert.ok(m.events.includes('smash'))
      contact={kind:'perfect',ahead:m.ball.x-p.x,height:FLOOR-m.ball.y-p.height,color:'white'}
    }
    const age=(tick-109)/120
    const hit=contact&&age<.21?{...contact,age}:undefined
    const before=structuredClone(p)
    step.pose(p,tick/120,hit,m)
    assert.deepEqual(p,before)
    if(tick<109)continue
    if(p.height>0){
      assert.ok(Math.abs(step.followThrough.age-age)<1e-6)
      assert.equal(step.landing,undefined)
    }else if(!landed){
      assert.equal(step.landing,0)
      landed=true
    }
  }
  assert.ok(landed)
  assert.equal(step.followThrough,undefined)
})

test('both heels tuck behind the knees before the elbow leads the racket',()=>{
  const jump={height:49,vy:54}
  const load=overhead(-.125,26,undefined,jump)
  for(const side of [-1,1]){
    const leg=jumpLeg(side,jump,-.125,load.hipX,load.hips)
    assert.ok(leg.ankleX<leg.kx-8)
    assert.ok(Math.abs(leg.ankleY-leg.ky)<3)
  }
  const whip=overhead(-.037,26,undefined,jump)
  assert.ok(whip.elbowX>whip.shoulderX)
  assert.ok(whip.bat.x<whip.elbowX && Math.sin(whip.bat.angle)>0)
  const hit={kind:'perfect',ahead:17,height:62}
  const {bat}=overhead(0,26,hit,jump)
  assert.ok(Math.hypot(bat.x+bat.reach*Math.cos(bat.angle)-17,bat.y+bat.reach*Math.sin(bat.angle)+62)<1)
  const drop=overhead(.25,26,hit,{height:23,vy:-200})
  assert.ok(drop.bat.angle>0 && drop.lean>0)
})

test('the trailing shoe touches first, then both feet hold while the knees flex',()=>{
  const at=landing=>({height:0,vy:0,landing})
  const leg=(side,t)=>jumpLeg(side,at(t),.36+t,1,.6)
  assert.ok(leg(1,0).ankleY<leg(-1,0).ankleY)
  assert.ok(jumpBelt(at(.08))<jumpBelt(at(0))-4)
  assert.ok(leg(-1,.08).ky< -6)
  for(const side of [-1,1]){
    for(const t of [.04,.08,.16,.24]){
      assert.equal(leg(side,t).ankleX,side*10)
      assert.ok(Math.abs(leg(side,t).ankleY+3.4)<1e-8)
    }
  }
})

test('the racket crosses to the far hip and stays behind the body through touchdown',()=>{
  for(const [ahead,height] of [[17,62],[22,46]]){
    const at=age=>overhead(age,26,{kind:'perfect',age,ahead,height},
      {height:0,vy:0,landing:age>=.365?age-.365:undefined})
    const headX=({bat})=>bat.x+bat.reach*Math.cos(bat.angle)
    assert.ok(headX(at(.02))>ahead)
    for(let ms=115;ms<=430;ms+=5){
      const pose=at(ms/1000)
      assert.ok(headX(pose)<pose.hipX, `racket outside at ${ms} ms`)
      assert.ok(pose.bat.x<pose.elbowX && pose.elbowX>pose.freeX)
      assert.ok(pose.bat.behind && pose.turnIn>.75)
    }
    for(const age of [0,.605]){
      assert.equal(at(age).turnIn,0)
      assert.equal(at(age).bat.behind,false)
    }
  }
})

test('the striking arm passes across the face before the elbow folds',()=>{
  const at=t=>overhead(t,26,{kind:'perfect',age:t,ahead:17,height:62},{height:50,vy:-10})
  for(const t of [.025,.04,.055]){
    const a=at(t)
    assert.ok(a.shoulderX<a.chestX+5 && a.elbowX>a.chestX+5)
    assert.ok(a.elbowY<-37 && a.bat.x>a.elbowX)
    assert.ok(Math.abs(a.upper-a.lower)<.05)
    assert.ok(Math.hypot(a.bat.x-a.shoulderX,a.bat.y-a.shoulderY)>15)
    assert.equal(a.tucked,false)
  }
  const end=at(.11)
  assert.ok(end.lower-end.upper>.9 && end.tucked)
  for(const kind of ['drop','slice']){
    const p=overhead(.11,26,{kind,ahead:17,height:62})
    assert.equal(p.bat.behind,false)
    assert.equal(p.turnIn,0)
  }
})

test('the hips turn first, then the back replaces the breastplate through landing',()=>{
  const at=(age,kind='perfect')=>overhead(age,26,{kind,age,ahead:17,height:62},
    {height:0,vy:0,landing:age>=.365?age-.365:undefined})
  assert.ok(at(0).waistTurn>at(0).back)
  const poses=[.025,.04,.055,.075,.095].map(t=>at(t))
  for(let i=1;i<poses.length;i++){
    assert.ok(poses[i].back>poses[i-1].back)
  }
  assert.ok(poses[0].back<.4 && poses[4].back>.9)
  for(const t of [.11,.185,.365]){
    const p=at(t)
    assert.ok(p.back>.95 && p.waistTurn>.95)
    assert.ok(p.shoulderX-p.chestX>5)
  }
  const landing=at(.445)
  for(const side of [-1,1]){
    const foot=jumpLeg(side,landing.jump,landing.t,landing.hipX,landing.hips,landing.waistTurn)
    assert.equal(foot.ankleX,side*10)
    assert.ok(Math.abs(foot.ankleY+3.4)<1e-8)
  }
  assert.equal(at(.605).back,0)
  assert.equal(at(.605).waistTurn,0)
  assert.equal(at(.11,'drop').back,0)
})

test('the right knee drives the scissor before the foot releases and the torso settles',()=>{
  function at(t){
    const u=(t+.345)/.71
    const j={height:208*u*(1-u),vy:208*(1-2*u)/.71}
    const p=overhead(t,jumpBelt(j),{kind:'perfect',age:t,ahead:17,height:62},j)
    const leg=side=>jumpLeg(side,j,t,p.hipX,p.hips,p.waistTurn)
    return {...p,left:leg(-1),right:leg(1)}
  }
  const load=at(-.12),hit=at(0),kick=at(.12),drop=at(.29)
  assert.ok(load.right.kx<load.left.kx && hit.right.kx>hit.left.kx)
  assert.ok(hit.right.ankleX<hit.right.kx-5)
  assert.ok(kick.right.ankleX>hit.right.ankleX+8)
  assert.ok(kick.left.ankleX<kick.left.kx-6)
  assert.ok(kick.left.ankleY<kick.right.ankleY-3)
  assert.ok(kick.lean>drop.lean+.08 && drop.hipX<kick.hipX-1)
  assert.ok(drop.left.ankleY>kick.left.ankleY+4)
})

test('a stationary smash finishes in guard without dropping into a second crouch',()=>{
  const m=new Match(),step=new Footwork(),p=m.players[0]
  p.height=15
  step.pose(p,0,{kind:'perfect',age:0,ahead:17,height:62,color:'white'})
  p.height=0
  for(let frame=0;frame<=40;frame++){
    const t=frame/120
    p.recovery=Math.max(0,.28-t)
    const id=step.pose(p,.1+t)
    if(t>=.24 && !step.followThrough)assert.equal(id,8)
    if(t>.3)assert.equal(step.followThrough,undefined)
  }
})

test('the boots pass at different heights without tangling during a scissor',()=>{
  for(const dt of [-.08,0,.06]){
    for(let ms=-120;ms<=180;ms+=4){
      const t=ms/1000,u=(t+.345+dt)/.71
      const j={height:208*u*(1-u),vy:208*(1-2*u)/.71}
      const p=overhead(t,jumpBelt(j),t>=0?{kind:'perfect',age:t,ahead:17,height:62}:undefined,j)
      const [left,right]=[-1,1].map(side=>jumpLeg(side,j,t,p.hipX,p.hips,p.waistTurn))
      const gap=Math.hypot(right.ankleX-left.ankleX,right.ankleY-left.ankleY)
      assert.ok(gap>=8,`boots only ${gap.toFixed(1)} apart at ${ms} ms`)
      if(Math.abs(right.kx-left.kx)<3)assert.ok(right.ankleY>left.ankleY+6)
    }
  }
})
