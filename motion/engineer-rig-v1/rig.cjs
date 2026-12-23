// Articulated 2D preview. All pivots and cut paths are in the 1672 x 941
// combat turnaround. No pixels from the generated video enter the rig.
const {createCanvas}=require('@napi-rs/canvas')
const {body,legs,right,left}=require('./motion.cjs')
const rad=Math.PI/180, deg=1/rad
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
function makeRig(source){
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
 const thigh=part(844,492,[789,489,843,483,902,486,916,510,904,621,863,633,848,645,822,647,786,638,793,572])
 const haunch=part(1316,501,[1259,450,1316,462,1350,471,1353,519,1291,519,1256,508])
 const farThigh=part(379,492,[322,520,410,520,423,586,412,632,398,640,355,636,325,629,322,596])
 const shin=part(856,664,[798,663,844,662,850,694,870,703,875,742,848,804,848,835,781,835,781,795,755,761,775,696])
 const knee=part(872,667,[854,648,867,635,887,635,899,650,893,683,874,701,855,690,850,673])
 const shoe=part(819,822,[783,795,850,795,855,849,889,871,935,885,937,937,762,937,761,839])
 const socket=part(775,292,[689,283,711,251,745,243,805,254,804,311,790,327,760,326,727,318,699,323])
 const upper=part(775,292,[726,294,778,321,738,395,728,415,661,414,676,358,712,322])
 const elbow=part(700,408,[667,390,682,382,711,381,733,394,735,413,716,435,681,442,660,420])
 const lower=part(700,408,[663,431,702,407,737,408,757,439,760,485,688,507,670,484])
 const cuff=part(728,515,[678,518,706,495,742,486,762,490,771,511,744,523,692,549,680,545])
 const fist=part(731,519,[690,540,724,521,749,512,779,526,792,574,791,590,775,588,770,603,790,615,752,644,694,610])
 const fasten=part(776,292,[750,295,758,274,773,267,794,272,801,293,789,312,772,316,754,306])
 const nozzle=part(1324,447,[1301,441,1311,435,1332,434,1347,442,1346,453,1324,461,1305,456])
 function leg(c,hx,hy,ankle,near){
  const [x,y,shoeAngle]=ankle,dx=x-hx,dy=y-hy
  const span=Math.hypot(dx,dy),a=Math.atan2(dy,dx)
  const femur=Math.max(174,span*.511),tibia=Math.max(167,span*.489)
  const angle=a-Math.acos(Math.min(1,(span*span+femur*femur-tibia*tibia)/(2*span*femur)))
  const kx=hx+Math.cos(angle)*femur,ky=hy+Math.sin(angle)*femur
  const calf=Math.atan2(y-ky,x-kx)*deg
  c.save()
  if(!near)c.filter='brightness(76%)'
  oval(c,'#322135',hx,hy+17,57,48)
  oval(c,'#241929',kx,ky,49,44);oval(c,'#4b3541',kx,ky-3,44,41)
  shin(c,kx,ky,calf-103.2,1,tibia/162)
  shoe(c,x,y,shoeAngle)
  ;(near?thigh:farThigh)(c,hx,hy,angle*deg-90,near?1:.98,femur/168)
  const cap=(angle*deg+calf)/2-90
  local(c,kx,ky,cap,()=>{box(c,"#2f1d2c",-37,-13,73,28);box(c,"#583945",-37,-10,73,19);box(c,"#725160",-33,-9,57,3)})
  const [xc,yc]=point(kx,ky,cap,32)
  knee(c,xc,yc,cap)
  c.restore()
  return [kx,ky]
 }
 function telescopic(c,x,y,a,len,isUpper){
  local(c,x,y,a,()=>{
   const w=isUpper?23:21
   box(c,'#140f18',0,-w-3,len,2*w+6)
   for(const [top,h,col] of [[-1,2,'#633939'],[-.9,.25,'#ffc886'],[-.63,.23,'#fff1c1'],[-.4,.6,'#a27262'],[.3,.31,'#402432']])
    box(c,col,1,top*w,len-2,h*w)
   for(let j=42;j<len-40;j+=24){
    box(c,'#291924',j,-w,6,2*w);box(c,'#dfa45e',j+6,-w,3,2*w)
   }
  })
 }
 function openPalm(c,x,y,a,spread){
  // Normal segmented metal palm. Build each finger from a knuckle and
  // two linked phalanges. In wrist space +x points towards fingertips.
  local(c,x,y,a,()=>{
   const ink='#211321'
   function digit(x,y,l,w,angle,bend){
    local(c,x,y,angle,()=>{
     for(let j=0;j<2;j++){
      const size=l*(j?.46:.54)
      fill(c,ink,[-6,-w/2,size-4,-w/2,size+2,-w*.23,size+1,w*.36,size-4,w/2,-6,w/2])
      fill(c,'#624038',[-3,-w*.36,size-5,-w*.36,size-1,0,size-4,w*.32,-4,w*.32])
      box(c,'#a55e31',0,-w*.35,size-6,w*.36)
      box(c,'#ed9d41',1,-w*.35,size-7,w*.19)
      box(c,'#ffd385',2,-w*.36,5,w*.16)
      oval(c,'#3c2b32',0,0,w*.24)
      c.translate(size,0);c.rotate(bend*rad)
     }
    })
   }
   const curl=1-spread
   digit(23,23,50,22,54*spread+curl*14,-20)
   fill(c,ink,[-7,-27,28,-42,55,-41,64,-21,62,22,43,37,0,28])
   fill(c,'#674138',[1,-23,28,-37,54,-37,58,16,45,29,6,22])
   fill(c,'#bc6826',[0,-22,27,-36,49,-35,43,1,13,15,1,9])
   fill(c,'#ed982f',[3,-22,27,-34,42,-33,36,-12,9,1])
   fill(c,'#ffd681',[6,-21,24,-32,32,-31,17,-23,10,-12])
   joint(c,27,-6,10)
   for(let j=0;j<4;j++)digit([48,54,55,50][j],-32+j*17,[53,65,69,60][j],19,[-23,-7,6,20][j]*spread+curl*25,5+curl*41)
  })
 }
 function arm(c,base,data,near,hidden){
  const [x,y]=base,[a,b,d,r,s,open]=data
  const [ex,ey]=point(x,y,a,r),[wx,wy]=point(ex,ey,b,s)
  c.save()
  if(!near)c.filter='brightness(83%)'
  telescopic(c,x,y,a,r,true)
  upper(c,x,y,a-123,1,Math.min(1.14,r/137))
  joint(c,ex,ey,37)
  elbow(c,ex,ey,a-125)
  if(hidden){
   // The distal link turns away behind her chest. Only the hinge faces us.
   joint(c,ex,ey,39); fasten(c,ex,ey,90,.85,.85)
  }else{
   telescopic(c,ex,ey,b,s,false)
   const k=Math.min(1.28,s/118)
   lower(c,ex,ey,b-75,1.03,k)
   if(s>147){
    local(c,ex,ey,b,()=>{box(c,"#2a1e22",119,-27,20,54);box(c,"#865037",121,-24,15,48);box(c,"#e49241",122,-20,11,17);box(c,"#ffce73",122,-20,11,5)})
   }
   if(open>.15)openPalm(c,wx,wy,d,open)
   else fist(c,wx,wy,d-78,1,Math.min(1,s/105))
   cuff(c,wx,wy,b-75)
  }
  socket(c,x,y,Math.max(-42,Math.min(42,(a>250?a-360:a)-122))*.36)
  fasten(c,x,y)
  c.restore()
  return [[x,y],[ex,ey],...hidden?[]:[[wx,wy],point(wx,wy,d,open>.2?48:51)]]
 }
 function flame(c,x,y,dir,power,phase){
  if(power<=0)return
  local(c,x,y,dir,()=>{
   const l=power*(173+7*Math.cos(phase*3))
   for(const [k,w,col] of [[1.25,26,'#f4c64f32'],[1.06,22,'#ffe77f77'],[.94,17,'#ffc151'],[.73,14,'#fff499'],[.57,12,'#ffffec'],[.23,10,'#affffe']]){
    fill(c,col,[-5,-w*.64,l*.24,-w,l*k,0,l*.18,w,-4,w*.64])
   }
  })
 }
 return function paint(c,i){
  const [x,y,tilt,yaw,gaze,lag,power]=body[i]
  const [rx,ry,ra,lx,ly,la,gap]=legs[i],back=Math.max(0,yaw),front=Math.max(0,-yaw)
  const T=(u,v)=>[x+u*Math.cos(tilt*rad)-v*Math.sin(tilt*rad),y+u*Math.sin(tilt*rad)+v*Math.cos(tilt*rad)]
  const hip=[x+gap,y],farHip=[x-gap,y]
  const near=T(-67+100*yaw-17*front,-194-12*back)
  const far=T(-68-125*yaw,-190+10*back)
  const neckPivot=T(-1,-268)
  const ponyPivot=point(...neckPivot,gaze-113,130)
  const rearX=-75-19*back,jetDir=107+tilt+back*12
  const leftArm=arm(c,far,left[i],false,false)
  const farKnee=leg(c,...farHip,[lx,ly,la],false)
  oval(c,"#271a29",x,y,92,57);oval(c,"#493143",x,y-4,85,54)
  const nearKnee=leg(c,...hip,[rx,ry,ra],true)
  if(front>.02)farGlove(c,...T(56+66*front,-119),tilt+7,.58+front*.44,.96)
  local(c,x,y,tilt,()=>{
   chest(c,0,0,0,1+front*.18)
   if(back>.22)haunch(c,-40-back*13,-8,tilt*-.44,.96,1)
   jacket(c,0,0,0,1+front*.18)
   belt(c,-back*55+front*6,0,0,1-back*.34)
   if(back<.35){oval(c,"#462c27",-75,-171,36,77);backpack(c,-72,-161)}
   const jetX=rearX-9
   if(back<=.08){flame(c,jetX,-55,jetDir-tilt,power,i);jet(c,jetX,-55,-6)}
   if(back>.08){
    const w=.41+.59*back
    flame(c,rearX-30*w,-52,jetDir-tilt,power*.85,i+3)
    flame(c,rearX+30*w,-52,jetDir-tilt-4,power,i)
    rear(c,rearX,-154,0,w,1)
   }else nozzle(c,jetX,-54)
  })
  oval(c,"#812d1d",...ponyPivot,48,43)
  pony(c,...ponyPivot,lag,1.07,1.06)
  local(c,...neckPivot,gaze,()=>oval(c,"#5e2115",-28,-83,36,51))
  head(c,...neckPivot,gaze)
  neck(c,...neckPivot,tilt)
  hand(c,...T(-12+back*54-front*21,-199),tilt,1-.38*back,1)
  if(i>=14&&i<=21){
   const [a,,,r]=right[i],end=point(...near,a,r)
   // End-on overlap at the waist under the upper link.
   oval(c,"#312026",end[0]-21,end[1]-8,42,30)
  }
  if(front>0)socketBar(c,...T(-72-41*front,-194),tilt,.51+.33*front,1.2)
  const rightArm=arm(c,near,right[i],true,i>=14&&i<=21)
  return {hip,farHip,nearKnee,farKnee,rightArm,leftArm,neckPivot,ankles:[[rx,ry],[lx,ly]]}
 }
}
module.exports={makeRig}
