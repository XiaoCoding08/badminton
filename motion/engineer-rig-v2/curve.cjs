// Shape-preserving Hermite curves. Zero slope at holds, extrema and lifts.
function pose(keys,t){
 const j=keys.findIndex(row=>row[0]>=t)
 if(j<=0)return keys[j===0?0:keys.length-1].slice(1)
 const a=keys[j-1],b=keys[j],h=b[0]-a[0],u=(t-a[0])/h
 function tangent(k,n){
  if(!k||k===keys.length-1)return 0
  const [p,q,r]=keys.slice(k-1,k+2)
  const m=(q[n]-p[n])/(q[0]-p[0]),s=(r[n]-q[n])/(r[0]-q[0])
  return m*s<=0?0:2*m*s/(m+s)
 }
 return b.slice(1).map((v,i)=>{
  const n=i+1
  return a[n]+(v-a[n])*u*u*(3-2*u)+u*(1-u)*h*((1-u)*tangent(j-1,n)-u*tangent(j,n))
 })
}
module.exports={pose}
