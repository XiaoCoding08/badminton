// Design coordinates, y down. The toe is the front bottom pixel of the
// combat boot, relative to its (819,822) ankle anchor. Pin it to the floor
// while rotating the heel. Ground contact never depends on shadow position.
const rad=Math.PI/180, floor=1336, toe=[96,106], tibia=170, femur=175
function project([x,y],a){
 const c=Math.cos(a*rad),s=Math.sin(a*rad)
 return [x*c-y*s,x*s+y*c]
}
function planted(at,angle){
 const [x,y]=project(toe,angle)
 return [at-x,floor-y,angle]
}
function solve(hx,hy,[bx,by,pitch]){
 // A high boot flexes at the instep. Keep its sole rigid when the cuff
 // follows the calf. Iterate the small correction to the ankle anchor.
 let x=bx,y=by,lean,flex,dx,dy
 for(let n=0;n<5;n++){
  const d=Math.hypot(hx-x,y-hy)
  const cos=(d*d+tibia*tibia-femur*femur)/(2*d*tibia)
  const aim=Math.atan2(hx-x,y-hy)+Math.acos(Math.min(1,cos))
  // In a deep crouch the thigh turns in depth. Project that segment
  // shorter instead of pushing the knee forward past a loaded ankle.
  lean=Math.min(aim/rad,pitch+27)
  flex=.76*(lean-pitch)
  ;[dx,dy]=project([42*Math.tan(flex*rad),0],pitch)
  x=bx+dx;y=by+dy
 }
 const kx=x+Math.sin(lean*rad)*tibia,ky=y-Math.cos(lean*rad)*tibia
 return {ankle:[x,y],knee:[kx,ky],pitch,flex,lean,base:[bx,by],thigh:Math.hypot(kx-hx,ky-hy)}
}
module.exports={project,planted,solve,floor,toe}
