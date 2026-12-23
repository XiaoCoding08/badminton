// Use the median visible area of each phase to suppress the effect of
// overlapping limbs. A crouch changes the height even at constant scale.
export function checkEngineerScale(areas:Record<string,number[]>){
  function size(values:number[]){
    const a=[...values].sort((a,b)=>a-b)
    const mid=Math.floor(a.length/2)
    return Math.sqrt((a[mid]+a[a.length-1-mid])/2)
  }
  function compare(label:string,value:number,reference:number,tolerance:number){
    const ratio=value/reference
    if(!Number.isFinite(ratio)||Math.abs(ratio-1)>tolerance){
      throw Error('机械师'+label+'的轮廓尺寸比为 '+ratio.toFixed(3)+'，请核对头部、背包和脚底基准')
    }
  }
  const idle=size(areas.idle),run=size(areas.run)
  const launch=size(areas.smash.slice(1,6))
  compare('跑步与待机',run,idle,.08)
  compare('起跳与跑步',launch,run,.05)
  // Rig cells 19–31 cover the turn, hit and descent. Earlier cells are still rising.
  compare('空中挥击与跑步',size(areas.smash.slice(18,31)),run,.08)
  compare('落地与待机',size(areas.smash.slice(-7)),idle,.08)
  for(const [i,area] of areas.smash.slice(0,6).entries()){
    compare('跳杀第 '+(i+1)+' 帧与跑步',Math.sqrt(area),run,.095)
  }
}
