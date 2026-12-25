// 2D sprite animator. All drawing is in logical game pixels. The chosen
// side-view cell supplies the face, outline, body landmarks and foot art.
const fs=require('node:fs'),path=require('node:path'),{PNG}=require('pngjs')
const {sample,curve}=require('../pose.cjs')
const {arms,legPose}=require('./joints.cjs')
const {fingers}=require('./hands.cjs')
const art=PNG.sync.read(fs.readFileSync(path.join(__dirname,'../../../characters/naiwa/design/v1/pixel/侧视母稿/奶蛙-侧视朝右-336.png')))
const {min,max,round,floor,ceil,sqrt,cos,sin,abs,hypot,PI}=Math
const D=PI/180,S=336,N=2,W=N*S
const sat=t=>min(1,max(0,t)),ease=t=>sat(t)**2*(3-2*sat(t))
const lerp=(a,b,t)=>a+(b-a)*t
const mix=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t))
const add=(a,b)=>a.map((x,i)=>x+b[i])
const ray=(a,r,z=0)=>[cos(a*D)*r*sqrt(1-z*z),sin(a*D)*r*sqrt(1-z*z),z*r]
const color=(r,g,b)=>round(r)*65536+round(g)*256+round(b)
const tint=(a,b,t)=>color(lerp(a>>16,b>>16,t),lerp(a>>8&255,b>>8&255,t),lerp(a&255,b&255,t))
const shade=(a,f)=>tint(a,0x592500,sat(f))
const palette=s=>s.split(' ').map(n=>parseInt(n,16))
const gold=palette('995519 b36f1c d58c2a e19b32 eeaa3a f6b53f fcbf43 feca50 fed462 ffdf82 ffe8a4')
const cream=palette('976029 b77f45 d99f65 e7b380 edbf92 f1c7a1 f5d3b3 f8dabc fce7c8 ffeccc fff3d6')
const brown=palette('5d331a 78441d 8a5227 9e6330 b5753a bf8147 ce8e4e e0a65b edba68 f5c675')
const ramp=(p,k)=>{
 const z=min(p.length-1,max(0,round(4*k)/4))
 return tint(p[floor(z)],p[ceil(z)],z-floor(z))
}
function tex(x,y){
 const i=(round(y)*S+round(x))*4
 return art.data[i+3]?art.data.readUInt32BE(i)>>>8:0
}
const outline=Array.from({length:282},(_,y)=>{
 let l=211,r=122
 for(let x=124;x<211;x++)if(tex(x,y)){l=min(x,l);r=max(x,r)}
 return [l-.5,r+.5]
})
// The original reference covers the lower belly with one hanging arm.
// Continue the silhouette around the hip when that arm and the feet move.
for(let y=218;y<=245;y++){
 const w=41*sqrt(max(0,1-((y-201)/41)**2))
 outline[y]=[168-w,168+w]
}
// Dorsal profiles in torso space, from the nape to the bottom of the hip.
// The extended pose lengthens the back instead of pinching it at the axilla.
const profiles=[[127,23.5,23.5],[135,24.8,24.4],[150,28.3,27.5],
 [169,34.3,31.8],[188,38.3,34.3],[199,39,34.5],[211,37.8,32.8],
 [220,34.5,30.3],[228,29,26.5],[235,22.4,21.5],[239,15.4,15.4],[241,9,9]]
const spine=outline.map(([x],y)=>y<127||y>241?[x,x]:curve(profiles,y).map(w=>168-w))
// A court action can supply its own weight transfer and joint tracks.
// In that case t is the equivalent grip phase, independent of footwork.
function render(t,pose=null){
 const p=pose??sample(t)
 const cast=new Float32Array(W*W)
 const ink=new Uint32Array(W*W),id=new Uint8Array(W*W),rgba=Buffer.alloc(S*S*4),parts=new Uint8Array(S*S)
 const pitch=pose?.pitch??curve([[1,0],[3,-8],[5,-14],[8,-23],[15,-31],[18,-32],[21,-25],[22,-19],[24,-6],[27,12],[29,16],[32,9],[34,4],[36,0]],t)[0]
 // Brace on the legs. Unwind the chest steadily as the hips sink on landing.
 const lean=pose?.lean??curve([[1,3],[5,7],[8,-1],[14,-12],[17,-13],[20,-6],[22,4],[25,15],[29,24],[32,14],[34,10],[35,6],[36,3]],t)[0]
 const hipX=168+p.x,hipY=282-p.h
 const ca=cos(lean*D),sa=sin(lean*D)
 const squash=ease((53-p.h)/16)
 const extend=max(ease((lean-pitch-3)/16),.82*ease((lean-4)/14),.62*squash)
 const center=[hipX+98*sa,hipY-98*ca]
 const local=(x,y)=>[hipX+x*ca-y*sa,hipY+x*sa+y*ca,0]
 const aim=pose?.aim??ease((t-5)/5)*(1-ease((t-17)/4))
 const back=ease((t-21)/4)*(1-ease((t-29)/4))
 const rest=1-ease((t-1)/5)+ease((t-34)/2)
 const follow=pose?.follow??ease((t-25)/3)*(1-ease((t-31)/3))
 const torsoTurn=sin((p.torso-19)*D)
 function draw(i,c,k){ink[i]=c;id[i]=k;cast[i]=1}
 function box(x0,y0,x1,y1,fn){
   for(let y=max(0,floor(N*y0));y<=min(W-1,ceil(N*y1));y++)for(let x=max(0,floor(N*x0));x<=min(W-1,ceil(N*x1));x++)
     fn(y*W+x,(x+.5)/N-.5,(y+.5)/N-.5)
 }
 function body(){
   box(hipX-86,hipY-140,hipX+100,hipY+24,(i,x,y)=>{
     const u=x-center[0],v=y-center[1]
     const bodyH=131-sa*u+ca*v,bodyQ=168+ca*u+sa*v
     let h=bodyH,q=bodyQ
     if(h<184){
       for(let j=0;j<3;j++){
         const a=(lean+(pitch-lean)*(1-ease((h-137)/45)))*D
         h=131-sin(a)*u+cos(a)*v
         q=168+cos(a)*u+sin(a)*v
       }
       // Keep the face on its gaze angle, but attach the back of the neck
       // to the rib cage. The two meet across the rounded rear of the head.
       const neck=ease((bodyH-113)/18)*ease((166-bodyQ)/15)
       h=lerp(h,bodyH,neck)
       q=lerp(q,bodyQ,neck)
     }
     if(h<101.5||h>241.5)return
     // Let the belly take the compression, keeping the dorsal line stable.
     if(q>168)q=168+(q-168)/(1+(.043*squash+.017*aim+.05*extend)*ease((h-147)/42))
     const row=round(h),lo=floor(h),hi=ceil(h)
     const l=h<127?outline[row][0]:lerp(lerp(...spine[lo],extend),lerp(...spine[hi],extend),h-lo)
     const r=h<217?outline[row][1]:lerp(outline[lo][1],outline[hi][1],h-lo)
     if(q<l||q>=r)return
     const exact=tex(h>=127?max(q,outline[row][0]+.5):q,h)
     if(h<150){
       if(exact)draw(i,pose?.face?pose.face(q,h,exact,r,tint):exact,1)
       return
     }
     const edge=min(q-l,r-q),a=(q-(l+r)/2)/((r-l)/2)
     const light=6.92-2.48*ease((h-174)/66)-1.36*a*a+.52*a-.95*ease((5-edge)/5)
     let c=ramp(gold,light)
     if(h<162&&exact)c=tint(exact,c,ease((h-150)/12))
     // The patch faces the chest and rolls away as the hitting shoulder leads.
     const arc=Math.acos(min(1,max(-1,a)))
     const turn=(p.torso-22)*.70*D
     const d=((h-193)/35)**2+((arc-turn)/1.51)**2
     const patch=ease((1.12-d)*4)
     const belly=ramp(cream,7.1-1.96*ease((h-185)/43)+.53*a-1.34*d+.95*ease((185-h)/19))
     if(exact&&q<144&&h<225)c=tint(c,exact,.71*ease((146-q)/7)*ease((229-h)/12))
     c=tint(c,belly,patch)
     if(edge<1.1)c=tint(c,patch>.5?0xa36c36:0x9e5b18,id[i]===4?.38:.65)
     if(h>220)c=shade(c,.22*ease((h-220)/21))
     draw(i,c,1)
   })
 }
 // Curved, tapering contours. Distance to the swept outline is evaluated
 // once per sample, without drawing separate disks over the elbow or knee.
 function stroke(points,k,paint){
   let l=400,r=0,u=400,d=0
   for(const [x,y,w] of points){l=min(l,x-w);r=max(r,x+w);u=min(u,y-w);d=max(d,y+w)}
   const segs=[]
   for(let j=1;j<points.length;j++){
     const [x,y,w,h]=points[j-1],[bx,by,bw,bh]=points[j]
     const dx=bx-x,dy=by-y
     segs.push([x,y,w,h,dx,dy,bw-w,bh-h,1/max(.0001,dx*dx+dy*dy)])
   }
   box(l,u,r,d,(i,x,y)=>{
     let dist=1,nx=0,ny=0,phase=0,rad=0
     for(let j=0;j<segs.length;j++){
       const v=segs[j],a=x-v[0],b=y-v[1],s=sat((a*v[4]+b*v[5])*v[8])
       const dx=a-s*v[4],dy=b-s*v[5],w=v[2]+s*v[6],f=(dx*dx+dy*dy)/(w*w)
       if(f<dist){dist=f;nx=dx/w;ny=dy/w;rad=w;phase=v[3]+s*v[7]}
     }
     if(dist<1){
       const c=paint(phase,(1-sqrt(dist))*rad,nx,ny,i,x,y,dist)
       if(c){
         draw(i,c,k)
         if(k===5 && points.length>10)cast[i]=ease(phase/.28)
       }
     }
   })
 }
 function curveStroke(a,b,c,r0,r1,r2,k,paint){
   const A=[...a.slice(0,2),r0,0],B=[...b.slice(0,2),r1,.5],C=[...c.slice(0,2),r2,1]
   const f=mix(A,B,.55),g=mix(B,C,.48),points=[A]
   for(let j=0;j<=10;j++){
     const s=j/10
     points.push(mix(mix(f,B,s),mix(B,g,s),s))
   }
   points.push(C);stroke(points,k,paint)
 }
 const feet=[]
 function leg(side){
   const k=side===1?3:4,near=side===1
   // Keep the thigh root inside the pelvis when the knee folds under it.
   const tuck=near?0:ease((lean-10)/12)
   const hip=[hipX-side*sin(p.hip*D)*19+4*tuck,hipY-1-6*squash-4*tuck]
   const [kx,ky,ax,ay,angle]=pose?pose.legs[near?1:0]:legPose(t,side),ankle=[ax,ay],knee=[kx,ky]
   feet.push({hip,knee,ankle})
   curveStroke(hip,knee,ankle,15.2,11,7.2,k,(f,edge,x,y,i,px,py,r)=>{
     let c=ramp(gold,5.94+1.24*x-3.45*r-1.7*y-1.5*ease((f-.62)/.45))
     if(edge<.92)c=shade(c,.44)
     if(!near)c=shade(c,.17)
     if(id[i]===1){
       const blend=ease((f+.04)/.55)*ease(edge/3)
       if(!blend)return 0
       c=tint(ink[i],c,blend*.92)
     }
     return c
   })
   const co=cos(angle*D),si=sin(angle*D)
   box(ax-25,ay-21,ax+27,ay+29,(i,x,y)=>{
     const dx=x-ax,dy=y-ay
     const fx=169+dx*co+dy*si,fy=274-dx*si+dy*co
     if(fy<265||fy>281.5)return
     let c=tex(fx,fy)
     if(!c)return
     if(!near)c=shade(c,.17)
     if(fy<272&&id[i]===k)c=tint(ink[i],c,ease((fy-265)/7))
     if(fy<270&&id[i]!==k)return
     draw(i,c,k)
   })
 }
 function line(a,b,w,c,k){
   stroke([[a[0],a[1],w,0],[b[0],b[1],w,1]],k,()=>c)
 }
 let grip,tip
 const tuck=ease((t-27)/2)*(1-ease((t-30)/2))
 const shaftDepth=pose?.depth??lerp(p.right[5]+.12*follow,-.894,ease((t-27)/2)*(1-ease(t-31)))
 function racket(origin,angle,handleOnly=false){
   const z=shaftDepth,rot=(pose?.roll??p.right[6])*D,v=ray(angle,1,z)
   const cross=add(ray(angle,-z*sin(rot)),ray(angle+90,cos(rot)))
   const at=(a,b=0)=>[origin[0]+a*v[0]+b*cross[0],origin[1]+a*v[1]+b*cross[1]]
   tip=at(59);grip=origin
   const dark=0x442721,bronze=0xd08b32
   line(at(-19),at(11),3.2,dark,7);line(at(-18),at(11),2.15,0x844932,7)
   for(let i=-15;i<=10;i+=4)line(at(i,-2),at(i+1.5,2),.48,0x552d27,7)
   line(at(-18),at(-17),3.15,0x482928,7)
   line(at(-18),at(-17),2.38,bronze,7)
   if(handleOnly)return
   line(at(10),at(43),1.87,0x142e3c,7);line(at(10,-.38),at(42,-.38),.73,0x97c7bf,7)
   line(at(10),at(12),2.9,bronze,7)
   for(let j=-3;j<=3;j++){
     const v=sqrt(1-(j/4)**2)
     line(at(59+j*4,-v*12),at(59+j*4,v*12),.48,0xfcecc4,7)
     line(at(59-v*16,j*3),at(59+v*16,j*3),.48,0xf9e7bf,7)
   }
   for(const w of [2.25,1.31,.48]){
     let a=at(76)
     for(let j=1;j<=64;j++){
       const u=2*PI*j/64,b=at(59+17*cos(u),13*sin(u))
       const cap=abs(cos(u))>.85
       line(a,b,w,w>2?0x3c2921:w>1?(cap?0xe8a53f:0x23626d):(cap?0xffdf83:0x6caba5),7)
       a=b
     }
   }
 }
 function arm(near){
   const side=near?1:-1,k=near?5:6
   const root=local(-4-side*23*torsoTurn,-66-side*p.lift)
   if(!near&&!pose){root[0]+=11*ease((t-21)/3)*(1-ease((t-34)/2));root[1]+=9*back}
   const [elbow,hand,shaft]=pose?pose.arm(near,root):arms(t,p,near,root,ray,add,mix)
   const swing=shaft+(near&&!pose?9*follow:0)
   const folded=near&&(pose?.folded??(t>=28&&t<=31))
   if(near&&!pose){
     elbow[1]+=rest*4;elbow[0]-=rest*2
     hand[0]-=8*follow;hand[1]-=14*follow
     elbow[1]-=3*follow
     // Carry the grip around the far ribs, then lead it out on landing.
     if(t>26&&t<33){
       const [dx,dy,bend]=curve([[26,0,0,0],[27,4,0,0],[28,13,1,4],
         [29,29,15,10],[30,28,16,9],[31,7,-2,4],[32,0,0,0]],t)
       hand[0]-=dx;hand[1]-=dy;elbow[0]-=bend
     }
   }
   if(!near&&!pose){
     root[1]+=aim*5;elbow[1]+=aim*1;elbow[0]+=aim*5
     hand[1]+=rest*10;hand[0]+=rest*3
     elbow[0]-=back*6;hand[1]+=back*9
     hand[0]+=back*3;hand[1]+=back*6
   }
   const wrist=mix(elbow,hand,.84)
   const depth=near?shaftDepth:0
   const a=ray(swing,sqrt(1-.64*depth*depth)),b=ray(swing+90,1)
   const at=(u,v)=>[hand[0]+a[0]*u+b[0]*v,hand[1]+a[1]*u+b[1]*v]
   const digits=fingers(t,near,aim,ease,pose?.closedHand)
   const project=digit=>digit.map(([u,v,r],j)=>[...at(u,v),r,j/3])
   const oldInk=near&&follow>0?ink.slice():null,oldId=oldInk?id.slice():null
   if(near){
     // From this side the thumb is on the far bevel. Both the handle and
     // the metacarpals occlude it, even as the wrist turns over.
     stroke(project(digits.pop()),k,(f,edge,x,y,i,px,py,r)=>
       shade(ramp(brown,5.2-2.1*r-1.2*y-1.7*f),.12+.35*ease(1-edge)))
     // After contact the palm passes around to the far side of the hip.
     racket(hand,swing)
     if(oldInk&&!folded)box(hand[0]-85,hand[1]-70,hand[0]+85,hand[1]+85,(i,x,y)=>{
       if(id[i]===7 && oldId[i] && (hand[0]-x)*follow>3){
          ink[i]=oldInk[i];id[i]=oldId[i]
       }
     })
   }
   const skin=v=>near?ramp(brown,v):shade(ramp(brown,v),.1)
   function armColor(f,edge,x,y,i,px,py,r){
     let c=ramp(gold,7.44-2.95*r+.70*x-1.89*y-1.17*f)
     const dist=hypot(px-hand[0],py-hand[1])
     if(!folded||f>.55)c=tint(c,ramp(brown,6.15-2.64*r+.73*x-1.45*y),ease((16-dist)/10))
     if(edge<1.02)c=shade(c,.35)
     if(!near)return shade(c,.12)
     if(id[i]===1&&py>hipY-89){
       const amount=ease((f+.015)/(folded ? .15 : .225))
       c=tint(ink[i],c,amount)
     }
     return c
   }
   if(folded)curveStroke(elbow,mix(elbow,wrist,.5),wrist,10,9,7.7,k,
     (...args)=>shade(armColor(...args),.15))
   else curveStroke(root,elbow,wrist,11.85,10.6,7.7,k,armColor)
   // The palm is a continuation of the forearm. Start the brown fade
   // before the wrist and keep the crease shadows inside the digits.
   const palm=near?at(-.2,-.55):at(.35,0),base=mix(elbow,hand,.68)
   const gripInFront=near&&(pose?.gripInFront??(t<20.7||t>35.5))
   if(gripInFront)racket(hand,swing,true)
   const path=[[...base.slice(0,2),7.18,0],[...wrist.slice(0,2),6.95,.42],[...palm,near?7.61:7.53,1]]
   stroke(path,k,(f,edge,x,y,i,px,py,r)=>{
     if(gripInFront&&id[i]===7&&hypot(px-hand[0],py-hand[1])>8.25)return 0
     const tone=skin(5.45+1.05*x-1.43*y-2.57*r-.74*f)
     const c=edge<.85?shade(tone,.38):tone
     const smooth=id[i]===k?ease((f+.11)/.93):1
     return tint(ink[i],c,smooth)
   })
   for(const digit of digits){
     stroke(project(digit),k,(f,edge,x,y,i,px,py,r)=>{
       const ridge=1.15*ease(1-abs(f-.4)/.36)
       let tone=5.86+.77*ridge+.7*x-1.13*y-2.66*r-1.19*f
       if(near)tone+=.7*(py-hand[1])/-8+.8*ease(1-abs(f-.66)/.27)
       else tone+=.62*ridge-.66*r
       const c=skin(tone)
       const seam=(near?.54:.63)*ease((1.04-edge)/.95)
       const pigment=shade(c,seam)
       const blend=ease((f+.02)/(near?.62:.29))
       return id[i]===k?tint(ink[i],pigment,blend):pigment
     })
   }
   if(folded){
     // Mask the complete distal assembly against the same silhouette, then
     // put the near upper arm and round elbow back in front of the chest.
     box(hand[0]-85,hand[1]-85,hand[0]+85,hand[1]+85,i=>{
       if(oldId[i]){ink[i]=oldInk[i];id[i]=oldId[i]}
     })
     const crook=[elbow[0]-9*tuck,elbow[1]+5*tuck]
     function upper(f,edge,x,y,i,px,py,r){
       const c=armColor(f*.55,edge,x,y,i,px,py,r)
       const recede=ease((f-.5)/.5)*tuck
       // Clip against the belly at the bend, keeping the near elbow
       // opaque with a one-pixel contact shadow along the crease.
       if(oldId[i]===1&&f>.35){
         const dx=elbow[0]-px
         const rim=elbow[1]+8.75-.3*dx-.029*dx*dx-py
         if(dx>0&&rim<0)return 0
         if(dx>0&&rim<1.1)return shade(c,.4)
       }
       return shade(c,recede*.23)
     }
     curveStroke(root,elbow,crook,11.85,11,8.8,k,upper)
   }
 }
 leg(-1);arm(false);body();leg(1);arm(true)
 // Contact shadows under the near arm and at the far hip. Project onto
 // the receiving surface only, never into the transparent background.
 for(let i=9*W;i<ink.length-10*W;i++){
   const k=id[i]
   if(k!==1&&k!==4&&k!==6)continue
   let shadow=0
   for(const delta of [1-W,2-3*W,4-6*W,5-9*W]){
     const h=id[i+delta]
     if(k===1?h===5:h===1||h===3)shadow+=.044*cast[i+delta]
   }
   if(shadow)ink[i]=shade(ink[i],shadow)
 }
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){
   const z=y*S+x
   let a=0,r=0,g=0,b=0,k=0
   for(let dy=0;dy<N;dy++)for(let dx=0;dx<N;dx++){
     const i=(y*N+dy)*W+x*N+dx,c=ink[i]
     if(!c)continue
     a++;r+=c>>16;g+=c>>8&255;b+=c&255;k=id[i]
   }
   if(a>=2||k===7){
     rgba.writeUInt32BE(color(r/a,g/a,b/a)*256+255,4*z);parts[z]=k
   }
 }
 return {rgba,parts,grip,tip,feet,pitch}
}
module.exports={render}
