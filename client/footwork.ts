import {FLOOR,type Player,type Match} from '../core/match.ts'
import {groundLead} from '../characters/engineer/ground.ts'
import {overheadHit} from '../characters/common/overhead.ts'
import {landingDuration} from '../characters/common/jump.ts'
import {heavy,type Swing} from './impact.ts'

// Anticipate a descending overhead in court coordinates, before mirroring.
// Stop short of the forward swing until a shot actually connects.
function prepare(m:Match,side:Player['side']){
  if(m.phase!=='play'||m.pending||m.last===side)return
  const p=m.players[side],b=m.ball
  const height=FLOOR-p.height-b.y
  const closing=b.vy+p.vy
  if(height<35||closing<=0||b.smash)return
  if(p.hero==='engineer'&&!p.height){
    // The shuttle accelerates down and loses horizontal speed. Forecast
    // the top of the standing window, including on a buffered return.
    const drop=Math.max(0,height-66)
    const lead=2*drop/(closing+Math.sqrt(closing*closing+2*b.gravity*drop))
    if(lead>groundLead)return
    const travel=b.drag?-Math.expm1(-b.drag*lead)/b.drag:lead
    const dx=(b.x+b.vx*travel-p.x)*p.facing
    if(dx< -5||dx>49)return
    // Only lift the elbow until the shot connects. If the player waits,
    // relax back into the stance as the shuttle passes the shoulder.
    const release=Math.max(0,56-height)*.008
    return -Math.max(lead,p.buffer?.018:.036+release)
  }
  if(p.hero==='engineer'&&p.height){
    // Predict only the coil. Even an instant keypress at the top of the
    // legal window should be preceded by the left palm dropping and
    // the right elbow leading. Release the pose if the shuttle passes.
    const lead=(height-64)/closing
    const travel=Math.max(0,lead)
    const dx=(b.x+b.vx*travel-p.x)*p.facing
    if(p.height<35||lead>.14||dx< -5||dx>50)return
    return -Math.max(.029,lead,.029+(49-height)*.008)
  }
  // A buffered standing return can meet a clear at the top of the
  // playable window. Leave enough time to raise the elbow by then.
  const planted=p.hero==='magician'&&!p.height
  const until=Math.max(0,(height-(planted?66:50))/closing)
  const ahead=(b.x+b.vx*until-p.x)*p.facing
  if(until>.23||ahead< -5||ahead>51)return
  if(planted){
    // Let the arm unwind if the player watches the shuttle drop past
    // the overhead window, instead of cutting from full coil to idle.
    if(!p.buffer&&height<56)return -.045-(56-height)*.005
    return -Math.max(p.buffer?.018:.045,until)
  }
  // A predicted contact can cue the raised elbow but must not pull the
  // magician's aiming hand down. Only an actual stroke starts the whip.
  if(p.hero==='magician'&&p.height>0){
    if(p.height<41||until>.055)return
    return -.12
  }
  return -Math.max(p.height>0?.016:.032,until)
}

// Visual state only. Use the last displayed position, never the predicted
// input, so running into the court boundary also stops the feet.
export class Footwork {
  private x?:number
  private distance=0
  get progress(){return (this.distance%12)/12}
  private airborne=false
  private landed=-Infinity
  private stepUntil=-Infinity
  private returned=false
  private jumpWhiff=false
  private swingLead=.14
  private contactTime=0
  followThrough?:Swing
  landing?:number
  private pointStart?:number
  feet?:number
  turnTime?:number
  freeSwing?:number
  dust={x:0,t:-Infinity,small:false}

  // Scoring freezes the simulation immediately, even at the top of a jump.
  // Finish that jump on the display only, then release the striking pose.
  afterPoint(p:Player,t:number,finished:boolean){
    if(!finished){
      this.pointStart=undefined
      return p
    }
    this.pointStart??=t
    const age=t-this.pointStart
    const height=p.height>0?Math.max(0,p.height+p.vy*age-357.5*age*age):0
    return {...p,height,vy:height?p.vy-715*age:0,run:0,buffer:0,swing:0,recovery:0}
  }

  pose(p:Player,t:number,hit?:Swing,match?:Match){
    const delta=this.x===undefined?0:(p.x-this.x)*p.facing
    this.x=p.x
    const air=p.height>0
    if(this.airborne!==air){
      this.dust={x:p.x,t,small:false}
      this.returned=false
      if(air){
        this.followThrough=undefined
        this.jumpWhiff=false
      }else this.landed=t
    }
    this.airborne=air
    if(!air&&p.run&&!p.stun&&Math.abs(delta)>.01&&Math.abs(delta)<18){
      const prev=this.distance
      this.distance=(prev+delta+96)%96
      if(Math.floor((prev+24)/48)!==Math.floor((prev+delta+24)/48)&&t-this.landed>.17){
        this.dust={x:p.x-9*Math.sign(delta)*p.facing,t,small:true}
      }
      this.stepUntil=t+.035
    }
    const moving=!air&&t<this.stepUntil&&p.run&&!p.stun
    if(!moving)this.distance=0
    const stride=Math.floor(this.distance/12)
    this.feet=undefined
    const previousLead=this.turnTime
    this.turnTime=undefined
    this.landing=undefined
    // The attack timer can expire well before touchdown. Continue the
    // visual follow-through without extending the input lock or hit cue.
    if(p.stun||p.buffer||(!air&&(t-this.landed>=landingDuration||moving&&!p.recovery))){
      this.followThrough=undefined
    }else if(hit&&air){
      this.followThrough=overheadHit(hit)?{...hit}:undefined
      this.contactTime=t-hit.age
    }
    if(this.followThrough){
      this.followThrough.age=t-this.contactTime
      if(!air)this.landing=t-this.landed
    }
    if(p.stun){
      this.jumpWhiff=false
      this.freeSwing=undefined
      return air?14:15
    }
    // The input buffer expires before the arm finishes its swing. Keep
    // following the swing timer unless the shuttle actually makes contact.
    const newStroke=p.buffer>0&&p.swing>(this.freeSwing??0)
    if(hit||!p.swing)this.freeSwing=undefined
    else if(p.buffer>0||this.freeSwing!==undefined)this.freeSwing=p.swing

    // Keep a missed aerial stroke on the same set of whole-body drawings
    // through touchdown, even when the swing timer expires in midair.
    if(hit||newStroke)this.jumpWhiff=false
    if(air&&this.freeSwing!==undefined&&(p.hero==='magician'||p.hero==='engineer'))this.jumpWhiff=true
    if(!air&&this.jumpWhiff){
      if(t-this.landed>=landingDuration||(moving&&!p.swing))this.jumpWhiff=false
      else this.landing=t-this.landed
    }

    if(hit){
      if(hit.ahead< -5){
        if(air)this.returned=true
        else this.feet=moving?stride:hit.height>30?8:9
        return 10
      }
      if(air){
        this.returned=true
        if(heavy(hit.kind))return hit.age<.078?12:hit.age<.15?13:14
        if(hit.kind==='slice'||hit.kind==='drop')return hit.age<.135?13:14
        return hit.height>37&&hit.age<.085?12:13
      }
      // Grounded overheads use the striking torso on planted or running
      // legs. A low pickup stays below the waist until the lift begins.
      if(moving)this.feet=stride
      if(hit.height>=36){
        this.feet??=8
        return hit.age<.082?12:13
      }
      if(hit.height<16&&hit.age<.115)return 15
      if(hit.age>=.115&&hit.kind!=='block'){
        this.feet??=9
        return 13
      }
      return 9
    }
    if(match&&!this.returned&&!this.jumpWhiff&&!p.recovery&&(!p.swing||p.buffer>0)&&(!air||p.height>=24)){
      // On a fast, low approach a buffered input would otherwise start
      // an overhead whiff, then jump straight to a crouch at contact.
      if(p.hero==='engineer'&&!air&&match.phase==='play'&&!match.pending&&match.last!==p.side){
        const {ball:b,players}=match,receiver=players[p.side]
        const ahead=(b.x-receiver.x)*receiver.facing
        if((b.smash||FLOOR-b.y<35)&&b.vy>0&&ahead>=-16&&ahead<49+Math.abs(b.vx)*.1&&(!moving||p.buffer)){
          return 9
        }
      }
      this.turnTime=prepare(match,p.side)
      if(this.turnTime!==undefined){
        if(!air)this.feet=moving?stride:8
        return 11
      }
    }
    if(this.freeSwing!==undefined){
      // A whiff starts from the elbow position already shown, even if
      // the contact prediction disappears on the input tick.
      if(p.hero==='engineer'){
        if(newStroke){
          const duration=air?.14:groundLead
          this.swingLead=Math.min(duration,Math.max(0,-(previousLead??-duration)))
        }
        this.turnTime=.21-(.21+this.swingLead)*this.freeSwing/.27
      }
      if(air)this.returned=true
      else this.feet=moving?stride:8
      return this.freeSwing>.20?11:this.freeSwing>.115?12:13
    }
    if(air){
      if(this.returned||p.recovery>0||(!p.buffer&&p.swing>0))return 14
      this.turnTime=-.34+.20*Math.min(1,p.height/48)
      if(p.height>=30)return 11
      // An unplayed jump comes back down with the arm still behind the body.
      return 10
    }
    if(p.recovery>.16||t-this.landed<(moving?.04:.086))return 15
    if(moving&&!p.recovery)return stride
    if(p.recovery>0||t-this.landed<.15)return 9
    return 8
  }
}
