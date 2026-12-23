// Articulated 2D preview. All pivots and cut paths are in the 1672 x 941
// combat turnaround. No pixels from the generated video enter the rig.
const {createCanvas}=require('@napi-rs/canvas')
const {solve}=require("./foot.cjs")
const {sample:jumpSample}=require('./motion.cjs')
const heavyGuards=require('./support/kit.cjs')(true)
const rad=Math.PI/180, deg=1/rad
// Cross sections in the joint's local frame. Keep both bone lengths
// and the palm strike registration independent of the armour.
// Slightly widen the pack-mounted arms, leaving the mounting rail fixed.
const breadthScale=1.05
const boom=1.36*breadthScale,hinge=1.32*breadthScale,shell=1.52*breadthScale
const handLength=1.44,handWidth=handLength*breadthScale,shoulder=1.24
const armRadii=(perspective=1)=>[49*boom,60*shell*perspective,61*handWidth*perspective]
const point=(x,y,a,d)=>[x+Math.cos(a*rad)*d,y+Math.sin(a*rad)*d]
function local(c,x,y,a,fn,sx=1,sy=1){
 c.save();c.translate(x,y);c.rotate(a*rad);c.scale(sx,sy);fn();c.restore()
}
function path(c,pts){
 c.beginPath();c.moveTo(pts[0],pts[1])
 for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
 c.closePath()
}
function fill(c,color,pts){path(c,pts);c.fillStyle=color;c.fill()}
function oval(c,color,x,y,rx,ry=rx){
 c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2)
 c.fillStyle=color;c.fill()
}
function box(c,color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
function joint(c,x,y,r){
 for(const [k,col] of [[1,'#190f1a'],[.92,'#533535'],[.78,'#906455'],[.68,'#392637'],[.41,'#17111a'],[.35,'#da9553'],[.25,'#503440']])oval(c,col,x,y,r*k)
}
function makeRig(source,sample=jumpSample,legKit=heavyGuards){
 if(source.width!==1672||source.height!==941)throw Error('Use v1 combat turnaround')
 function part(px,py,pts){
  const xx=pts.filter((_,i)=>i%2===0),yy=pts.filter((_,i)=>i%2)
  const l=Math.min(...xx),t=Math.min(...yy)
  const w=Math.max(...xx)-l,h=Math.max(...yy)-t
  const a=createCanvas(w,h),q=a.getContext('2d')
  q.translate(-l,-t);path(q,pts);q.clip();q.drawImage(source,0,0)
  return (c,x,y,a0=0,sx=1,sy=1)=>local(c,x,y,a0,()=>c.drawImage(a,l-px,t-py),sx,sy)
 }
 const head=part(846,223,[786,178,789,120,775,89,813,65,892,56,950,65,946,226,893,231,872,224,837,218,805,220,805,202])
 const pony=part(794,102,[790,153,790,196,762,215,712,258,651,255,621,147,647,17,833,0,872,51,838,68,812,84])
 const neck=part(846,223,[806,220,851,214,913,240,902,279,847,262,808,254])
 const chest=part(843,490,[782,268,807,223,833,218,895,241,901,279,944,309,925,394,937,439,897,470,786,501,774,445,802,415,791,368])
 const jacket=part(843,490,[804,407,905,394,905,473,818,493,784,506,774,485,785,457,778,447])
 const belt=part(844,490,[869,394,913,393,923,432,954,459,953,515,906,520,900,491,864,487])
 const hand=part(830,291,[805,286,822,265,844,267,860,281,857,316,896,304,916,319,912,347,884,367,862,366,838,399,804,406,781,390,786,348,804,314])
 const farGlove=part(408,374,[388,287,402,319,431,347,445,361,433,410,400,412,376,391,344,348,342,310,369,301])
 const backpack=part(782,326,[746,229,773,214,803,218,802,259,797,328,787,360,789,390,815,404,790,434,751,429,753,397,742,385,747,330,780,330,790,255,740,248])
 const rear=part(1355,342,[1296,256,1322,244,1378,244,1391,264,1444,269,1445,308,1431,313,1434,358,1440,391,1431,426,1416,430,1413,454,1380,469,1358,450,1327,468,1293,452,1292,430,1278,407,1271,387,1276,352,1278,306,1267,297,1270,274])
 const socketBar=part(1354,293,[1279,277,1433,277,1433,307,1279,307])
 const jet=part(1324,444,[1297,408,1329,398,1349,412,1351,448,1334,465,1310,465,1298,454])
 // Keep the cylinders off the back plate so the two bells can swivel.
 const plate=part(1355,293,[1274,277,1299,266,1324,245,1384,245,1397,266,1434,275,1434,361,1439,395,1426,423,1406,427,1396,403,1310,403,1304,426,1288,419,1273,398,1274,368])
 const flank=part(754,292,[754,265,798,265,798,326,783,365,785,388,805,406,789,426,764,424,753,396,753,375])
 const thigh=part(844,492,[789,489,843,483,902,486,916,510,904,621,863,633,848,645,822,647,786,638,793,572])
 const seat=part(1354,514,[1266,486,1314,495,1345,501,1355,476,1365,501,1443,493,1451,516,1435,544,1364,552,1355,537,1342,559,1263,532])
 const haunch=part(1316,501,[1259,450,1316,462,1350,471,1353,519,1291,519,1256,508])
 const farThigh=part(379,492,[322,520,410,520,423,586,412,632,398,640,355,636,325,629,322,596])
 const folds=part(832,733,[791,709,849,708,860,715,863,740,852,756,834,764,808,755,785,733])
 const shin=part(840,666,[798,663,844,662,850,694,870,703,875,742,848,804,848,835,781,835,781,795,755,761,775,696])
 // Keep the fabric, strap and metal insert on the same pivot. The centre
 // of the visible plate is already anterior to the leg axis in the artwork.
 const knee=part(851,666,[791,641,814,647,847,647,866,633,885,631,898,644,899,671,893,685,879,703,866,703,848,688,813,683,790,683,790,655])
 const shoe=part(819,822,[783,795,850,795,855,849,889,871,935,885,937,937,762,937,761,839])
 const socket=part(775,292,[689,283,711,251,745,243,805,254,804,311,790,327,760,326,727,318,699,323])
 const upper=part(775,292,[726,294,778,321,739,387,712,397,680,389,678,371,689,349,712,322])
 const elbow=part(700,408,[667,390,682,382,711,381,733,394,735,413,716,435,681,442,660,420])
 const lower=part(700,408,[663,431,702,407,737,408,757,439,760,485,688,507,670,484])
 const cuff=part(728,515,[678,518,706,495,742,486,762,490,771,511,744,523,692,549,680,545])
 const fasten=part(776,292,[750,295,758,274,773,267,794,272,801,293,789,312,772,316,754,306])
 const nozzle=part(1324,447,[1301,441,1311,435,1332,434,1347,442,1346,453,1324,461,1305,456])
 function leg(c,hx,hy,foot,near){
  const {knee:[kx,ky],base:[bx,by],pitch,lean,flex,thigh:length}=foot
  const angle=Math.atan2(ky-hy,kx-hx)
  const calf=90+lean
  c.save()
  if(!near)c.filter='brightness(76%)'
  oval(c,'#322135',hx,hy+17,57,48)
  const cap=(angle*deg+calf)/2-90
  const bend=Math.sin((calf-angle*deg)*rad/2)
  // Carry the trouser fabric through the overlap so the joint has no bare ball.
  local(c,kx,ky,cap,()=>{
   oval(c,'#291c2b',-7,0,37,37)
   oval(c,'#4a3342',-8,0,35,35)
  })
  folds(c,...point(kx,ky,calf,26),calf-90,1.02,1.02)
  const shinAxis=Math.atan2(822-666,819-840)
  shin(c,kx,ky,calf-shinAxis*deg,1,170/Math.hypot(822-666,819-840))
  // Flex the boot shaft above the instep. Sole, heel and toe stay rigid.
  local(c,bx,by,pitch,()=>{
   c.save()
   c.beginPath();c.rect(-75,41,200,90);c.clip()
   shoe(c,0,0)
   c.restore()
   c.beginPath();c.rect(-75,-44,200,86);c.clip()
   const slope=Math.tan(flex*rad)
   c.transform(1,0,-slope,1,42*slope,0)
   shoe(c,0,0)
  })
  ;(near?thigh:farThigh)(c,hx,hy,angle*deg-90,near?1:.98,length/168)
  const [xc,yc]=point(kx,ky,cap,-6-7*bend)
  knee(c,xc,yc,cap,.84,.82)
  if(legKit)legKit(c,[hx,hy],foot,near)
  c.restore()
  return [kx,ky]
 }
 function telescopic(c,x,y,a,len,isUpper){
  local(c,x,y,a,()=>{
   const w=isUpper?34:31
   box(c,'#140f18',0,-w-3,len,2*w+6)
   for(const [top,h,col] of [[-1,2,'#633939'],[-.9,.25,'#ffc886'],[-.63,.23,'#fff1c1'],[-.4,.6,'#a27262'],[.3,.31,'#402432']])
    box(c,col,1,top*w,len-2,h*w)
   for(let j=42;j<len-40;j+=24){
    box(c,'#291924',j,-w,6,2*w);box(c,'#dfa45e',j+6,-w,3,2*w)
   }
  })
 }
 const drawHand=require("./hands.cjs")({local,oval,fill,box,joint})
 function forearm(c,ex,ey,data,near,reach=1,gauntlet=1){
  const [,b,d,,s,open,roll,palmUp]=data,[wx,wy]=point(ex,ey,b,s)
  const breadth=shell*gauntlet
  local(c,ex,ey,b,()=>{
   telescopic(c,0,0,0,s,false)
   // Chamfered guards and a recessed vent on the outer plate.
   const w=s-14
   fill(c,'#211622',[0,-34,23,-47,w-14,-47,w,-35,w,37,w-12,48,24,48,0,32])
   fill(c,'#985022',[4,-32,24,-43,w-14,-43,w-4,-33,w-4,34,w-15,43,24,43,4,30])
   c.save()
   path(c,[2,-29,24,-41,w-16,-41,w-6,-30,w-6,32,w-16,40,28,40,2,27])
   c.clip()
   lower(c,0,0,-75,1.04,Math.max(.8,s/99))
   c.restore()
   box(c,'#ffce72',28,-43,w-46,4)
   if(s>99){
    const end=w-13
    fill(c,'#36212a',[end-12,-32,end,-32,end,31,end-26,31])
    fill(c,'#ffd272',[end-19,-32,end-15,-32,end-29,31,end-33,31])
    box(c,'#66f5fc',end-12,-19,6,12)
   }
  },1,breadth)
  // Scale around the palm centre. The fingers extend forward and the
  // heel overlaps the wrist instead of moving the contact towards the net.
  const centre=(open>.2?48:51)*reach
  local(c,wx,wy,d,()=>{
   c.translate(centre*(1-handLength),0)
   c.scale(reach*handLength,handWidth*gauntlet)
   drawHand(c,0,0,0,open,roll,near,palmUp)
  })
  local(c,wx,wy,b,()=>cuff(c,0,0,-75,1.23,1.05),1.16,breadth)
 }
 function arm(c,base,data,near,hidden,recession=0,farReach=0,shellAngle,gauntlet=1){
  const [x,y]=base,[a,b,d,r,s,open]=data
  const [ex,ey]=point(x,y,a,r),[wx,wy]=point(ex,ey,b,s)
  c.save()
  if(!near)c.filter='brightness(83%)'
  local(c,x,y,a,()=>{
   telescopic(c,0,0,0,r,true)
   c.beginPath();c.rect(0,-52,r,104);c.clip()
   upper(c,0,0,-123,r/136,1.55*(1+(gauntlet-1)*.5))
  },1,boom)
  joint(c,ex,ey,46*hinge)
  elbow(c,ex,ey,a-125,1.18*hinge,1.18*hinge)
  if(hidden){
   // The distal link turns away behind her chest. Only the hinge faces us.
   joint(c,ex,ey,43*hinge); elbow(c,ex,ey,147,1.08*hinge,1.08*hinge)
  }else{
   if(!farReach)forearm(c,ex,ey,data,near,1,gauntlet)
   joint(c,ex,ey,31*hinge);fasten(c,ex,ey,a,.89*hinge,.89*hinge)
  }
  // On the far side the casing faces away. Only its inner hinge shows.
  if(!near&&shellAngle!==undefined&&recession>0)joint(c,x,y,38*shoulder)
  else{
   const angle=shellAngle??Math.max(-42,Math.min(42,(a>250?a-360:a)-122))*.36
   socket(c,x,y,angle,(1.17-.5*recession)*shoulder,(1.16-.18*recession)*shoulder)
  }
  fasten(c,x,y,0,(1.15-.4*recession)*shoulder,(1.15-.12*recession)*shoulder)
  c.restore()
  const reach=farReach||1
  return [[x,y],[ex,ey],...hidden?[]:[[wx,wy],point(wx,wy,d,(open>.2?48:51)*reach)]]
 }
 function flame(c,x,y,dir,power,phase,size){
  if(power<=0)return
  local(c,x,y,dir,()=>{
   c.scale(1,size)
   const l=power*(197+7*Math.cos(phase*3))
   for(const [k,w,col] of [[1.25,26,'#f4c64f32'],[1.06,22,'#ffe77f77'],[.94,17,'#ffc151'],[.73,14,'#fff499'],[.57,12,'#ffffec'],[.23,10,'#affffe']]){
    fill(c,col,[-5,-w*.64,l*.24,-w,l*k,0,l*.18,w,-4,w*.64])
   }
  })
 }
 function flightPack(c,mountX,mountY,span,pitch,power,tick){
  // Orthographic box in the shoulder frame. The broad face projects by
  // sin(yaw), the depth by cos(yaw); the sockets fix the scale of both.
  const depth=Math.sqrt(1-span*span),face=span>0?mountX-57*depth:-103
  const edge=face+73*span,baseY=mountY+92
  const engines=[]
  if(span>0){
   box(c,'#2d1e25',face-69*span,mountY-17,139*span+54*depth,122)
   box(c,'#65412d',edge,mountY-22,51*depth,12)
   c.save();c.filter='brightness(76%)'
   flank(c,edge,mountY,0,1.1*depth,.93)
   c.restore()
   plate(c,face,mountY,0,span,.93)
  }else{
   oval(c,'#462c27',-75,-171,36,77)
   backpack(c,-72,-147,0,1,.94)
  }
  // Both outlets are on the same rail. The near bell occludes the far one
  // in profile. Exhaust and bell share the exact same local direction.
  for(const side of span>.15?[-1,1]:[1]){
   const socketX=face+side*32*span
   const baseX=socketX-49*span
   const size=side<0?.78:.9
   // Sliding trunnion pulls the bells clear of the jacket and rear leg.
   const end=socketX+15
   box(c,'#261721',baseX,baseY-17,end-baseX,34)
   box(c,'#6e4941',baseX,baseY-11,end-baseX-4,13)
   box(c,'#c39361',baseX,baseY-12,end-baseX-6,4)
   joint(c,baseX,baseY,24*size)
   const tip=point(baseX,baseY,90+pitch,41*size)
   engines.push(tip)
   flame(c,...tip,90+pitch,power*(side<0?.79:.95),tick+side,size)
   c.save()
   if(side<0)c.filter='brightness(80%)'
   jet(c,...tip,pitch,size,size)
   nozzle(c,...tip,pitch,size,size)
   c.restore()
   if(power>0){
    c.save();c.globalAlpha=Math.min(1,2*power)
    local(c,...tip,pitch,()=>oval(c,'#daffff',0,3,13*size,5*size))
    c.restore()
   }
  }
  return engines
 }
 return function paint(c,i,pass=()=>{}){
  const {body,legs,right,left,hidden,rightDepth=0,jetPitch,mount,gauntlet}=sample(i)
  const [x,y,tilt,yaw,gaze,lag,power]=body
  const [rx,ry,ra,lx,ly,la,gap]=legs,back=Math.max(0,yaw),front=Math.max(0,-yaw)
  const T=(u,v)=>[x+u*Math.cos(tilt*rad)-v*Math.sin(tilt*rad),y+u*Math.sin(tilt*rad)+v*Math.cos(tilt*rad)]
  const hip=[x+gap,y],farHip=[x-gap,y]
  const projection=.57*back,halfSpan=108*projection
  // The lift uses a fixed pack-centred mount on both sides of profile.
  // Older clips anchor the rear crossbar to the striking socket.
  const mounted=mount?back>0:back>.2
  const nearX=mount?mount.x+mount.dx:-74+78*yaw
  const nearY=mount?mount.y-mount.dy:-181-7*back
  const barX=mount?.x??(nearX-halfSpan)
  const near=T(nearX,nearY)
  let far
  if(mount)far=T(barX-mount.dx,mount.y+mount.dy)
  else far=mounted?T(barX-halfSpan,nearY):T(-57-138*yaw,-174+8*back)
  const neckPivot=T(6,-241)
  const ponyPivot=point(...neckPivot,gaze-113,130)
  const rearX=mount?-75:mounted?barX-12*back:-75-11*back
  if(mounted)socketBar(c,...T(barX,nearY),tilt,.48+.29*back,.98)
  else if(back>.05&&jetPitch===undefined)socketBar(c,...T(-104,-177),tilt,1.01,.98)
  const leftArm=arm(c,far,left,false,false,mounted?back:0,0,mount?.farAngle)
  // During the cross-body finish the distal link passes behind the
  // far thigh while the elbow remains on the camera side.
  const farReach=rightDepth>0?Math.min(1,right[4]/96):0
  if(hidden||rightDepth>0){
   c.save();c.filter='brightness('+(hidden?80:100-20*rightDepth)+'%)'
   forearm(c,...point(...near,right[0],right[3]),right,true,farReach||1,gauntlet)
   c.restore()
  }
  pass("farArm")
  const feet=[solve(...hip,[rx,ry,ra]),solve(...farHip,[lx,ly,la])]
  const farKnee=leg(c,...farHip,feet[1],false)
  pass("farLeg")
  oval(c,"#271a29",x,y,92,57);oval(c,"#493143",x,y-4,81,43)
  seat(c,x,y-4,tilt*.25,1.03,.98)
  const nearKnee=leg(c,...hip,feet[0],true)
  pass("nearLeg")
  if(front>.02)farGlove(c,...T(52+71*front,-106),tilt+6,.62+front*.45,.93)
  local(c,x,y,tilt,()=>{
   chest(c,0,0,0,1.09+front*.12,.91)
   haunch(c,-33-back*16,-6,tilt*-.36,1.03,.97)
   jacket(c,0,0,0,1.08+front*.14,.93)
   belt(c,-back*51+front*16,0,0,1-back*.34,.95)
  })
  pass("torso")
  let engines
  local(c,x,y,tilt,()=>{
   if(jetPitch!==undefined){
    engines=flightPack(c,barX,nearY,projection,jetPitch-tilt,power,i).map(p=>T(...p))
    return
   }
   if(mount||back<.35){oval(c,"#462c27",-75,-171,36,77);backpack(c,-72,-147,0,1,.94)}
   const jetX=rearX-9
   if(mount){
    // Keep the side shell and expose the back plate as the rail turns.
    jet(c,jetX,-55,-6);nozzle(c,jetX,-54)
    if(back>0)rear(c,rearX,-145,0,.89*back,.93)
    return
   }
   if(back<=.08)jet(c,jetX,-55,-6)
   if(back>.08){
    const w=.48+(mounted?.41:.52)*back
    rear(c,rearX,-145,0,w,.93)
   }else nozzle(c,jetX,-54)
  })
  pass("pack")
  oval(c,"#812d1d",...ponyPivot,48,43)
  pony(c,...ponyPivot,lag,1.13,1.10)
  pass("hair")
  local(c,...neckPivot,gaze,()=>oval(c,"#5e2115",-28,-83,36,51))
  head(c,...neckPivot,gaze,1.04,1.04)
  neck(c,...neckPivot,tilt)
  pass("face")
  hand(c,...T(-12+back*54-front*36,-177),tilt,1-.38*back,.96)
  if(hidden){
   const [a,,,r]=right,end=point(...near,a,r)
   // End-on overlap at the waist under the upper link.
   oval(c,"#312026",end[0]-21,end[1]-8,42,30)
  }
  pass("glove")
  if(front>0){
   const bar=mount?T(nearX+16.68,nearY):T(-67-34*front,-181)
   socketBar(c,...bar,tilt,mount ? .5826 : .51+.33*front,1.2)
  }
  const rightArm=arm(c,near,right,true,hidden,0,farReach,mount?.nearAngle,gauntlet)
  pass("nearArm")
  const light=engines?engines[0].map((v,k)=>(v+engines.at(-1)[k])/2):T(rearX,-54)
  return {power,jet:light,engines,jetPitch,neck:T(2,-194),ponytail:point(...ponyPivot,lag+162,88),hip,farHip,nearKnee,farKnee,rightArm,leftArm,neckPivot,feet,ankles:feet.map(f=>f.ankle),rightDepth,
   armRadii:{left:armRadii(),right:armRadii(gauntlet)}}
 }
}
module.exports={makeRig}
