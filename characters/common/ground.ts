// Visual time in match seconds. The simulation's hit window stays at 210 ms.
export const followEnd=.18
export const releaseAt=.36
export const groundEnd=.66

// Advance to the last loaded pose, hold it, then give the weight transfer
// and return to guard their own, slower clock. A lower contact enters the
// same arc further along without replaying any overhead frames.
export function plantedFrame<T extends string>(path:readonly T[],age:number,hold:T,first=0):T{
  const stop=Math.max(first,path.indexOf(hold))
  if(age<followEnd){
    const t=Math.max(0,age)/followEnd
    return path[first+Math.floor(t*(stop-first))]
  }
  if(age<releaseAt)return path[stop]
  const count=path.length-stop-1
  const t=Math.min(1,(age-releaseAt)/(groundEnd-releaseAt))
  return path[Math.min(path.length-1,stop+1+Math.floor(t*count))]
}
