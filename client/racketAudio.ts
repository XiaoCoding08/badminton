import type {Strike} from './impact'

// Noise at the cork, the frame's low resonance, and two short string modes.
// Each sample is rendered once into the same context as the menu sounds.
const voices:Record<Strike,[number,number,number,number,number]>={
  //                 frame Hz, strings Hz, attack noise, ring time, gain
  serve:              [340,1080,.32,.024,.42],
  clear:              [305,1140,.53,.034,.57],
  drive:              [330,1290,.64,.043,.64],
  drop:               [490,1550,.24,.020,.32],
  slice:              [515,1730,.36,.028,.39],
  block:              [440,1950,.48,.061,.53],
  weak:               [232, 740,.32,.017,.35],
  smash:              [215,1040,.82,.042,.76],
  perfect:            [172,1210,.96,.055,.87],
  floor:              [194, 560,.35,.014,.40],
  net:                [145, 375,.19,.011,.32]
}
const buffers=new Map<string,AudioBuffer>()

// A dry cork pop with a quieter jaw closing just behind the contact.
// Keep both attacks in one buffer so the gap stays fixed on slow frames.
function palmSample(ctx:AudioContext,kind:Strike,powered:boolean){
  const [body,ping,noise,decay,level]=voices[kind]
  const heavy=kind==='smash'||kind==='perfect'
  const hz=ctx.sampleRate,tau=2*Math.PI
  const buffer=ctx.createBuffer(1,Math.ceil(hz*.2),hz)
  const data=buffer.getChannelData(0)
  const closure=powered?.023:heavy?.016:.011
  const bite=powered?.43:heavy?.28:.18
  const weight=powered?.62:kind==='perfect'?.48:heavy?.32:.12
  const ring=kind==='perfect'?.032:Math.min(decay,.022)
  let soft=0
  const smoothing=1-Math.exp(-tau*3600/hz)
  for(let i=0;i<data.length;i++){
    const t=i/hz,n=Math.random()*2-1
    soft+=smoothing*(n-soft)
    const crack=(n-soft)*Math.exp(-t/.0028)+soft*Math.exp(-t/.009)
    const pop=Math.sin(tau*body*(t+.002*(1-Math.exp(-t/.003))))*Math.exp(-t/.013)
    const pingTone=(Math.sin(tau*ping*t)+.55*Math.sin(tau*ping*1.61*t))*Math.exp(-t/ring)
    const punch=Math.sin(tau*(135*t+.42*(1-Math.exp(-t/.005))))*Math.exp(-t/(powered?.03:.018))
    const s=Math.max(0,t-closure)
    const click=(soft+Math.sin(tau*1880*s)+.54*Math.sin(tau*3120*s))*Math.min(1,s/.0003)*Math.exp(-s/.005)
    const dry=(.48+noise)*crack+.63*pop+.29*pingTone+weight*punch+bite*click
    data[i]=level*Math.tanh(dry)*Math.min(1,t/.00025,(data.length-i)/(.01*hz))
  }
  // Early court reflections give the hard hits space without a bass tail.
  if(heavy){
    const near=Math.round(hz*.029),far=Math.round(hz*.043)
    const mix=kind==='perfect'?.18:.10
    for(let i=data.length-1;i>=near;i--)
      data[i]+=mix*(data[i-near]+(i>=far?.6*data[i-far]:0))
  }
  return buffer
}

function sample(ctx:AudioContext,kind:Strike){
  const [body,ping,noise,decay,level]=voices[kind]
  const heavy=kind==='smash'||kind==='perfect'
  const hz=ctx.sampleRate
  const buffer=ctx.createBuffer(1,Math.ceil(hz*.36),hz)
  const data=buffer.getChannelData(0)
  const tau=2*Math.PI
  let last=0,soft=0
  for(let i=0;i<data.length;i++){
    const t=i/hz
    const n=Math.random()*2-1
    soft+=.22*(n-soft)
    const snap=(n-last)*.5*Math.exp(-t/.0045)+soft*Math.exp(-t/.017)
    last=n
    const frame=Math.sin(tau*body*(t+.003*(1-Math.exp(-t/.004))))*Math.exp(-t/(heavy?.032:.015))
    const strings=(Math.sin(tau*ping*t)+.48*Math.sin(tau*ping*1.53*t))*Math.exp(-t/decay)
    const air=soft*Math.min(1,t/.013)*Math.exp(-t/(heavy?.056:.026))
    const bass=heavy?.48*Math.sin(tau*(72*t+.52*(1-Math.exp(-t/.01))))*Math.exp(-t/.055):0
    const ring=kind==='block'?.22*Math.sin(tau*2420*t)*Math.exp(-t/.072):0
    const dry=frame*.52+noise*(snap+.48*air)+strings*.23+bass+ring
    data[i]=level*Math.tanh(dry)*Math.min(1,t/.00045)
  }
  // A short reflection adds weight without a long tail over the next return.
  const delay=Math.round(hz*.047)
  for(let i=data.length-1;i>=delay;i--)data[i]+=data[i-delay]*(heavy?.16:.08)
  return buffer
}
export function playStrike(ctx:AudioContext,kind:Strike,x:number,palm=false,powered=false){
  const mechanical=palm&&kind!=='floor'&&kind!=='net'
  const key=mechanical?(powered?'boost:':'palm:')+kind:kind
  let buffer=buffers.get(key)
  if(!buffer){
    buffer=mechanical?palmSample(ctx,kind,powered):sample(ctx,kind)
    buffers.set(key,buffer)
  }
  const source=ctx.createBufferSource(),pan=ctx.createStereoPanner()
  source.buffer=buffer
  source.playbackRate.value=.977+Math.random()*.046
  pan.pan.value=Math.min(.46,Math.max(-.46,(x-240)/410))
  source.connect(pan).connect(ctx.destination)
  source.start()
}

// Render the thunder crack and its low rolling tail locally. A missed bolt
// has a much lighter transient and no second impact.
const thunder=new Map<string,AudioBuffer>()
export function playThunder(ctx:AudioContext,kind:'awaken'|'shock'|'strike'){
  let clip=thunder.get(kind)
  if(!clip){
    const cast=kind==='awaken',hit=kind==='shock'
    const rate=ctx.sampleRate
    clip=ctx.createBuffer(1,Math.ceil(rate*(cast?.54:hit?.72:.36)),rate)
    const data=clip.getChannelData(0),tau=Math.PI*2
    let low=0,mid=0,prev=0
    for(let i=0;i<data.length;i++){
      const t=i/rate,n=Math.random()*2-1
      low+=.023*(n-low)
      mid+=.34*(n-mid)
      const rise=cast?.155:0
      const a=t-rise
      const rush=cast?mid*Math.exp(-Math.abs(a)*16)*.85:0
      const crack=a<0?0:(.48*(n-prev)*Math.exp(-a*156)+mid*Math.exp(-a*19))
      const roll=a<0?0:low*3.2*Math.exp(-a*(cast?6:7))
      const thump=(s:number)=>s<0?0:Math.sin(tau*(49*s+1.65*(1-Math.exp(-s*51))))*Math.exp(-s*12)
      const drum=thump(a)+(hit?.55*thump(a-.09):cast?.6*thump(a-.094):0)
      const fade=Math.min(1,(data.length-i)/(.08*rate))
      data[i]=(hit?.8:cast?.68:.32)*Math.tanh(rush+crack+roll+drum*.87)*fade
      prev=n
    }
    thunder.set(kind,clip)
  }
  const src=ctx.createBufferSource()
  src.buffer=clip
  src.connect(ctx.destination)
  src.start()
}
