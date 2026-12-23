// Rails terminate at the existing knee and flexing boot,
// while the heel and the outsole follow the rigid lower half of the shoe.
module.exports=function kit(heavy){
 const hipPin=([x,y])=>[x-27,y-4]
 function draw(c,hip,{knee:[kx,ky],base:[bx,by],ankle:[ax,ay],pitch},near){
  const ink='#1d1420',shadow='#412b32',steel='#795357',shine='#dab598'
  const gold='#ef8926',copper='#99441b',lit='#ffd479'
  function at(x,y,a,f){
   c.save();c.translate(x,y);c.rotate(a);f();c.restore()
  }
  function rect(col,...p){c.fillStyle=col;c.fillRect(...p)}
  function shape(col,...p){
   c.fillStyle=col;c.beginPath();c.moveTo(p[0],p[1])
   for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
   c.closePath();c.fill()
  }
  function bearing(x,y,r){
   for(const [k,col] of [[1,ink],[.89,copper],[.76,lit],[.67,shadow],[.52,ink],[.38,near?'#3fc9cc':steel],[.19,near?'#e4ffff':shine]]){
    c.fillStyle=col;c.beginPath();c.arc(x,y,k*r,0,2*Math.PI);c.fill()
   }
  }
  function strut(x,y,u,v,w){
   const d=Math.hypot(u-x,v-y)
   at(x,y,Math.atan2(v-y,u-x),()=>{
    rect(ink,0,-w/2,d,w)
    rect(steel,0,-w*.32,d,w*.65)
    rect(shine,0,-w*.22,d,4)
    rect(ink,12,-w*.65,d*.47,w*1.3)
    rect(shadow,14,-w*.5,d*.47-5,w)
    rect(copper,14,-w*.48,d*.47-6,w*.6)
    rect(gold,14,-w*.48,d*.47-9,5)
    rect(lit,7+d*.47,-w*.41,5,w*.82)
   })
  }
  const ang=pitch*Math.PI/180
  const px=bx-25*Math.cos(ang)-38*Math.sin(ang),py=by-25*Math.sin(ang)+38*Math.cos(ang)
  const axis=Math.atan2(ay-ky,ax-kx)-Math.PI/2
  const nx=kx-14*Math.cos(axis),ny=ky-14*Math.sin(axis)
  if(near||heavy){
   strut(...hipPin(hip),nx,ny,heavy?30:21)
   bearing(...hipPin(hip),heavy?30:22)
  }
  strut(nx,ny,px,py,heavy?36:25)
  at(kx,ky,axis,()=>{
   if(heavy){
    shape(ink,-52,30,25,24,48,44,32,135,16,168,-39,163,-55,116)
    shape(shadow,-42,36,21,30,40,47,24,131,10,157,-33,154,-45,114)
    shape(copper,-30,41,20,37,36,52,21,128,7,147,-18,145,-32,104)
    shape(gold,-22,42,18,39,32,53,17,123,6,136,-10,127,-24,92)
    shape(lit,17,39,32,53,19,113,16,85,22,55,7,40)
    for(let i=0;i<3;i++)shape(ink,-13+i*2,61+i*14,13,55+i*14,11,62+i*14,-12+i*2,68+i*14)
    rect(shine,-41,47,6,61)
   }
   shape(ink,-43,119,28,126,28,148,-39,146)
   shape(steel,-38,124,26,130,25,137,-35,133)
   shape(copper,-38,112,-3,114,9,133,-2,151,-36,145)
   shape(gold,-32,118,-7,120,1,134,-5,142,-30,138)
   rect(lit,-26,120,15,5)
  })
  bearing(nx,ny,heavy?36:26)
  at(bx,by,ang,()=>{
   // Extend only the heel. Preserve the original toe pivot (96,106).
   shape(ink,-68,21,-28,16,-9,43,-15,66,4,81,94,78,96,98,87,106,-64,106,-71,92)
   shape(steel,-64,30,-29,24,-18,42,-23,64,-7,78,-61,78)
   shape(copper,-61,35,-32,29,-21,42,-28,65,-12,79,-59,79)
   shape(gold,-61,43,-39,35,-31,57,-38,69,-60,65)
   rect(lit,-60,40,16,6)
   shape(steel,-65,82,88,82,91,93,-65,93)
   rect(shadow,-62,88,148,6)
   for(let i=-61;i<=72;i+=25)rect(ink,i,92,19,14)
   rect(near?'#5ee3db':'#34797d',-60,83,31,5)
   if(heavy){
    shape(ink,26,57,63,54,94,65,102,82,14,83)
    shape(copper,32,61,60,59,90,69,94,78,23,78)
    shape(gold,35,61,61,60,86,70,27,72)
    rect(lit,38,62,21,4)
   }
  })
  bearing(px,py,heavy?28:23)
 }
 return draw
}
