// Pose curves stay in the same 336 px rig coordinates as the court actions.
const {PNG}=require('pngjs')
const {render}=require('../smash/model.cjs')
const {ground,poseAt}=require('../court/motion.cjs')
const {curve}=require('../pose.cjs')

// Closed eye, lifted cheek, teeth and tongue in local face space.
function expression(open){
  return (q,h,source,right,mix)=>{
    const x=q-186,y=h-121
    if(Math.abs(x)<6.8&&Math.abs(y)<7.3){
      const lid=1.4*Math.abs(x)/4.6-1.2
      const c=Math.abs(y-lid)<1.08&&Math.abs(x)<4.8?0x502b17:0xffcc53
      return mix(source,c,Math.min(1,open*3))
    }
    if(h<127||q<176)return source
    const cheek=((q-181)/4.5)**2+((h-129)/2.3)**2
    if(cheek<1)return mix(source,0xf07948,open*(1-cheek)*.86)
    const u=(q-186)/10
    if(u<0||u>1.12)return source
    const top=130+.7*Math.sin(u*Math.PI)-open*2*u
    const span=Math.sqrt(Math.max(0,1-((u-.65)/.65)**2))
    const depth=span*(1.4+10*open)
    const v=h-top
    if(v>=0&&v<depth){
      if(v<.9||u<.12||q>right-1||v>depth-1)return 0x67301d
      if(v<2.75&&u>.2)return 0xfff3d6
      return v>depth*.63+2*(u-.6)**2?0xef7871:0x642624
    }
    return q>=188&&h<=135?mix(source,0xffc752,Math.min(1,open*2)):source
  }
}
function laugh(frame){
  const {pose}=poseAt(ground,1)
  // Reach in, draw breath, rock back, shoulders follow, exhale into the belly.
  const [x,h,lean,pitch,lift,turn,amount,open]=curve([
    [0,0,53,3,0,0,24,0,0],[3,-1,49,8,6,3,30,.52,.15],
    [6,0,51,5,-6,4,35,1,.65],[9,2,55,-7,-25,1,37,1,1],
    [12,1,51,1,-13,4,35,1,.87],[15,-1,46,10,1,2,31,1,.46],
    [17,-1,47,9,-2,3,32,1,.55]
  ],frame)
  const hipY=282-h,arm=pose.arm,front=168+x+Math.sin(lean*Math.PI/180)*42
  Object.assign(pose,{x,h,lean,pitch,lift,torso:turn,face:open?expression(open):null,
    arm(near){
      const [a,b,shaft]=arm(near)
      const mix=(old,next)=>old+(next-old)*amount
      const elbow=near?[front-13,hipY-29]:[front+44,hipY-49]
      const hand=near?[front+26,hipY-27]:[front+45,hipY-32]
      const to=(from,end)=>from.map((z,i)=>mix(z,end[i]))
      return [to(a,elbow),to(b,hand),mix(shaft,near?33:132)]
    }})
  pose.legs[0][0]+=Math.max(0,53-h)*.9
  pose.legs[1][0]+=Math.max(0,53-h)*.65
  return render(1,pose).rgba
}
module.exports=()=>{
  const img=new PNG({width:2016,height:1008})
  for(let i=0;i<18;i++){
    const buf=laugh(i)
    for(let y=0;y<336;y++)buf.copy(img.data,4*((Math.floor(i/6)*336+y)*2016+(i%6)*336),y*1344,(y+1)*1344)
  }
  return PNG.sync.write(img)
}
