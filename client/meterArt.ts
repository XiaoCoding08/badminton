import {SMASH_NOTE,CLEAR_NOTE,DUET} from '../characters/naiwa/skill.ts'
import {heroes} from '../characters/registry.ts'
import type {Meter} from './meters.ts'

// V4 artwork in a shared 313 × 62 viewBox. All gameplay text is assigned
// separately via textContent. SVG references are unique to each screen slot.
export function meterArt(view:Meter,slot:number){
 const {hero,side,mode}=view
 const uid='meter'+slot+'-',gold='#ffcf66',aqua='#6ffbff',white='#f7faff'
 const repeat=(n:number,f:(i:number)=>string)=>Array.from({length:n},(_,i)=>f(i)).join('')
 const txt=(x:number,y:number,t:string,c=white,sz=15,align='start',cl='')=>'<text class="'+cl+'" text-anchor="'+align+'" x="'+x+'" y="'+y+'" font-size="'+sz+'" fill="'+c+'">'+t+'</text>'
 const path=(d:string,f='none',s='none',w=1)=>'<path d="'+d+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'" stroke-linejoin="round"/>'
 const box=(x:number,y:number,w:number,h:number,f:string,r=0,s='none',sw=1)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+sw+'"/>'
 const circ=(x:number,y:number,r:number,f:string,s='none',sw=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+sw+'"/>'
 const group=(t:string,s:string)=>'<g transform="'+t+'">'+s+'</g>'
 const grad=(name:string,...colors:string[])=>'<linearGradient id="'+uid+name+'" x1="0" y1="0" x2="0" y2="1">'+colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>'
 const fill=(name:string)=>'url(#'+uid+name+')'
 const track=(x:number,length:number,bar:string,tip:string)=>{
   defs+='<clipPath id="'+uid+'progress"><rect class="meterFill" x="'+x+'" y="28" height="20" width="0" data-length="'+length+'"/></clipPath>'
   return '<g clip-path="'+fill('progress')+'">'+bar+'</g><g class="meterTip">'+tip+'</g>'
 }
 const flare=(x:number,y:number,col:string,size:number)=>group('translate('+x+' '+y+') scale('+size+')',path('M0 -8L1 -1 7 0 1 1 0 8 -1 1 -7 0 -1 -1Z',col))
 const spade=(x:number,y:number,size:number,col:string)=>group('translate('+x+' '+y+') scale('+size+')',path('M0 -9C-2 -6 -9 -3 -8 2Q-7 8 -1 4L-3 9H3L1 4Q7 8 8 2C9 -3 2 -6 0 -9Z',col))
 const bolt=(x:number,y:number,z:number,col:string)=>group('translate('+x+' '+y+') scale('+z+')',path('M-1 -9H6L1 -1H6L-5 10 -2 2H-7Z',col))

 const anim=(cl:string,s:string)=>'<g class="'+cl+'">'+s+'</g>'
 const shine=(x:number,y:number,size:number,c=white)=>group('translate('+x+' '+y+')',anim('glint',flare(0,0,c,size)+group('rotate(45)',flare(0,0,c,size*.4))))
 const radial=(name:string,c:string)=>'<radialGradient id="'+uid+name+'"><stop stop-color="'+c+'"/><stop offset="1" stop-color="'+c+'" stop-opacity="0"/></radialGradient>'
 const glow=(x:number,y:number,w:number,h:number,c:string)=>group('translate('+x+' '+y+') scale('+w+' '+h+')',circ(0,0,1,fill(c)))

 const mirror=(s:string)=>s+group('scale(-1 1)',s)
 const g=fill('gold'),metal=fill('steel'),ice=fill('ice'),amber=fill('amber'),iris=fill('iris'),deep='#050918'
 let defs=grad('gold','#fff7b0','#db9333','#926026','#ffe58b','#fff4c0','#b46b22')+
    grad('steel','#d4e5f2','#62778e','#303b52','#151a26','#8398ae')+
    grad('ice','#f0ffff','#47faff','#0082ff','#3d3adf')+
    grad('amber','#fff3a5','#ffb021','#ff5d06','#c52c09')+
    grad('iris','#fff1ff','#c086ff','#7540e9','#38118e')+
    grad('night','#343465','#131633','#080923','#292149')+
    grad('navy','#23375b','#0c162a','#050e20','#193259')+
    grad('chrome','#424456','#141e2b','#09111e','#313544')+
    grad('brass','#79402d','#ffc05d','#ffe9a5','#c3661b','#652e14')+
    radial('cold','#00ccff')+
    radial('hot','#ff7000')+
    radial('magic','#ad4fff')
 let body=''
 const team=(x:number)=>group('translate('+x+' 0)',path('M3 9H32L27 25H-2Z',side?'#bd2643':'#145bc5',side?'#ff878b':'#69c7ff',.8)+txt(15,21.7,side?'2P':'1P',white,12.5,'middle'))
 const title=(x:number,end:number,tint:string)=>team(x)+txt(x+36,22.5,heroes[hero].name,white,14.2)+txt(end,22.5,'',tint,14,'end','meterLabel')
 const ready=mode==='ready'
 if(hero==='naiwa'){
  const encore=mode==='encore',duet=view.duetNotes===DUET
  defs+=grad('midnight','#424078','#241c48','#0b1028','#152654','#080921')+
    grad('lapis','#76dfff','#376fce','#23379a','#0c1246')+
    grad('ivory','#fffdec','#fff5c8','#dca861')+
    grad('sunbeam','#fff8a3','#ffbf2e','#ff8d07','#b8560a')+
    grad('sunNote','#fffed9','#ffed67','#ffb00d')+
    grad('seaNote','#e1fffd','#57ffe7','#119cc4')+radial('sun','#ffbf22')
  const frame='M20 3H101L111 6H221L239 1H276L299 16L292 43Q284 57 252 55H104L81 59L21 55Z'
  body=path(frame,fill('midnight'),deep,4)+path(frame,'none',g,1.8)+
    path('M42 6H101L111 9H63ZM214 7L241 1H280L275 6H241ZM32 51H253Q278 51 294 35Q287 57 254 55H88L72 59Z',g,deep,.8)+
    path('M54 27H270L280 35L266 49H46Z',deep,'#cc934f',1.4)+
    box(50,30,213,16,'#1c2351')+path('M58 43Q119 35 163 41T268 35','none','#4269ad',1.6)
  // A continuous beam of light, independent of the duet and the piano trim.
  body+=track(54,211,box(52,30,215,16,fill('sunbeam'))+
    path('M52 37Q84 32 143 36T267 33V38Q211 43 145 39T52 41Z','#fff292')+
    path('M52 39Q87 33 155 37T267 35','none','#fffde1',1.7)+
    path('M53 31H267','none','#fffcdc',1)+
    anim('glide',path('M10 47L25 29H48L32 47Z','#ffffdd87')),
    glow(0,38,16,13,'sun')+path('M0 30V46','none','#fffaab',2)+shine(0,38,1.18))
  body+=title(62,262,encore||ready?gold:white)+
    repeat(5,i=>path('M132 '+(9+3*i)+'q12 7 25 2t20 -1','none','#beb8ff64',.85))+
    flare(147,16,gold,.63)+shine(172,13,.54)+flare(158,21,white,.36)
  // A short sweep of ivory keys turns upwards around the end of the frame.
  body+=path('M245 53Q283 49 276 8L305 -4Q314 50 270 57Z',fill('midnight'),deep,3)+
    path('M242 54Q281 48 276 8L305 -4Q314 50 270 57Z','none',g,2)+
    group('translate(250 16)',
      repeat(7,i=>group('rotate('+(i*10-17)+')',path('M29 -2.6L53 -4.7V4.7L29 2.6Z',fill('ivory'),deep,.7)))+
      [0,1,3,4,5].map(i=>group('rotate('+(i*10-12)+')',box(28,-1.85,15,3.7,deep,.65)+
        box(29,-1.5,13,.7,'#484066'))).join(''))+
    path('M256 48Q282 34 276 7L307 -5L303 1L280 10Q282 38 256 48Z',g,deep,.9)+
    path('M252 53Q297 53 305 13Q306 50 272 57L277 53Z',g,deep,1)+
    group('translate(271 35)',path('M0 -13L4 -4L11 0L4 4L0 13L-4 4L-11 0L-4 -4Z',g,deep,1.5)+
      flare(0,0,ready||encore?'#ffffd6':'#7064b9',1))
  // Starry enamel and two offset noteheads sharing one beam. Either note
  // can light up first. Keep the contour and stems legible when unlit.
  body+=path('M63 47Q54 60 29 59Q6 58 1 39Q-4 18 12 7Q27 -6 48 4L66 -3Q55 7 61 18Q51 37 63 47Z',fill('midnight'),deep,3)+
    path('M54 6Q25 -6 10 12Q-1 26 8 44Q19 61 49 50Q35 61 17 53Q-3 43 1 23Q8 -9 54 6Z',g)+
    path('M8 25Q18 7 45 12Q32 1 21 9Q45 2 31 17Q22 25 8 25ZM4 43Q18 58 52 39Q68 34 78 49Q62 41 57 54Q46 68 16 60L25 56Q11 57 4 43Z',fill('lapis'),deep,1.4)+
    path('M8 47Q20 57 46 45Q64 36 75 47Q65 43 58 50T37 59Q57 50 47 50Q23 59 8 47Z','#62ceeb')+
    path('M8 49Q24 67 49 55C69 45 77 61 98 51Q86 63 62 58Q38 68 8 49Z',g,deep,1)+
    flare(10,23,gold,.72)+flare(36,29,white,.38)+shine(17,7,.82)
  const voice=(bit:number,x:number,y:number)=>{
    const on=!!(view.duetNotes&bit),low=bit===CLEAR_NOTE
    const color=on?fill(low?'seaNote':'sunNote'):'#626683'
    return group('translate('+x+' '+y+')',
      (on?glow(0,0,19,18,low?'cold':'sun'):'')+
      path('M5 0V-24H9V-1Z',color,deep,1.25)+
      group('rotate(-21) scale(1.25 1)',circ(0,0,7.3,color,deep,1.8)+
        path('M-5 0Q-3 -6 4 -4','none',on?white:'#9399bb',1.3))+
      (on?shine(-4,-5,.8):''))
  }
  body+=voice(SMASH_NOTE,21,39)+voice(CLEAR_NOTE,45,30)+
    path('M26 22V13L54 3V12Z',duet?fill('ivory'):g,deep,1.7)+
    path('M28 14L52 5','none','#fff7c4',1.3)
  if(duet||encore)body+=anim('power',glow(43,10,21,9,'sun')+shine(53,4,1.05)+shine(265,48,.8))
  if(ready||encore)body+=shine(271,35,1.36)+shine(294,4,.72)
 }
 if(hero==='storm'){
  const active=mode==='field'||mode==='spent',prime=mode==='field'
  const hot=ready,lit=hot?'hot':'cold',light=hot?'#ffdb68':'#4cf4ff',tone=hot?amber:ice
  body+=glow(34,29,49,43,lit)
  body+=path('M19 5H141L154 1H263L280 6Q296 11 311 -1L300 19L306 17L288 45L263 55H142L129 57H35Z',fill('navy'),deep,4)
  body+=path('M31 4H135L148 0H261L280 5Q298 10 312 -2L296 21L301 20L286 45L260 54H159L146 57H42',fill('navy'),g,1.7)
  body+=path('M39 5H136L151 2H261L276 6H158L139 8H39ZM46 49H259L286 44L262 53H148L126 57H40Z',g)
  body+=path('M83 52H231L199 55H90ZM51 26H283L278 47H48Z','#081426')
  body+=path('M48 29H283L269 46H45Z','#172843','#4b719c')
  const zap='M36 38L78 34L72 39L112 34L103 41L149 35L146 39L182 33L177 38L203 36L199 41L241 34L236 38L281 35'
  body+=track(57,active?199:219,path('M41 30H282L269 45H40Z',tone)+box(48,31,232,12,hot?'#ff5206aa':'#0558dfba')+
   path(zap,'none',light,4)+path(zap,'none',white,1.25)+anim('arc',path(zap,'none',white,2.8))+
   path('M76 39L90 41L106 39M135 36L158 32L163 29M181 38L176 42L169 45M231 36L213 32L209 32','none',white,.85),
   anim('power',glow(-1,37,17,14,lit))+path('M0 29l-3 16','none',white,1.6)+shine(-1,37,1.3))
  body+=path('M280 8Q298 13 311 0Q299 21 283 22L294 15L278 14L287 12ZM280 28Q297 26 311 12L300 29L305 29L282 47L285 39L274 44L293 28L275 34Z',g,'#61321a',.7)
  body+=path('M285 33L302 24L292 32L294 32L281 41Z',light)
  body+=title(62,active?256:273,active?aqua:ready?gold:white)
  if(active)body+=group('translate(270 37)',(prime?anim('power',glow(0,0,26,26,'hot')):'')+path('M0 -14L15 0L0 15L-15 0Z',prime?'#733810':'#111f31',prime?g:'#557597',2)+bolt(0,0,1.08,prime?'#fff69b':'#57718c'))+(prime?shine(281,32,1):'')
  // One decorative cluster. All drum heads share a colour, never a count.
  defs+=grad('hair','#fffaff','#d1d0ff','#7a6cb5','#443878')+
    grad('sash','#0cdeff','#1167ea','#0b2a85')
  const drum=(x:number,y:number,scale:number,angle:number)=>group('translate('+x+' '+y+') rotate('+angle+') scale('+scale+')',
    circ(-11,1,22,fill('brass'),deep,2)+circ(-8,1,22,'#752f29','#f2ab48',1.2)+
    repeat(4,i=>group('rotate('+(i*26-39)+')',box(-30,-2,10,4,fill('brass'),1,deep)))+
    circ(0,0,23,g,deep,1.5)+circ(0,0,20,'#1e1327','#ffec9c',1.2)+
    repeat(14,i=>group('rotate('+i*360/14+')',circ(0,18.75,1.23,fill('brass'))+circ(-.2,18.4,.54,'#fff6bf')))+
    circ(0,0,16.7,fill('night'),'#974a24',1)+circ(0,0,15.5,'#080d25',light,.56)+
    anim('power',glow(0,0,16,16,lit))+
    path('M9 -14L-10 1L-2 2L-9 14L11 -2L3 -3Z',tone,light,1.3)+
    path('M7 -11L-7 0L1 0L-5 10L7 -1L0 -1Z',white))
  body+=path('M8 41Q0 14 22 6L50 10','none',g,4)+
   path('M6 28C-3 18 10 20 12 8C13 -3 28 -9 35 4C45 7 60 21 66 38C54 34 62 56 84 50Q77 60 64 59Q55 58 50 51Q57 63 73 62C50 74 38 54 27 57Q6 62 -4 44Q6 46 6 28Z',fill('hair'),deep,1.6)+
   path('M34 49Q60 61 63 58M43 43Q64 59 72 54M1 41Q7 52 17 51','none','#fff6ff',2)
  body+=drum(20,7,.61,-14)+drum(10,35,.46,-40)
  body+=path('M4 47Q17 63 46 53C66 46 70 55 97 49C79 56 76 68 69 64Q75 59 71 59C48 61 32 76 20 67Q30 67 31 63Q14 65 4 47Z',fill('sash'),g,1.25)
  body+=path('M41 63Q45 56 51 59T59 56T66 55M61 57L56 61L61 60','none','#fdeb91',1.3)
  body+=group('translate(34 32) skewY(-9) scale(.9 1)',anim(ready?'strike':'steady',drum(0,0,1.12,-5)))
  body+=shine(19,15,1)+shine(46,50,.75)
  if(ready||prime)body+=anim('surge',path('M1 33L5 17L1 21L7 1L6 6L22 -10L24 -5L42 -2L38 2L70 2L65 7L97 4M252 53L268 57L265 53L289 51L284 49L305 36L297 37L313 17','none',light,1.55))
 }

 if(hero==='engineer'){
  const prime=mode==='pursuit',t=prime?aqua:'#ffb741',core=prime?'cold':'hot'
  body+=glow(31,31,48,43,core)
  body+=path('M26 0H102L110 4H279L302 19V43L284 59H227L220 55H91L84 59H24Z',metal,deep,3.5)
  body+=path('M38 5H279L298 20V43L282 54H42Z',fill('chrome'),'#131929',2)
  body+=path('M45 1H100L107 5H61L55 10ZM222 4H280L294 14H285L277 8H229ZM271 54L297 34V24L304 21V44L286 59H242L236 54Z',amber,'#5c2a12')
  body+=path('M42 26H281L292 32M51 54H215','none','#778091',1.15)
  body+=path('M47 28H244L251 35V46L245 52H47Z',deep,'#060914',2)
  body+=box(46,31,198,17,'#3a2421',1,'#8a5543')+box(46,36,199,7,metal)+box(46,37,199,1,'#ffe5bc')
  body+=track(57,186,box(46,31,198,17,amber)+box(50,35,195,5,'#ffe05b')+box(50,37,195,2,'#fff7c0')+
    (ready?'':anim('glide',path('M10 47L24 31H48L34 47Z','#fffdd49c'))),
    group('translate(0 39)',anim('press',glow(0,0,20,20,'hot')+box(-5,-11,11,22,metal,1,deep,1.5)+box(-4,-9,2,18,'#fff8d8')+box(1,-8,2.5,16,'#ffa327'))))
  body+=title(62,260,prime?aqua:ready?'#ffda70':'#ffae48')
  body+=group('translate(272 39)',path('M-19 -10H11L20 0L10 11H-19L-14 0Z',prime?'#0b3945':deep,prime||ready?t:'#647180',1.5)+(prime?anim('power',glow(0,0,25,18,'cold')):'')+path('M-9 -6H2L10 0L2 6H-9L-2 0Z',prime?'#deffff':ready?'#ffcb53':'#435065'))
  defs+=grad('lens','#3e1809','#e96205','#ffb503','#ffed7d','#f58103')+
    grad('shell','#fffcec','#f7dfc2','#b5866c','#53392c')+
    grad('leather','#604034','#241b27','#664037')+
    grad('teal','#48ffd3','#147985','#064051','#112333')
  // Scarf and the cog clasp sit below the two connected amber lenses.
  body+=path('M11 30Q14 45 1 65L14 57L11 68Q36 64 51 43L60 37L53 22Z',fill('teal'),deep,2)
  body+=path('M47 30Q51 50 80 51L71 54L80 60Q55 64 33 47Z',fill('teal'),deep,1.5)
  body+=path('M10 52L30 37L34 56M51 49L64 56L73 56','none','#3ed4cd',1.25)
  const lens=path('M-33 -12Q-28 -21 -5 -17L1 -15V4Q-3 3 -6 12Q-12 19 -31 12L-35 3Z',fill('leather'),deep,2)+
    path('M-31 -10Q-28 -16 -6 -14L1 -12V-1L-4 1L-10 10Q-17 14 -29 9Q-33 2 -31 -10Z',fill('lens'),'#ec9d3b',1.2)+
    path('M-28 -10L-20 -13L-29 4ZM-25 7L-15 -13L-10 -13L-21 8ZM-16 6L-6 -10L-13 6Z','#fff4b2ba')+
    path('M-28 -7Q-25 -14 -8 -12M-31 11Q-14 17 -8 10','none','#fffadb',1.15)+
    box(-37,-7,5.5,14,metal,1.4,deep,1.3)+box(-36,-6,3,4,fill('shell'),1)+
    path('M-32 -9L-27 -16L-20 -18L-23 -13Z',metal,deep,.75)+circ(-28,-12,1,g)
  body+=group('translate(28 22) rotate(-14) scale(.92 1)',box(-38,-6,77,15,fill('leather'),2,deep,2)+mirror(lens)+
    path('M-5 -14L0 -16L5 -14L7 -7L3 -9L0 -6L-3 -9L-7 -7Z',metal,deep)+
    path('M-8 9Q-1 -4 8 9','none',deep,4)+path('M-7 7Q0 -5 7 7','none','#ba8773',1.4)+
    anim('power',glow(16,0,16,12,core))+shine(-22,-9,1.1)+shine(20,5,.7))
  body+=group('translate(28 48) rotate(-10)',circ(0,0,13,'#0c232f',deep,1.4)+anim('rotor',repeat(8,i=>group('rotate('+45*i+')',box(-2,-12,4,5,g,.3)))+circ(0,0,9,'#472a17',g,3))+circ(0,0,6.5,metal,'#35231c')+circ(0,0,4,t,deep,1.2)+glow(0,0,8,8,core))
  const finger=(x:number,y:number,r:number,z:number)=>group('translate('+x+' '+y+') rotate('+r+') scale('+z+')',
    box(-4.6,-3,9.2,20,fill('leather'),3,deep,1.8)+box(-4.1,-3,8.2,8,amber,1.7,'#3c1c13',1)+
    box(-3.8,6,7.6,6.5,fill('brass'),1.25,deep)+box(-3.2,13,6.4,4,metal,1.2,deep)+path('M-2 -1H2M-2 7H2','none','#fff3bf',1.1))
  body+=group('translate(288 7)',anim('grip',
    path('M-14 -1L-8 -12L5 -14L19 -7L23 3L16 17L5 19Z',amber,deep,2)+
    path('M-12 -6L-7 -12L5 -14L15 -10L9 -6Z',fill('shell'),deep,1)+
    circ(12,1,8,metal,deep,1.7)+circ(12,1,5,deep,t,1.3)+circ(12,1,2,t)+
    finger(-13,-3,10,.94)+finger(-4,-3,6,1.1)+finger(6,-1,1,1)+finger(15,4,-11,.84)))
  if(ready||prime)body+=shine(28,48,1.14)+anim('vent',path('M226 54L220 63M236 55L228 68M247 56L245 61M297 50L307 51M297 46L312 44','none',t,2))
  if(ready){
    // Keep the moving discharge between the goggles and the piston.
    defs+='<clipPath id="'+uid+'coil">'+box(57,27,184,25,white)+'</clipPath>'+radial('spark','#fffaa1')
    const arc=(d:string)=>path(d,'none','#e64306ac',4.5)+path(d,'none','#ffcf33',3)+path(d,'none','#fffef0',1.55)
    const spark=(x:number,y:number)=>glow(x,y,22,16,'hot')+glow(x,y,14,12,'spark')+flare(x,y,white,1.4)
    const pulse=glow(0,39,55,18,'hot')+
      path('M-83 42L-62 36L-62 40ZM-51 40L-55 47L-67 49L-56 46L-49 39ZM30 33L45 36L30 37ZM20 41L29 47L20 43Z','#fff7b0')+
      arc('M-63 38L-45 34L-49 41L-26 37L-15 29L-19 39L-7 36L0 39L17 32L12 38L31 35')+
      arc('M-35 39L-23 47L-13 44L-16 50L0 39L8 45L20 42')+spark(0,39)
    body+='<g clip-path="'+fill('coil')+'">'+anim('coilPulse',pulse)+'</g>'+
      anim('coilContact',spark(244,39)+glow(272,39,24,14,'spark')+
        arc('M254 39L266 34L263 40L284 38L296 30L293 34L300 19'))+
      anim('coilRelease',spark(300,8)+path('M286 0L277 -6M305 0L311 -7M309 10L318 7M307 16L314 20','none','#fff5ac',1.6))
  }
 }
 if(hero==='magician'){
  const {cards,concealed:hidden}=view
  const prime=cards==='B',rare=prime||cards==='J'
  const tint=rare?gold:'#e0bfff',edge=rare?g:iris
  body+=glow(33,31,51,45,prime&&rare?'hot':'magic')
  defs+=grad('velvet','#8669dc','#392078','#1e123c','#6946be')+
    grad('silk','#fff','#c8c1fe','#716799','#f9edff')+
    grad('plume','#fff','#efecff','#c1b8ff','#8373c6')
  const cape=path('M21 9Q65 -7 124 5Q166 13 231 4Q277 1 298 -5Q285 12 295 29Q297 44 311 57Q284 52 270 60Q232 71 182 56Q162 54 143 56Q113 66 63 63Q17 63 16 41Z',fill('velvet'),deep,3.5)+
   path('M18 7Q82 -5 125 5H235Q266 6 297 -5Q275 22 304 54Q269 49 252 58H43Q16 57 18 7Z',fill('silk'),edge,1.4)+
   path('M26 9Q73 1 130 7H244Q268 7 289 1Q274 21 296 50Q274 46 252 53H45Z',fill('night'),g,1.4)+
   path('M56 28Q111 23 168 26T274 25','none','#7552b0',1)
  body+=cape
  body+=anim('silk',path('M12 39C43 62 76 40 121 54Q159 67 197 54Q172 66 147 68Q92 64 78 62Q44 72 30 63Z',fill('velvet'),g,1.05)+
   path('M35 54Q64 66 96 56Q125 51 151 66Q102 58 74 66Q46 71 35 54Z',fill('silk'))+
   path('M49 54Q85 48 112 53M84 62Q116 56 139 64','none','#ffdf9e',1.1)+
   path('M194 52Q231 54 258 50Q283 46 312 66L293 62L299 69Q271 56 254 60Q218 65 194 52Z',fill('velvet'),g,1.15)+
   path('M238 54Q269 45 298 62Q277 55 265 57Z',fill('silk')))
  body+=title(61,275,tint)
  if(!hidden){
   body+=path('M52 37L64 29H267L279 37L267 45H64Z','#241546','#996dcf',1.3)
   body+=track(61,215,path('M55 37L65 31H266L277 37L266 43H65Z',iris)+path('M60 37H277','none','#f4daff',1.55),
    glow(0,37,16,18,'magic')+shine(0,37,1.1))
   const gem=(lit:boolean)=>(lit?glow(0,0,13,11,'hot'):'')+
     path('M0 -8L6.5 0L0 8L-6.5 0Z',lit?g:'#201435',lit?'#fff5c6':'#a18ab0',1.1)+
     (lit?path('M0 -5.5L3 0L0 5L-3 0Z','#fff4c5'):'')
   body+=group('translate(166 56)',
     path('M-44 -6L-26 -9H26L44 -6L31 0L25 7L0 11L-25 7L-31 0Z',fill('night'),g,1.1)+
     mirror(path('M38 -5L27 -6L29 -1Z',g))+
     repeat(3,k=>group('translate('+(k-1)*17.5+' 0)',gem(k<view.jokers))))
  }else body+=path('M62 37Q115 46 161 37T275 37M62 39Q122 31 161 39T275 39','none','#9c72cd',1)+flare(163,38,gold,1)
  const card=(kind:string,angle:number)=>{
   const black=kind==='B',plain=kind==='N',back=kind==='?',ink=plain?'#8247ca':black?gold:back?'#ede2ff':'#31172b',rim=back||plain?'#d0b5fc':'#ffe485'
   return group('rotate('+angle+')',anim('flip',
     box(-17,-25,34,50,deep,3,deep,3.5)+
     box(-17,-25,34,50,back?'#452777':plain?'#f4eaff':black?'#100f22':fill('brass'),3,rim,1.5)+
     box(-14,-22,28,44,'none',1.7,ink,1)+
     path('M0 -17L12 0L0 17L-12 0Z','none',ink,.65)+
     (back?flare(0,0,'#d7abfe',1):spade(0,1,1.08,ink))+flare(-10,-17,ink,.49)+flare(10,17,ink,.49)))
  }
  // Keep the feathered hat visible when a card is revealed.
  const hat=path('M-29 12C-34 18 -20 25 0 24Q35 23 30 13Q12 6 -29 12Z',fill('velvet'),deep,2)+
    path('M-19 13Q-19 -6 -24 -21Q-5 -27 23 -20Q19 -10 18 14Q-1 22 -19 13Z',fill('night'),deep,2)+
    path('M-22 -20Q-11 -24 18 -20Q-5 -18 -9 -15L-8 13L-16 12Z',fill('velvet'))+
    path('M-22 -20Q-5 -25 22 -20M17 -17L14 6M-14 -17L-12 5','none','#b998ee',1.3)+
    path('M-19 2Q-4 9 19 3L18 12Q2 18 -19 11Z',fill('silk'),g)+
    path('M-31 10Q-22 15 -7 15Q22 17 30 11Q29 21 -4 20Q-26 19 -31 10Z',fill('velvet'),g,1.2)+
    anim('quill',path('M-12 8C-15 -14 -32 -22 -36 -8Q-35 -23 -27 -21L-33 -23Q-21 -25 -16 -20L-19 -24Q-7 -19 -6 -11L-4 -16Q0 -6 -9 8Z',fill('plume'),'#594082',.85)+
      path('M-34 -14Q-14 -24 -10 7M-21 -14L-24 -18M-13 -9L-11 -14M-12 -4L-18 -8','none',white,1.15))+
    circ(-10,8,5.6,fill('brass'),deep)+circ(-10,8,3.6,iris,'#ffe8bc')+shine(-10,7,.76)
  body+=group('translate(31 26) rotate(-12) scale(.95)',hat)
  if(cards)body+=group('translate(46 40) scale(.76)',card(cards,15))
  body+=shine(53,51,.85)
  if(rare)body+=shine(54,11,1.2)+shine(12,42,.72)+anim('dust',flare(3,19,gold,.6)+flare(60,28,white,.58)+flare(7,48,white,.51))
 }

 return '<svg viewBox="-3 0 313 62" aria-hidden="true"><defs>'+defs+'</defs>'+body+'</svg>'
}
