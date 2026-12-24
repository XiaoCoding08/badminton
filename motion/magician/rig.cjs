// All costume paths are measured on the approved 1774 x 887 turnaround.
// The glove closing around the handle and the racket are drawn in joint space.
const {createCanvas,loadImage}=require('@napi-rs/canvas')
const {rad,angle,step,distance}=require('./skeleton.cjs')
const path=require('node:path')
const sheet=path.resolve(__dirname,'../../characters/magician/design/v1/pixel/幻牌魔术师-像素三视图.png')
const scale=180/832,unit=scale*14
function at(c,[x,y],a,fn,sx=1,sy=1){
 c.save();c.translate(x,y);c.rotate(rad*a);c.scale(sx,sy);fn();c.restore()
}
function polygon(c,p){
 c.beginPath();c.moveTo(p[0],p[1])
 for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
 c.closePath()
}
function disk(c,color,x,y,rx,ry=rx,stroke='',w=.25){
 c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill()
 if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
}
function line(c,a,b,color,w){
 c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.stroke()
}
function makeSkin(src){
 function cut(x,y,points){
  const xs=points.filter((_,i)=>i%2===0),ys=points.filter((_,i)=>i%2)
  const l=Math.min(...xs),t=Math.min(...ys)
  const b=createCanvas(Math.max(...xs)-l,Math.max(...ys)-t).getContext('2d')
  b.translate(-l,-t);polygon(b,points);b.clip();b.drawImage(src,0,0)
  return (c,p,a=0,sx=1,sy=sx)=>at(c,p,a,()=>c.drawImage(b.canvas,l-x,t-y),sx/14,sy/14)
 }
 return {
  head:cut(896,176,[728,6,990,6,990,178,940,179,902,173,864,175,805,175,735,120]),
  chest:cut(380,410,[354,169,405,169,412,191,465,207,460,232,435,308,442,368,430,424,327,424,319,371,324,309,298,227,289,203,346,191]),
  collar:cut(894,177,[855,174,903,173,931,183,939,205,953,220,942,244,878,229,846,211]),
  bib:cut(894,177,[918,181,948,209,978,222,980,282,956,316,948,289,937,248,923,220]),
  // The free lower edge is a separate layer so that the hand can cross it.
  mantle:cut(886,217,[840,202,880,199,916,205,922,232,900,292,888,321,863,340,839,461,831,474,780,478,743,411,758,282]),
  rear:cut(1427,219,[1343,202,1372,197,1370,176,1481,175,1488,201,1515,207,1527,250,1577,310,1514,347,1502,367,1430,410,1353,364,1337,341,1281,310]),
  tail:cut(340,370,[323,353,358,368,333,457,319,514,287,554,264,630,245,616,260,501,281,480,299,418]),
  thigh:cut(415,409,[380,387,423,383,431,438,444,526,447,584,439,602,424,610,411,609,396,598,391,573,382,490,380,436]),
  shin:cut(887,599,[865,589,878,581,901,582,914,595,900,658,910,670,899,726,894,778,884,797,846,798,834,720,833,666,846,646]),
  boot:cut(868,793,[847,771,891,764,900,791,934,810,967,818,970,868,831,862,833,789]),
  upper:cut(449,251,[423,252,447,229,459,246,470,285,492,333,487,355,449,363,435,321,433,301]),
  sleeve:cut(470,330,[443,312,484,312,502,368,515,413,505,426,471,431,454,395,451,364]),
  glove:cut(488,423,[470,420,506,415,512,506,470,509,465,449]),
  cap:cut(888,223,[854,209,878,201,910,204,917,215,905,233,887,245,843,278,828,280]),
  belt:cut(380,363,[323,344,377,349,442,345,438,377,383,380,321,374])
 }
}
function limb(c,skin,a,b,length,tilt=0,width=1){
 skin(c,a,angle(a,b)-90-tilt,width,distance(a,b)*14/length)
}
function leg(c,skin,{hip,knee,ankle,pitch},far){
 line(c,hip,knee,'#251743',4.5)
 disk(c,'#2c2053',...knee,2.08)
 limb(c,skin.thigh,hip,knee,190,-2,1.08)
 limb(c,skin.shin,knee,ankle,194,6)
 skin.boot(c,ankle,pitch)
 if(far){
  line(c,hip,knee,'#100d3144',4.35)
  line(c,knee,ankle,'#100d3136',3.2)
 }
}
function upper(c,skin,arm,elbow){
 line(c,arm,elbow,'#1e133c',3.63)
 limb(c,skin.upper,arm,elbow,90,-13,1.05)
 disk(c,'#27184b',...elbow,1.83)
}
function sleeve(c,skin,elbow,wrist){
 line(c,elbow,wrist,'#221240',3.22)
 limb(c,skin.sleeve,elbow,wrist,96,-12,1.04)
}
function openHand(c,joint,hand){
 const a=angle(joint,hand)
 at(c,hand,a,()=>{
  // Splayed fingers read as an aiming hand at match resolution.
  for(const [y,d] of [[-1.05,5],[-.28,5.5],[.53,5.1],[1.25,4.4]]){
   line(c,[1.8,y*.62],[d,y*1.4],'#332549',1.05)
   line(c,[1.8,y*.62],[d,y*1.4],'#ede6ff',.68)
  }
  disk(c,'#c5badf',1.35,0,1.9,1.34)
  line(c,[.3,-.35],[2.6,-2.3],'#483159',1.35)
  line(c,[.3,-.35],[2.6,-2.3],'#fff7ff',.85)
  line(c,[.1,-.45],[2.2,-.57],'#fdf9ff',1.06)
 },.86,.87)
}
// In handle space +x always points to the strings. On a low pickup the
// wrist rolls under the grip. The edge of the palm leads the thumb into
// view, then recedes as the racket comes through.
function liftGrip(c,s,wrist){
 const u=s.roll, ink='#30203e',mid='#dcd3f5',white='#fffaff'
 const heel=step(s.grip,s.shaft+90,1.6*u-.58)
 line(c,wrist,heel,ink,2.85)
 line(c,wrist,heel,mid,2.3)
 at(c,s.grip,s.shaft,()=>{
  const y=1.45*u-.6,side=4*u*(1-u)
  disk(c,'#9580ac',-.32,y,1.78,1.13+.38*side,ink,.28)
  disk(c,white,-.32,y,1.58,.87+.38*side)
  // Handle and gold ferrule, visible in the V between thumb and index.
  line(c,[-1.72,0],[2.75,0],ink,1.35)
  line(c,[-1.7,0],[2.5,0],'#745177',.87)
  line(c,[2.55,-.44],[2.55,.44],'#ffbd61',.38)
  const edge=.48-1.1*u
  for(const [x,w,h] of [[-1.43,.45,.78],[-.59,.53,.94],[.32,.55,1.02],[1.43,.49,.89]]){
   const index=x>1
   at(c,[x,edge*(index ? .88 : 1)],index?6+22*u:-13+5*u,()=>{
    disk(c,'#9884af',0,0,w,h+.14*side,'#48335c',.25)
    disk(c,mid,0,-.08,w-.07,h*.84)
    disk(c,white,.02,-.26,w-.13,h*.5)
   })
  }
  // The thumb lies obliquely around the bevel, never along the shaft.
  const base=[-.57,y+.33],pad=[.75,y-.53]
  c.globalAlpha=u
  line(c,base,pad,'#72608e',1.15)
  line(c,base,pad,mid,.89)
  line(c,[base[0],base[1]-.13],[pad[0]-.14,pad[1]-.1],white,.56)
 })
}
function rightGrip(c,s){
 const forearm=angle(s.elbow,s.grip)
 const wrist=step(s.grip,forearm,-1.85)
 const ink='#30203e',shade='#8873a8',mid='#dcd3f5',light='#fffbff'
 // The butt cap passes behind the cuff when the shaft lines up with it.
 at(c,s.grip,s.shaft,()=>{
  line(c,[-2.55,0],[-.65,0],ink,1.4)
  line(c,[-2.31,0],[-.65,0],'#68476d',.95)
  line(c,[-2.47,-.56],[-2.47,.56],'#d29154',.4)
 })
 if(s.roll>0)return liftGrip(c,s,wrist)
 // Bridge the cuff to the back of the hand independently of shaft pitch.
 const palm=step(s.grip,s.shaft-90,.58)
 line(c,wrist,palm,ink,2.86)
 line(c,wrist,palm,mid,2.36)
 at(c,s.grip,s.shaft,()=>{
  // The thumb wraps around the far bevel, behind the leather grip.
  line(c,[.38,-1.17],[1.78,-.91],ink,1.28)
  line(c,[.38,-1.17],[1.78,-.91],mid,.83)
  line(c,[-.65,0],[2.67,0],ink,1.43)
  line(c,[-.65,0],[2.5,0],'#745177',.95)
  line(c,[2.48,-.45],[2.48,.45],'#ffbd61',.4)
  // A continuous white metacarpal plane, with a raised index knuckle.
  disk(c,shade,-.2,-.34,1.95,1.42,ink,.26)
  disk(c,mid,-.19,-.51,1.8,1.16)
  disk(c,light,-.23,-.8,1.32,.68)
  // Overlap the curled fingers, little finger first. Only the folds on
  // the near edge are visible. Fingertips tuck around the opposite side.
  for(const [x,y,w,h] of [[-1.46,.35,.47,.84],[-.6,.48,.54,1.04],[.32,.48,.57,1.16],[1.46,.28,.54,1.09]]){
   at(c,[x,y],x>1?6:-13,()=>{
    disk(c,shade,0,0,w,h,'#49385c',.28)
    disk(c,mid,0,-.18,w-.085,h*.83)
    disk(c,light,.03,-.39,w-.13,h*.55)
   })
  }
  disk(c,light,-.32,-.75,1.15,.52)
 })
}
function racket(c,s){
 const len=distance(s.grip,s.tip)
 at(c,s.grip,s.shaft,()=>{
  line(c,[-2.4,0],[len-3.1,0],'#24172f',.89)
  line(c,[-2.4,-.06],[len-3.1,-.06],'#ffd373',.48)
  at(c,[len,0],0,()=>{
   disk(c,'#193652',0,0,4.95,3.66,'#26122d',.38)
   disk(c,'#224a6a',0,0,4.68,3.42,'#ffd87a',.55)
   c.save();c.clip()
   for(let i=-8;i<=8;i++){
    line(c,[i*.98-4,-4],[i*.98+4,4],'#94f3f8',.26)
    line(c,[i*.98+4,-4],[i*.98-4,4],'#d0fcff',.26)
   }
   c.restore()
  },.65+.35*s.depth,.87*(s.face??1))
 })
 rightGrip(c,s)
}
function torso(c,k,s){
 const {hip,lean,turn,neck,wind,tail}=s
 const side=1-Math.abs(turn),back=Math.max(0,turn)
 const pivot=step(hip,lean-90,3.3)
 at(c,hip,lean,()=>{
  disk(c,'#271541',0,-2.8,4.63,5.55)
  disk(c,'#261740',0,-8,4.23,6.4)
  line(c,[-3.7,-6],[-2,-.6],'#422962',1.3)
 })
 k.tail(c,step(pivot,lean,-2.45),tail+lean*.42,1.23,1)
 if(turn<.35){
  // Keep the jabot and buttons on the front plane as it turns away.
  const width=.52-.44*turn
  k.chest(c,step(hip,lean,(turn+1)*2.65),lean,width,1)
 }
 k.belt(c,step(pivot,lean,Math.min(2.2,(turn+1)*1.5)),lean,.9-.23*side,1)
 k.collar(c,neck,lean,1,1)
 if(Math.abs(turn)<.44)k.bib(c,neck,lean,.92,1)
 if(back>.08)k.rear(c,step(s.spine,lean,-2+back),lean,Math.min(1,.26+back*.75),1)
 const mount=step(s.spine,lean,Math.min(-1.5,turn*4))
 k.mantle(c,mount,wind+lean*.36,1.04,1.04)
}
function relaxedFist(c,joint,hand){
 at(c,hand,angle(joint,hand),()=>{
  disk(c,'#81719b',1.4,.12,2.12,1.58,'#251a39',.34)
  disk(c,'#d1c6ea',1.46,-.23,1.93,1.1)
  for(const x of [1.38,2.15,2.92]){
   disk(c,'#ac9dca',x,.67,.52,.79,'#57486c',.21)
  }
  line(c,[.72,-.53],[2.54,.17],'#73638d',1.15)
  line(c,[.79,-.7],[2.5,.04],'#f1eaff',.84)
 })
}
function draw(c,k,s){
 const {free,joint,hand,arm,elbow,grip,hidden}=s
 upper(c,k,free,joint);sleeve(c,k,joint,hand)
 if(s.aiming)openHand(c,joint,hand)
 else if(s.running)relaxedFist(c,joint,hand)
 else k.glove(c,hand,angle(joint,hand)-90)
 leg(c,k,s.left,true)
 leg(c,k,s.right,false)
 const wrist=step(grip,angle(grip,elbow),1.65)
 if(hidden){
  // The grip passes behind the belt while the elbow stays on our side.
  const end=step(elbow,angle(elbow,wrist),Math.min(3.9,distance(elbow,wrist)))
  line(c,elbow,end,'#241944',3.15)
  line(c,elbow,end,'#432769',2.35)
 }
 torso(c,k,s)
 k.head(c,s.neck,s.gaze)
 upper(c,k,arm,elbow)
 if(hidden){
  // Only the outer fold of the elbow is visible beyond the far hip.
  const end=step(elbow,angle(elbow,wrist),s.fold)
  line(c,elbow,end,'#35205a',3.1)
  line(c,step(elbow,36,1.3),step(end,77,1.28),'#5e438a',.5)
 }else{
  sleeve(c,k,elbow,wrist)
  racket(c,s)
 }
 k.cap(c,arm,s.lean-7)
}
async function createRig(skeleton){
 const src=await loadImage(sheet)
 if(src.width!==1774||src.height!==887)throw Error('Check the turnaround before changing the attachment points')
 const skin=makeSkin(src)
 return f=>{
  const s=skeleton(f)
  const c=createCanvas(336,336).getContext('2d')
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high'
  c.translate(168,282);c.scale(unit,unit)
  draw(c,skin,s)
  return {canvas:c.canvas,s}
 }
}
module.exports={createRig,unit,sheet}
