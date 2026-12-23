// Screen-space relief for the sprite baker. Draw order defines contact
// shadows. Bone-relative cylinders provide normals as the joints rotate.
const {createCanvas}=require('@napi-rs/canvas')
const clamp=v=>Math.min(1,Math.max(0,v))
function lighting(size,pad=0){
 const scale=size/1440
 size+=2*pad
 const n=size*size
 const mask=new Uint8Array(n),rgba=new Uint8ClampedArray(4*n)
 const canvas=()=>createCanvas(size,size).getContext('2d')
 const layer=canvas()
 let index
 function pass(){
  const src=layer.getImageData(0,0,size,size).data
  index++
  for(let j=0;j<n;j++){
   const k=j*4,a=src[k+3]
   if(!a)continue
   if(a>100||!mask[j])mask[j]=index
   const old=(1-a/255)*rgba[k+3],total=old+a
   for(let ch=k;ch<k+3;ch++)rgba[ch]=(src[ch]*a+rgba[ch]*old)/total
   rgba[k+3]=total
  }
  layer.resetTransform();layer.clearRect(0,0,size,size);layer.setTransform(scale,0,0,scale,pad,pad)
 }
 function shade(c,rig){
  const {hip,farHip,nearKnee,farKnee,ankles,neckPivot,ponytail,neck,power,jet,rightArm,leftArm}=rig
  const root=[(hip[0]+farHip[0])/2,hip[1]]
  const front=[neckPivot[0]+17,neckPivot[1]-70]
  function seg(p,q,w){
   const dx=q[0]-p[0],dy=q[1]-p[1]
   return [p[0],p[1],dx,dy,1/(dx*dx+dy*dy||1),1/w]
  }
  function limb(pts,widths){return widths.slice(0,pts.length-1).map((w,j)=>seg(pts[j],pts[j+1],w))}
  const bones=[[],limb(leftArm,rig.armRadii.left),limb([farHip,farKnee,ankles[1]],[68,61]),
   limb([hip,nearKnee,ankles[0]],[71,63]),[seg(root,neck,106)], [seg(jet,rightArm[0],99)],
   [seg(ponytail,ponytail,139)],[seg(front,front,109)],[seg(neck,root,95)],limb(rightArm,rig.armRadii.right)]
  // The elbow stays in front. Keep the wrist and hand lit by their own
  // joints as they travel across the far side, even when partially visible.
  if(rig.rightDepth>0)bones[1].push(...bones[9].splice(1))
  const im=c.createImageData(size,size),out=im.data
  out.set(rgba)
  const light=4*size
  for(let j=0;j<n;j++){
   const id=mask[j]
   if(!id)continue
   const k=4*j,x=(j%size-pad)/scale,y=(Math.floor(j/size)-pad)/scale
   let best=99,u=0,v=0
   for(const b of bones[id]){
    const X=x-b[0],Y=y-b[1],t=clamp((X*b[2]+Y*b[3])*b[4])
    const dx=(X-b[2]*t)*b[5],dy=(Y-b[3]*t)*b[5],d=dx*dx+dy*dy
    if(d<best){best=d;u=dx;v=dy}
   }
   const inv=1/Math.sqrt(Math.max(1,best+.06)),nz=Math.sqrt(Math.max(.06,1-best))
   u*=inv;v*=inv
   const metal=id===1||id===9||id===5
   // Upper-right key and cool back rim. Metal catches the half-vector more sharply.
   const sun=clamp(.52*u-.74*v+.43*nz)
   const spec=metal?Math.pow(clamp(.31*u-.44*v+.843*nz),24):0
   let cast=0
   for(let l=1;l<=6;l++){
    const probe=j+2*l-3*l*size
    if(mask[probe]>id)cast+=.125
    if(mask[probe+3]>id)cast+=.042
   }
   const ao=(Number(mask[j+3]>id)+Number(mask[j-3]>id)+Number(mask[j-size*3]>id)+Number(mask[j+size*3]>id))*.13
   const occ=Math.min(.58,.48*cast+ao)
   const dx=(jet[0]-x)/117,dy=(jet[1]-y+22)/106
   const fire=power*Math.exp(-.69*(dx*dx+dy*dy))*clamp(.92+dx*u*.38+dy*v*.36)
   const edge=(mask[j+2-3*size]===0?.57:0)+(mask[j+4-6*size]===0?.34:0)
   const rim=(!mask[j-3-size*2]?.77:0)+(!mask[j-6-light]?.23:0)
   const r=rgba[k],g=rgba[k+1],b=rgba[k+2],luma=(r+2*g+b)/4
   const face=id===7
   const gain=face?.5:1
   const fill=1+gain*(.53*sun-.22)+(id===9?.03:0)
   const shade=fill*(1-occ),hi=clamp((luma-15)/75)
   const hot=(edge*(.62+.38*hi)*45+spec*hi*88)*(1-occ)
   const bounce=rim*clamp(.68-u*.42-v*.11)*(1-occ)
   const cool=clamp(1-sun+occ)*gain
   const jetLight=fire*(.33+hi*.67)
   out[k]=r*shade+hot+jetLight*122+22*bounce
   out[k+1]=g*shade+hot*.81+jetLight*70+68*bounce+4*cool
   out[k+2]=b*(shade+.12*cool)+hot*.54+jetLight*23+94*bounce+12*cool
   if(id===5&&g>170&&r>211&&fire>.12){
    out[k]=Math.max(out[k],r);out[k+1]=Math.max(out[k+1],g);out[k+2]=Math.max(out[k+2],b)
   }
  }
  c.putImageData(im,0,0)
 }
 return (paint,i)=>{
  index=0;mask.fill(0);rgba.fill(0)
  layer.setTransform(scale,0,0,scale,pad,pad)
  const rig=paint(layer,i,pass)
  if(index!==9)throw Error('Expected nine depth layers')
  const flat=canvas(),lit=canvas()
  const unlit=flat.createImageData(size,size);unlit.data.set(rgba)
  flat.putImageData(unlit,0,0);shade(lit,rig)
  // Check actual coverage after compositing. The thigh can be opaque at
  // the wrist position even when the hand itself is missing.
  const onNearArm=([x,y])=>mask[(Math.floor(y*scale)+pad)*size+Math.floor(x*scale)+pad]===9
  const handInFront=rig.rightArm.length===4&&rig.rightArm.slice(2).every(onNearArm)
  return {rig,flat,lit,handInFront}
 }
}
module.exports=lighting
