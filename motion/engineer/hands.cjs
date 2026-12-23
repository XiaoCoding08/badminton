// Wrist-local coordinates. Fingers extend along +X. The camera sees the
// inside of the aiming left hand and the dorsal plates of the right hand.
// On both those views the index finger is on the upper, radial edge.
// The left thumb occludes the palm. The right thumb turns behind the plate.
module.exports=function hands({local,oval,fill,box,joint}){
 const ink='#1d1119'
 function link(c,length,width,palmar){
  const h=width/2,l=length
  fill(c,ink,[-6,-h+3,-1,-h,l-4,-h,l+2,-h*.4,l+2,h*.6,l-3,h,-3,h,-6,h*.4])
  const metal=palmar?'#553837':'#9e521d'
  fill(c,metal,[-3,-h+4,l-6,-h+2,l-1,-h*.38,l-2,h*.41,l-6,h-2,-3,h-3])
  fill(c,palmar?'#85584b':'#e38a25',[-2,-h+4,l-6,-h+3,l-3,-2,l-8,1,0,1])
  box(c,palmar?'#bd8b71':'#ffca59',0,-h+3,l*.5,3)
  box(c,'#382026',l-6,-h+6,3,h*.92)
  oval(c,ink,-1,1,4);oval(c,'#9b7460',-1,0,2)
 }
 function finger(c,x,y,length,w,a,curl,palm){
  local(c,x,y,a,()=>{
   for(const [i,k] of [.42,.31,.27].entries()){
    const extent=length*k*(1-curl*[.20,.41,.24][i])
    link(c,extent,w-2*i,palm)
    c.translate(extent,0);c.rotate(curl*[1.06,1.11,0][i])
   }
  })
 }
 // Viewed from the back, the striking fingers curl away from the camera.
 // Project depth onto each phalanx instead of bending into the next digit.
 function dorsalLink(c,len,w,tip){
  const h=w/2
  fill(c,ink,[-4,-h+2,1,-h,len-3,-h,len+2,-h*.53,len+2,h*.52,len-3,h,-4,h-2])
  fill(c,'#49303a',[-2,-h+4,len-5,-h+2,len-1,-h*.3,len-1,h*.3,len-5,h-2,-2,h-4])
  fill(c,tip?'#735044':'#795548',[-1,-h+4,len-5,-h+3,len-3,-1,0,1])
  box(c,'#c58c65',2,-h+3,Math.max(2,len*.42),2.7)
  box(c,'#271b25',len-4,-h*.38,3,h*.9)
 }
 // Closed side view from the cocked arm. Curl the dark fingers over
 // the palm as a single silhouette; the thumb rests on the far side.
 function clenched(c){
  fill(c,ink,[-10,-30,16,-41,55,-43,76,-33,94,-12,93,18,81,34,49,40,10,35,-8,25])
  fill(c,'#3b2830',[0,-23,45,-36,77,-28,88,-10,86,18,68,31,31,34,1,25])
  fill(c,'#7a3c1e',[-4,-23,12,-36,50,-40,66,-32,42,-9,15,-4,-1,-7])
  fill(c,'#cf7023',[4,-22,15,-33,49,-36,53,-32,34,-16,11,-11])
  fill(c,'#ffba4b',[10,-25,20,-33,47,-36,38,-31,21,-26])
  fill(c,'#5d3b34',[3,4,31,0,49,13,42,25,10,22])
  for(let j=3;j>=0;j--){
   local(c,[62,53,45,36][j],[-34,-18,-2,12][j],36+j*4,()=>{
    const l=[36,39,34,25][j]
    dorsalLink(c,l,21,false)
    local(c,l-2,0,48,()=>dorsalLink(c,15,18,true))
   })
  }
 }
 function backOfHand(c,open,roll){
  const bend=1-open
  // The thumb exits the radial edge of the palm, still behind the plate.
  local(c,18,-27,-38-32*open,()=>{
   dorsalLink(c,26,26,false)
   local(c,23,0,21+bend*19,()=>{
    dorsalLink(c,21,23,false)
    local(c,18,0,15+27*bend,()=>dorsalLink(c,16,20,true))
   })
  })
  fill(c,ink,[-13,-28,17,-41,53,-47,74,-29,69,32,47,44,-11,31])
  fill(c,'#513236',[-7,-23,17,-36,50,-43,69,-26,65,26,46,39,-8,28])
  for(let j=3;j>=0;j--){
   const len=[65,72,65,52][j]
   const fan=[-10,-1,10,23][j]*open
   local(c,[52,59,56,47][j],[-32,-11,11,32][j],fan,()=>{
    const a=len*.42*Math.cos(.90*bend)
    const b=len*.32*Math.max(.25,Math.cos(1.66*bend))
    const d=len*.26*Math.max(0,Math.cos(2.28*bend))
    const curve=bend*(1-roll)*24
    if(d>3)local(c,a+b-1,b*curve*.01745,curve*2,()=>dorsalLink(c,d,17,true))
    if(b>5)local(c,a-1,0,curve,()=>dorsalLink(c,b,19,false))
    dorsalLink(c,a,21,false)
   })
  }
  fill(c,ink,[-9,-30,30,-42,51,-35,57,-25,53,22,39,37,-8,29])
  fill(c,'#87401f',[-5,-26,30,-37,52,-29,49,16,36,32,-5,24])
  fill(c,'#cb6d1b',[-4,-25,29,-36,47,-28,41,-2,22,17,-2,15])
  fill(c,'#ed932d',[0,-24,28,-34,39,-26,20,-16,4,3])
  fill(c,'#ffcb78',[5,-23,28,-33,33,-29,12,-20])
  joint(c,24,-2,10)
  for(let i=0;i<3;i++)box(c,'#582e24',39,-14+10*i,6,4)
 }
 // Palm up, seen almost edge-on. The thumb sits behind the heel of
 // the palm. The finger pads and the bronze knuckles turn up together.
 function scoop(c,open){
  local(c,20,-12,-37,()=>{
   dorsalLink(c,30,22,false)
   local(c,26,0,12,()=>dorsalLink(c,24,19,true))
  })
  fill(c,ink,[-10,-26,28,-24,60,-28,73,-12,68,22,43,36,3,30])
  fill(c,'#513339',[-7,-23,24,-20,62,-23,60,17,43,32,1,25])
  for(let j=0;j<4;j++){
   local(c,[53,60,56,50][j],-16+11*j,-15+4*j,()=>{
    const len=[29,31,29,24][j],bend=10+25*(1-open)
    link(c,len,19,true)
    local(c,len-1,0,-bend,()=>{
     link(c,len*.8,18,j<3)
     local(c,len*.8-1,0,-bend,()=>link(c,len*.65,16,true))
    })
   })
  }
  fill(c,ink,[-7,-5,31,-1,54,-2,58,17,44,33,6,29])
  fill(c,'#aa5317',[-4,0,48,4,50,18,39,28,5,24])
  fill(c,'#f39225',[2,2,45,5,38,19,7,18])
  box(c,'#ffe6a1',6,4,25,4)
  joint(c,24,16,9)
 }
 return function drawHand(c,x,y,pitch,open,roll,near,palmUp=false){
  const curled=1-open,depth=.7+.37*roll
  local(c,x,y,pitch,()=>{
   if(near&&palmUp)return scoop(c,open)
   if(near&&open<.10)return clenched(c)
   if(near)return backOfHand(c,open,roll)
   const thumb=()=>local(c,17,-21,(-22-39*open),()=>{
    link(c,28,27,true)
    c.translate(26,0);c.rotate(.34+.82*curled)
    link(c,24,22,true)
    c.translate(22,0);c.rotate(.26+.73*curled)
    link(c,17,19,true)
   })
   fill(c,ink,[-13,-28,17,-41,53,-47,74,-29,69,32,47,44,-11,31])
   fill(c,'#543334',[-7,-23,17,-36,50,-43,69,-26,65,26,46,39,-8,28])
   for(let j=3;j>=0;j--){
    const length=[66,73,67,54][j]
    const a=[-13,1,16,34][j]*open+curled*5
    finger(c,[53,61,58,49][j],[-33,-11,11,32][j],length,24,a,curled,true)
   }
   fill(c,'#301f2b',[-9,-27,29,-36,43,-24,50,3,37,34,-6,24])
   fill(c,'#64423b',[6,-16,35,-21,43,0,28,21,7,14])
   fill(c,'#926350',[-5,4,14,13,31,25,23,28,-4,20])
   for(let i=0;i<3;i++)box(c,'#301f29',14,-9+8*i,22,4)
   thumb()
  },1.06,depth*1.16)
 }
}
