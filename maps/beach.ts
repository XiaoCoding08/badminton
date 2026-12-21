import {surface, box, oval, line, sprite} from '../client/pixels'

export function beach(){
  const c=surface(480,252)
  let seed=345
  function rnd(n:number){
    seed=seed*16807%2147483647
    return Math.floor(seed/2147483647*n)
  }
  const rect=(x:number,y:number,w:number,h:number,col:string)=>box(c,x,y,w,h,col)
  const dot=(x:number,y:number,w:number,h:number,col:string)=>oval(c,x,y,w,h,col)
  const sky=c.createLinearGradient(0,0,0,133)
  sky.addColorStop(0,'#50b5fa')
  sky.addColorStop(.62,'#87dcff')
  sky.addColorStop(1,'#fffcda')
  c.fillStyle=sky
  c.fillRect(0,0,480,132)
  for (const [r,col] of [[25,'#ffffdc22'],[21,'#ffffd744'],[17,'#fffddf'],[15,'#fff9ac']] as const)
    dot(102,32,r,r,col)
  function cloud(x:number,y:number,size:number) {
    const puffs = [[-31,6],[-23,10],[-13,13],[0,21],[11,16],[20,11],[30,7],[36,4]]
    for (const [shift,col] of [[3,'#a2e1fc'],[0,'#d4f5ff'],[-4,'#fffef2']] as const){
      for(const [dx,r] of puffs){
        const w=Math.round(r*size)
        const cx=x+dx*size,cy=y+shift
        for(let k=0;k<w;k+=2){
          const half=Math.round(Math.sqrt(w*w-k*k))
          rect(cx-half,cy-k,2*half,2,col)
        }
      }
    }
    for(let i=0;i<9;i++)rect(x+(rnd(94)-47)*size,y+rnd(8)-2,rnd(14)+3,1,'#dbf8ff')
  }
  cloud(7,77,1.6)
  cloud(102,73,.7)
  cloud(153,38,.47)
  cloud(370,52,.88)
  cloud(449,84,1.9)
  cloud(169,104,.68)
  cloud(294,89,.58)
  for(let i=0;i<12;i++)cloud(rnd(480),120+rnd(8),.5+rnd(8)*.1)
  for(const [x,y] of [[129,55],[140,52],[311,61],[327,55],[320,67]]){
    sprite(c,x,y,['xx.....xx','..x...x..','...xxx...'],{x:'#3578ab'})
  }
  function island(points:number[][],col:string,light:string) {
    for(let j=1;j<points.length;j++){
      const [a,b]=points[j-1], [u,v]=points[j]
      for(let x=a;x<u;x+=2){
        const y=Math.round(b+(v-b)*(x-a)/(u-a))-rnd(3)
        rect(x,y,2,132-y,col)
        rect(x,y,2,1+rnd(4)+(b<v?4:0),light)
      }
    }
  }
  island([[0,77],[63,98],[88,93],[122,110],[138,106],[168,121],[189,124],[213,132]],'#66bfce','#88d7d5')
  island([[258,132],[281,123],[290,124],[322,109],[343,112],[379,90],[397,89],[454,71],[480,82]],'#5bbbcf','#84d7d4')
  island([[0,85],[35,90],[49,104],[76,110],[91,120],[130,125],[151,132]],'#348caa','#47baaa')
  island([[317,132],[347,121],[365,118],[383,111],[416,108],[448,95],[480,93]],'#3387ab','#39b5ac')
  // Lighthouse and keeper's hut on the far headland.
  sprite(c,377,83,[
    '......n........','.....rrr.......','....rrrrr......','...nrrrrrn.....',
    '....nwwwn......','....nywyn......','....nwwwn......','..nnnnnnnnn....',
    '....swwww......','....swwww......','....swnww......','....swwww......',
    '...brrrrrr.....','...brrrrrr.....','...brrrrrr.....','...brrrrrr.....',
    '...sswwwww.....','...sswwnww.....','...sswwwww.....','..sswwwwwww....',
    '..sswwwwwww....','..brrrrrrrr....','..brrrrrrrr....','..brrrrrrrr....',
    '..brrrrrrrr....','.ssswwwwwwww...', '.ssswwwwwwww...', '.ssswwnnwwww...',
    '.ssswwnnwwww...', '.ssswwnnwwww...', 'nnnnnnnnnnnnn..'
  ],{n:'#35517a',r:'#f96453',b:'#c4424d',s:'#a8d3e1',w:'#fff9de',y:'#ffca51'})
  rect(393,106,13,7,'#ffe6b2')
  rect(391,104,16,3,'#d85347')
  rect(394,102,10,2,'#f46c50')
  rect(398,109,2,4,'#65536a')
  for(let i=0;i<62;i++){
    const x=335+rnd(100)
    dot(x,Math.round(127-(x-335)*.24)+rnd(4),rnd(5)+2,rnd(3)+2,'#269e8b')
  }
  rect(0,131,480,44,'#30bcdf')
  rect(0,131,480,2,'#429fd1')
  rect(0,141,480,30,'#3ecfe1')
  rect(0,151,480,21,'#66e3dc')
  for(let i=0;i<370;i++)rect(rnd(480),132+rnd(31),2+rnd(12),1,['#75e6f0','#a3f4ee','#27b8d7','#e7ffef'][rnd(4)])
  for (const [x,y] of [[168,140],[302,136]]){
    const h=x<200?14:9
    for(let i=0;i<h;i++)rect(x-Math.floor(i*.55),y-h+i,Math.floor(i*.55)+1,1,'#fffdec')
    for(let i=0;i<h-3;i++)rect(x+2,y-h+3+i,Math.floor(i*.48)+1,1,'#ffd39f')
    rect(x-9,y+1,17,1,'#46577f')
    rect(x-7,y+2,13,1,'#85556c')
  }
  // Beach railing
  rect(0,164,480,12,'#ffe19a')
  rect(0,168,480,4,'#d6a872')
  for(let x=0;x<=480;x+=22){
    rect(x,147,4,21,'#956460')
    rect(x,147,3,20,'#d89964')
    rect(x,147,3,2,'#ffe8a0')
  }
  for(const y of [151,160]){
    rect(0,y,480,3,'#a4735c')
    rect(0,y,480,1,'#ffe0a1')
  }
  // Layered curved palm leaves with separated tips.
  function palm(x:number,y:number,s:number,mirror:number){
    for(let i=171;i>=y;i--){
      const t=(i-y)/(171-y)
      const xx=x+mirror*(Math.sin(t*3.14)*6-t*22)*s
      const w=(9+t*9)*s
      rect(xx,i,w,1,'#533e46')
      rect(xx+2,i,w-4,1,'#a86340')
      rect(xx+3,i,w*.36,1,'#e89e59')
      if(i%10===0)rect(xx-1,i,w+2,3,'#684043')
    }
    function leaf(dx:number,dy:number,bend:number,width:number,colors:string[]){
      const steps=Math.max(Math.abs(dx),Math.abs(dy))
      for(let j=0;j<steps;j++){
        const t=j/steps
        const xx=x+mirror*dx*t*s, yy=y+s*(dy*t-bend*4*t*(1-t))
        const h=Math.sin(Math.PI*t)**.66*width*s
        const slit=j%8===0 || j%8===1
        const size=Math.round(h*(slit?.53:1))
        rect(xx,yy,2,size+3,colors[0])
        rect(xx,yy,2,size,colors[1])
        rect(xx,yy,2,h*.32+1,colors[2])
        if(!slit&&j%5===0)line(c,xx,yy+h*.28,xx-3*mirror,yy+h*.73,colors[0])
      }
    }
    const deep=['#104753','#10705c','#35a953'], green=['#105653','#188656','#73c743'], lime=['#14715b','#44ac43','#bce342']
    leaf(-49,42,20,18,deep)
    leaf(29,51,16,14,deep)
    leaf(-67,1,20,22,green)
    leaf(70,22,17,17,green)
    leaf(51,-19,9,14,lime)
    leaf(21,-44,5,12,green)
    leaf(-21,-36,10,16,lime)
    leaf(-35,25,17,14,green)
    leaf(48,36,18,15,lime)
    for(const [a,b] of [[-2,12],[5,9],[9,15]]){
      dot(x+a*s,y+b*s,4,5,'#593b36')
      dot(x+a*s+1,y+b*s-2,2,2,'#b87637')
    }
  }
  palm(14,18,1,1)
  palm(459,31,.96,-1)
  for(const sign of [1,-1]){
    for(let i=0;i<115;i++){
      const rel=rnd(136),x=sign===1?rel:480-rel
      const y=127+Math.round(Math.sqrt(rel)*3.8)+rnd(13)
      const r=3+rnd(10)
      dot(x,y,r,r,'#126057')
      dot(x,y-3,r-1,r-2,'#259552')
      dot(x,y-r+1,r-3,2,'#7cc841')
    }
    for(let i=0;i<180;i++){
      const rel=rnd(180),x=sign===1?rel:480-rel
      const y=146+Math.round(Math.sqrt(rel)*1.9)+rnd(12)
      const color=['#288547','#58b241','#a0d73b','#e5ee62'][rnd(4)]
      line(c,x,y,x+rnd(9)-4,y-2-rnd(6),color,2)
      if(i%8===0) {
        dot(x,y,2,2,i%3?'#ff7949':'#fff7b9')
        rect(x,y,1,1,'#ffd345')
      }
    }
  }
  // Perspective markings on the green court.
  rect(0,172,480,80,'#247c6d')
  rect(0,174,480,78,'#399d77')
  for(let y=0;y<65;y++){
    const l=Math.round(40-y*.6)
    const inset=Math.round(9+y*.06)
    rect(l,y+3+174,480-2*l,1,'#ebffce')
    if(y<2 || y>62)continue
    rect(l+2,y+177,476-2*l,1,y<9||y>54?'#46bd83':'#5bd28c')
    for(let j=0;j<2;j++){
      const x=j?480-l-inset-2:l+inset
      rect(x,y+177,2,1,'#ebffce')
      const sx=Math.round(161-y*.21)
      rect(j?478-sx:sx,177+y,2,1,'#ebffce')
    }
  }
  rect(36,185,408,2,'#edffdb')
  rect(6,231,468,2,'#edffdb')
  rect(20,208,440,2,'#edffdb')
  rect(239,178,3,64,'#e5ffda')
  for(let i=0;i<280;i++)rect(rnd(480),174+rnd(77),rnd(4)+1,1,'#dcffad32')
  return c.canvas
}
