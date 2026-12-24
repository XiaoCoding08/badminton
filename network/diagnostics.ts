// Count UTF-8 payload only. Most game messages are ASCII, except for score reasons.
const encoder=new TextEncoder()
export function payloadSize(raw:string){
  return /[^\x00-\x7f]/.test(raw)?encoder.encode(raw).length:raw.length
}

export function latencyStats(samples:number[]){
  const sorted=[...samples].sort((a,b)=>a-b)
  const n=sorted.length
  if(!n)return
  let change=0
  for(let i=1;i<n;i++)change+=Math.abs(samples[i]-samples[i-1])
  return {now:samples[n-1],mean:samples.reduce((sum,x)=>sum+x,0)/n,
    median:sorted[Math.floor(n/2)],p95:sorted[Math.ceil(n*.95)-1],max:sorted[n-1],
    jitter:n>1?change/(n-1):undefined}
}

type Counters={at:number,bytes:number,snapshots:number,rewinds?:number}
export function rates(previous:Counters,current:Counters){
  const elapsed=(current.at-previous.at)/1000
  if(elapsed<=0)return
  return {
    kbps:(current.bytes-previous.bytes)*8/1000/elapsed,
    hz:(current.snapshots-previous.snapshots)/elapsed,
    rollbacks:current.rewinds===undefined||previous.rewinds===undefined?undefined:
      (current.rewinds-previous.rewinds)/elapsed
  }
}
