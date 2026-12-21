// Coordinates are relative to the player's simulated position at the floor.
// Both knees point forward (the local +x direction) in the side view.
export type Jump={height:number,vy:number,landing?:number}

export function ease(t:number,start:number,end:number){
  const u=Math.min(1,Math.max(0,(t-start)/(end-start)))
  return u*u*(3-2*u)
}
export const mix=(a:number,b:number,u:number)=>a+(b-a)*u

// The attack lock runs for .28 s after touchdown. Keep the eased-out
// stance through that last interval instead of cutting back to a squat.
export const landingDuration=.28

function compression(landing=0){
  return ease(landing,0,.084)-ease(landing,.084,.24)
}

// A strike can happen on either side of the apex. Time the scissor off
// the strike, but prepare for the floor from actual height and velocity.
export function jumpPhase(jump:Jump,t:number){
  const {height,vy,landing}=jump
  const rising=vy>0&&landing===undefined
  const drive=ease(t,-.085,.092)
  const kick=ease(t,-.08,.15)
  const release=ease(t,.098,.315)
  const descent=rising?0:1-ease(height,0,51)
  return {rising,drive,kick,release,descent,absorb:compression(landing)}
}

export function jumpBelt(jump?:Jump){
  if(!jump)return 26
  if(jump.vy>0)return 26-4*(1-ease(jump.height,0,16))
  return 26-4.5*compression(jump.landing)
}

export function jumpLeg(side:1|-1,jump:Jump,t:number,hipX:number,hips:number,waistTurn=0,extension=0){
  const thigh=11.8+extension/2,shin=10.9+extension/2
  const {height,landing}=jump
  const {drive,kick,release,rising,descent}=jumpPhase(jump,t)
  const right=side===1
  const x=hipX+side*3.3*Math.sin(hips)
  // The right heel drops below the folded left leg before the knees
  // pass. Keep that separation until the right shin swings forward.
  const tuck=ease(height,4,36)
  const drop=ease(t,-.125,-.052)
  const pass=tuck*drop*(1-ease(t,-.014,.078))
  const coil=tuck*(1-drop)
  const belt=jumpBelt(jump)
  const y=3-belt-extension-.42*(26-belt)
    +side*(pass+waistTurn*(1-2.4*kick*(1-descent)))
  const upper=right?-.21-.15*coil+.87*drive+.08*waistTurn-.33*release:
    .21+.22*tuck+.15*coil-.80*drive+.19*release
  const lower=right?mix(-.2-1.14*tuck-.24*coil+.46*pass,.36,kick)+.04*release:
    mix(.10-1.82*tuck+.41*coil,-1.42,kick)+.78*release
  const plant=rising?1-ease(height,0,21):descent
  const toe=!rising&&right?1-ease(landing??0,0,.038):0
  // On a late hit, finish the exchange before reaching the floor.
  const stance=mix(-9,10,Math.max(drive,landing!==undefined?1:descent*ease(t,-.085,0)))
  const ankleX=mix(x+thigh*Math.sin(upper)+shin*Math.sin(lower),side*stance,plant)
  const ankleY=mix(y+thigh*Math.cos(upper)+shin*Math.cos(lower),-3.4-toe*3,plant)
  // Solve both links from the planted ankle, so a lowering hip flexes
  // the knee without pushing the foot through the floor.
  const dx=ankleX-x,dy=ankleY-y
  const d=Math.min(thigh+shin,Math.hypot(dx,dy))
  const bend=Math.acos(Math.min(1,(d*d+thigh*thigh-shin*shin)/(2*thigh*d)))
  const a=Math.atan2(dx,dy)+bend
  const kx=x+thigh*Math.sin(a),ky=y+thigh*Math.cos(a)
  const b=Math.atan2(ankleX-kx,ankleY-ky)
  // Let the toe follow the shin, including when the knee is tucked.
  const shoe=mix(.23-.55*b,.28*toe,plant)
  return {x,y,kx,ky,ankleX,ankleY,a,b,shoe}
}
