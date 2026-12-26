import {PI,TAU} from "./graphics.js";
import {randomStream} from "./clubs.js";
import {FT} from "./court.js";

// Staggered clear maple, cross-grain slats, five-foot square blocks and a
// continuous herringbone. Keep hue changes correlated along a single board.
const dyes={
  maple:[224,192,144],birch:[228,201,160],silver:[169,168,172],parquet:[196,144,86],
  herringbone:[144,133,124],honey:[213,167,109],cross:[220,174,130],lattice:[224,191,145]
};
export function parquet(c,t,quick){
  const dye=dyes[t.wood],seed=t.id.charCodeAt(0)*613+t.id.charCodeAt(2)*17;
  const rand=randomStream(seed),grain=randomStream(seed+363);
  const grey=t.wood==="herringbone"||t.wood==="silver";
  const blocks=t.wood==="parquet"||t.wood==="lattice";
  const tint=d=>`rgb(${dye[0]+d},${dye[1]+d*1.12},${dye[2]+d*1.23})`;
  c.fillStyle=tint(-3);c.fillRect(-18,-9,36,18);
  function strip(x,y,size,h,offset=0){
    const d=(rand()-.5)*(blocks?25:grey?10:18)+offset;
    c.fillStyle=tint(d);c.fillRect(x,y,size+.005,h+.003);
    if(quick)return;
    c.lineWidth=.006;
    c.strokeStyle=grey?"#14141525":"#63350c38";c.strokeRect(x,y,size,h);
    c.fillStyle="#fff8e12b";c.fillRect(x,y,size,.008);
    for(let k=0;k<6;k++){
      const a=y+grain()*h,b=a+(grain()-.5)*.034;
      c.strokeStyle=grain()>.4?(grey?"#322e2810":"#70380b17"):"#fff7dd3e";
      c.lineWidth=.003+grain()*.009;
      c.beginPath();c.moveTo(x,a);c.bezierCurveTo(x+size*.36,b-.012,x+size*.76,b+.011,x+size,a);c.stroke();
    }
    if(grain()>.88){
      const mx=x+size*.4,my=y+h*.51;
      c.strokeStyle="#754c251b";c.lineWidth=.006;
      for(let k=1;k<=3;k++){
        c.beginPath();c.ellipse(mx,my,k*.117,k*.019,0,0,TAU);c.stroke();
      }
    }
  }
  c.save();
  if(blocks){
    const size=t.wood==="lattice"?4*FT:5*FT;
    const nx=Math.ceil(18/size),ny=Math.ceil(9/size);
    for(let i=-nx;i<nx;i++)for(let j=-ny;j<ny;j++){
      c.save();c.translate((i+.5)*size,(j+.5)*size);
      if((i+j)%2)c.rotate(PI/2);
      const offset=(rand()-.5)*15+((i+j)%2?-4:4),n=t.wood==="lattice"?4:9;
      for(let k=0;k<n;k++)strip(-size/2,(k/n-.5)*size,size,size/n,offset);
      c.strokeStyle=t.wood==="lattice"?"#77442c70":"#5f320f61";
      c.lineWidth=t.wood==="lattice"?.019:.009;
      c.strokeRect(-size/2,-size/2,size,size);
      if(t.wood==="lattice")for(let k=1;k<n;k++){
        c.fillStyle="#77442c5c";c.fillRect(-size/2,(k/n-.5)*size,size,.015);
      }
      c.restore();
    }
  }else if(t.wood==="herringbone"){
    // A pair of perpendicular strips fills each 2*length x width unit
    // in a shear lattice. Rotate the parquet so the chevrons point up.
    const h=.142,n=8,len=n*h;
    c.rotate(-PI/4);
    for(let i=-18;i<=18;i++)for(let j=-112;j<=112;j++){
      const x=i*len+j*h,y=i*len-j*h;
      if(Math.abs(x+y)>26+2*len||Math.abs(y-x)>13+2*len)continue;
      strip(x,y,len,h,3);
      c.save();c.translate(x+len+h,y);c.rotate(PI/2);
      strip(0,0,len,h,-3);c.restore();
    }
  }else{
    const cross=t.wood==="cross";
    if(cross)c.rotate(PI/2);
    const h=cross?.128:.119,count=Math.ceil((cross?18:9)/h),end=cross?9:18;
    for(let i=-count;i<count;i++)for(let x=-end-rand()*3.4;x<end;){
      const size=1.11+rand()*2.92;
      strip(x,i*h,size,h);x+=size;
    }
  }
  c.restore();
}
export function scuffs(c){
  const rand=randomStream(3177);
  c.lineWidth=.005;
  for(let i=0;i<1350;i++){
    c.strokeStyle=i%3?"#4833211e":"#ffffee46";
    const a=rand()*TAU;
    c.beginPath();c.arc(rand()*28-14,rand()*15-7.5,.03+rand()*.18,a,a+.42+rand()*.65);c.stroke();
  }
}
