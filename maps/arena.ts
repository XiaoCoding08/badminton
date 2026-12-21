import {box,line,oval,surface,type Ctx} from '../client/pixels'

// Artwork stays on the game's 480 × 252 pixel grid.
function rings(c:Ctx,x:number,y:number,r:number,color:string){
  const gap=Math.round(1.25*r)
  for(const [dx,dy] of [[-2*gap,0],[0,0],[2*gap,0],[-gap,r],[gap,r]]){
    for(let j=-r-1;j<=r+1;j++)for(let i=-r-1;i<=r+1;i++){
      if(Math.abs(Math.hypot(i,j)-r)<(r>4?.95:.55))box(c,x+dx+i,y+dy+j,1,1,color)
    }
  }
}

function flag(c:Ctx,x:number,y:number,n:number){
  const rect=(a:number,b:number,w:number,h:number,col:string)=>box(c,x+a,y+b,w,h,col)
  const white='#c8def2',red='#dc4458',blue='#2e65ac',gold='#ffbe45'
  rect(-1,-1,20,14,'#172556')
  rect(0,0,18,11,white)
  if(n===0){
    rect(0,0,18,11,red)
    rect(2,2,3,3,gold)
    for(const [a,b] of [[6,1],[7,3],[7,5],[6,7]])rect(a,b,1,1,gold)
  }else if(n===1){
    rect(0,0,6,11,blue);rect(12,0,6,11,red)
  }else if(n===2){
    rect(0,0,18,11,'#229877')
    for(let i=-4;i<=4;i++)rect(2+Math.abs(i)*1.5,5+i,14-3*Math.abs(i),1,gold)
    oval(c,x+9,y+5,2,2,blue)
  }else if(n===3){
    oval(c,x+9,y+5,3,3,red)
  }else if(n===4){
    rect(0,0,18,4,'#142452');rect(0,4,18,4,red);rect(0,8,18,3,gold)
  }else if(n===5){
    rect(0,0,18,6,red)
  }else if(n===6){
    rect(0,0,18,11,blue);rect(5,0,3,11,gold);rect(0,4,18,3,gold)
  }else{
    rect(0,0,18,4,'#e28d42');rect(0,7,18,4,'#37956e')
    rect(8,4,2,3,blue)
  }
  rect(12,0,5,11,'#0b20542a');rect(0,10,18,1,'#060d3455')
}

export function arena(){
  const c=surface(480,252)
  let seed=42
  const random=(n:number)=>Math.floor((seed=seed*16807%2147483647)*n/2147483647)
  const rect=(x:number,y:number,w:number,h:number,color:string)=>box(c,x,y,w,h,color)
  function gradient(top:number,bottom:number,a:string,b:string){
    const g=c.createLinearGradient(0,top,0,bottom)
    g.addColorStop(0,a);g.addColorStop(1,b)
    c.fillStyle=g;c.fillRect(0,top,480,bottom-top)
  }
  gradient(0,172,'#09163b','#294582')
  // Suspended roof frame and the upper bowl.
  const bow=(x:number)=>Math.round(((x-240)/240)**2*17)
  for(let x=-50;x<540;x+=35){
    const u=240+(x-240)*.78
    line(c,x,0,u,52,'#344b79',3)
    line(c,x,0,u,52,'#122448',2)
  }
  for(let x=0;x<480;x++){
    const d=bow(x)
    rect(x,21-d,1,13,'#13204c')
    rect(x,21-d,1,2,'#435d89')
    rect(x,31-d,1,1,'#5683ac')
    rect(x,34-d,1,5,'#070f35')
    rect(x,39-d,1,1,'#308cda')
    rect(x,41-d,1,2,'#1347a7')
  }
  for(let x=0;x<480;x+=16){
    line(c,x,30-bow(x),x+8,23-bow(x+8),'#324e7c')
    line(c,x+8,23-bow(x+8),x+16,30-bow(x+16),'#324e7c')
  }
  // Colored spectator silhouettes sit in shadow, behind the shuttle path.
  const shirts=['#4c6c9d','#8b4d71','#615598','#325885','#287b9c','#917151','#294d83','#314579']
  function stands(y:number,rows:number,step:number,curve:number){
    for(let row=0;row<rows;row++){
      for(let x=-4+random(step);x<484;x+=step){
        const py=y+row*step-Math.round(bow(x)*curve)
        const aisle=Math.abs((x+6)%80-40)<5
        if(aisle){
          rect(x,py,step,step,'#162b57');rect(x,py+1,step,1,'#365780')
          continue
        }
        rect(x,py,step,step,'#122755')
        const dy=py+random(3)-1,shirt=shirts[random(shirts.length)]
        rect(x,dy+1,step-1,step-2,shirt)
        rect(x,dy+2,1,step-3,'#1724496b')
        rect(x+1,dy-2,step-3,3,['#90657a','#9a797b','#6e5974'][random(3)])
        rect(x+1,dy-3,step-3,2,'#162143')
        if(random(9)===1)rect(x-1,dy-1,1,4,shirt)
      }
    }
  }
  stands(73,5,4,.85)
  for(let x=0;x<480;x++){
    const d=Math.round(bow(x)*.8)
    rect(x,91-d,1,14,'#0d1c42')
    rect(x,92-d,1,1,'#598bbe')
    rect(x,94-d,1,6,'#244c9a')
    rect(x,99-d,1,1,'#19a4e2')
    if(x%8<4)rect(x,96-d,1,1,'#5faaf3')
  }
  stands(108,6,6,.55)
  stands(145,2,7,.3)
  // Royal-blue center banner and international flag rows.
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const x=240+side*(84+i*39)
      const y=46-bow(x)
      rect(x-10,y-7,1,13,'#677ea0');rect(x+9,y-7,1,13,'#677ea0')
      flag(c,x-9,y,side<0?3-i:4+i)
    }
  }
  rect(200,40,80,50,'#142552')
  rect(202,40,76,48,'#213f8a')
  rect(204,40,72,46,'#183478')
  rect(204,85,72,1,'#3191cf')
  for(const x of [207,270])rect(x,40,3,45,'#294b92')
  rings(c,240,60,7,'#96bfdf')
  // Pools of light from roof-mounted lamps.
  for(const side of [-1,1])for(const [dist,y,count] of [[197,12,9],[118,17,7],[56,10,4]]){
    const x=240+side*dist
    const glow=c.createRadialGradient(x,y,2,x,y,54)
    glow.addColorStop(0,'#abedff99');glow.addColorStop(.42,'#4494ff38');glow.addColorStop(1,'#3172ff00')
    c.fillStyle=glow;c.fillRect(x-54,y-54,108,108)
    for(let j=0;j<150-y;j++){
      const width=count*4+j*.51
      const alpha=(1-j/(150-y))*.16
      c.globalAlpha=alpha
      rect(x-side*j*.40-width/2,y+j,width,1,'#88daff')
    }
    c.globalAlpha=1
    const start=x-count*3
    rect(start-2,y-2,count*6+3,12,'#0a2151')
    for(let i=0;i<count;i++)for(const j of [0,5]){
      rect(start+i*6,y+j,5,4,'#65d7ff')
      rect(start+i*6,y+j,4,3,'#f9ffff')
    }
    rect(start-2,y+10,count*6+3,1,'#3d78c7')
  }
  // Courtside LED boards with the five colors repeated at either end.
  rect(0,152,480,26,'#07173f')
  rect(0,153,480,2,'#5996cd')
  gradient(156,175,'#2545ae','#1a3488')
  for(const side of [-1,1]){
    for(let n=0;n<5;n++){
      const col=['#45cffe','#ffcf42','#17234c','#32dfae','#ff5968'][n]
      for(let i=0;i<18;i++){
        rect(240+side*(168+n*11+i*.7),156+i,9,1,col)
        rect(240+side*(31+n*9+i*.7),156+i,6,1,col)
      }
    }
    rings(c,240+side*126,163,4,'#7da4da')
  }
  rect(0,175,480,2,'#091e57')
  gradient(177,252,'#1753b5','#3075d7')
  for(let i=0;i<600;i++)rect(random(480),178+random(74),1+random(7),1,'#6cd7ff20')
  // Court lines share the beach's projection and the same playable surface.
  for(let i=0;i<65;i++){
    const y=i+179, l=Math.round(42-i*.55)
    rect(l-2,y,484-l*2,1,'#0b447b')
    rect(l,y,480-l*2,1,'#e1fff6')
    if(i<2||i>62)continue
    rect(l+2,y,476-l*2,1,i<9||i>54?'#07987f':'#12ad8b')
    for(const x of [l+9+Math.round(i*.07),Math.round(161-i*.21)]){
      rect(x,y,2,1,'#d8ffed');rect(478-x,y,2,1,'#d8ffed')
    }
  }
  for(const [x,y] of [[37,187],[26,208],[12,233]])rect(x,y,480-2*x,2,'#defff2')
  rect(239,180,3,63,'#e0fff5')
  for(let i=0;i<330;i++)rect(44+random(389),181+random(60),random(5)+1,1,'#adffde24')
  return c.canvas
}
