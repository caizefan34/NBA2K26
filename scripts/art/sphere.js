import {sat,smooth,random,sheet,TAU} from './tools.js';

// Two independent materials on a regulation eight-panel shape. Grooves are evaluated
// in rotated ball coordinates. The leather normal comes from an irregular hex packing.
const length=Math.hypot;
const mod=(n,d)=>((n%d)+d)%d;
const dot=(x,y,z,A,B,C)=>sat(x*A+y*B+z*C);
const bell=(x,w)=>Math.exp(-x*x/(w*w));
function seams(x,y,z,gold){
 const a=(x*.925-y*.38),b=x*.38+y*.925;
 const u=a*.948+z*.318,w=z*.948-a*.318;
 const v=b*.909-w*.418,t=b*.418+w*.909;
 return Math.min(Math.abs(u),Math.abs(v),Math.abs(Math.abs(v)-.73+.31*u*u+.21*t)*.9);
}
export function orb(size=1120,gold=false){
 const c=sheet(size,size),r=random(22932),m=Math.round(size/2)-2;
 const image=c.createImageData(size,size),data=image.data;
 const tex=Array.from({length:4500},()=>r()-.5);
 const dx=.0017;
 const half=(x,y,z)=>{const d=length(x,y,z);return [x/d,y/d,z/d]};
 const dirs=[[-.62,.72,.29],[.35,.79,-.55],[-.77,.05,-.63],[.91,.27,-.31],[.43,-.53,.73]];
 const hdirs=dirs.map(([x,y,z])=>half(x,y,z+1));
 // A bent softbox and dark camera flag reflected in the gold.
 const reflection=(x,y,z)=>{
   const angle=Math.atan2(x,z),w=Math.abs(y);
   return .09+.17*(1+y)+1.6*bell(y-.61,.29)*(.22+bell(angle+.5,.82))
    +2.9*bell(y+.34,.037)*(.35+.65*Math.sin(angle*6)**2)
    +1.27*bell(y+.65,.12)
    +2.3*(1-smooth(.32,.35,Math.abs(angle+1.17)))*smooth(-.36,-.32,y)
    +.9*bell(angle+2.61,.37)+1.58*bell(angle-1.82,.21)
    +1.1*bell(angle+1.84,.053)+2.1*bell(angle-.75,.055)
    -.19*(1-smooth(.38,.42,Math.abs(angle-.05)))*(1-w);
 };
 for(let row=0;row<size;row++)for(let col=0;col<size;col++){
   const x=(col+.5-size/2)/m,y=-(row+.5-size/2)/m;
   const z2=1-x*x-y*y;if(z2<-.002)continue;
   const z=Math.sqrt(Math.max(0,z2)),d=seams(x,y,z,gold);
   const groove=1-smooth(.012,.033,d),rubber=1-smooth(.011,.014,d);
   let nX=x,nY=y,nZ=z;
   if(groove>0){
     const k=(gold?.22:.56)*bell(d-.02,.009)/dx;
     nX-=(seams(x+dx,y,z,gold)-d)*k;
     nY-=(seams(x,y+dx,z,gold)-d)*k;
     nZ-=(seams(x,y,z+dx,gold)-d)*k;
   }
   let light=1;
   if(!gold&&rubber<1){
     const v=Math.asin(y)*67,w=Math.round(v),f=v-w;
     const s=Math.cos(Math.asin(y)),fr=Math.round(57*Math.PI*2*s)/TAU;
     const u=Math.atan2(x,z)*fr+(w%2)*.5,p=Math.round(u);
     const id=mod(1387*w+p,tex.length);
     const du=u-p+tex[id]*.21,dv=f*.86+tex[(id+100)%tex.length]*.13;
     const R=Math.sqrt(du*du+dv*dv);
     const pebble=(.47+tex[(id+1784)%tex.length]*.06);
     const k=(.19+.54*bell(R-pebble+.105,.082))*smooth(pebble,pebble-.08,R)*(1-groove);
     nX+=k*(du*z-dv*x*y)/Math.max(.1,s);nY+=k*dv*s;
     nZ+=k*(-du*x-dv*z*y)/Math.max(.1,s);
     light=(.81+.2*smooth(pebble,pebble-.12,R))*(1+tex[id]*.16);
   }
   const n=length(nX,nY,nZ);nX/=n;nY/=n;nZ/=n;
   const refl=1-sat(nZ),occlusion=1-.58*groove;
   const grain=(r()+r()-1)*(gold?4:11);
   let R,G,B;
   if(gold){
     const power=Math.max(.03,reflection(2*nX*nZ,2*nY*nZ,2*nZ*nZ-1))*(1-.88*groove);
     const edge=dot(nX,nY,nZ,-.34,.6,.72)**7;
     const tone=v=>255*(1-Math.exp(-power*v));
     R=tone(2.03)+edge*96;G=tone(.93)+edge*131;B=tone(.21)+edge*155;
   }else{
     const dot1=dot(nX,nY,nZ,...dirs[0]),dot2=dot(nX,nY,nZ,...dirs[1]);
     const warm=dot(nX,nY,nZ,...dirs[2]),cool=dot(nX,nY,nZ,...dirs[3]);
     const floor=dot(nX,nY,nZ,...dirs[4]);
     const a=(.048+.9*dot1+.2*floor+dot2)*occlusion*light*(1-.97*rubber);
     const spec=(47*dot(nX,nY,nZ,...hdirs[0])**34+154*dot(nX,nY,nZ,...hdirs[1])**42
        +27*dot(nX,nY,nZ,...hdirs[4])**45)*(1-.67*groove);
     const sheen=spec+refl**4*71+2;
     R=6+222*a+sheen+warm*200+cool*95+9*rubber*dot1;
     G=5+77*a+sheen*.84+warm*81+cool*160+7*rubber*dot1;
     B=6+18*a+sheen*.75+warm*58+cool*241+8*rubber*dot1+dot2*86;
   }
   const i=(row*size+col)*4;
   data[i]=R+grain;data[i+1]=G+grain;data[i+2]=B+grain;
   data[i+3]=255*sat(.5+z2*m*.5);
 }
 c.putImageData(image,0,0);
 return c.canvas;
}

export function hardware(){
 const c=sheet(540,740,1.5),r=random(103),cx=270;
 // Profile of a fluted, solid-metal pedestal with hard steps at both ends.
 const keys=[[307,48],[323,60],[326,73],[330,74],[339,74],[342,61],[354,61],
  [359,77],[363,78],[370,60],[404,48],[479,42],[522,51],[570,73],[615,113],
  [622,119],[625,119],[628,108],[634,107],[638,129],[647,130],[652,127],[661,141],
  [668,147],[705,155],[711,158],[719,158],[722,151]];
 const tint=(q,f)=>Math.round(255*(1-Math.exp(-Math.max(q,0)*f)));
 for(let y=308;y<=722;y++){
   const i=keys.findIndex(([h])=>h>=y),[y1,r1]=keys[i-1],[y2,r2]=keys[i];
   const R=r1+(r2-r1)*(y-y1)/(y2-y1),s=(r2-r1)/(y2-y1);
   for(let x=0;x<=2*R;x++){
     const u=x/R-1,v=Math.asin(u),base=y>652&&y<710;
     const stripe=bell(v+.72,.15)+.6*bell(v+.16,.036)+bell(v-.43,.18)
       +1.7*bell(v-1.21,.19)+1.66*bell(v+1.13,.036);
     const ridge=y>370&&y<616?.31*Math.cos(v*28):0;
     const q=Math.max(.018,.12+stripe*1.38+ridge+.06*Math.sin(29*v+3)
       +Math.sin(s*2)*.32+r()*.035)*(y<328?.38:1);
     const [a,b,d]=base?[11+q*29,12+q*30,19+q*32]:[tint(q,2.3),tint(q,1.24),tint(q,.29)];
     c.fillStyle=`rgb(${a},${b},${d})`;c.fillRect(cx-R+x,y,1.2,1.2)
   }
 }
 c.fillStyle="#f5d171";c.font="28px ClType";c.textAlign="center";c.fillText("COURTLINE   /   27",cx,698);
 c.drawImage(orb(780,true),99,7,342,342);
 for(const dir of [-1,1]){
   c.save();c.translate(cx,0);c.scale(dir,1);
   const g=c.createLinearGradient(0,370,196,462);
   ["#21110d","#95521f","#ffe89b","#f9ca52","#a05f1d","#fff4b4","#52310d"].forEach((v,i)=>g.addColorStop(i/6,v));
   c.fillStyle=g;c.strokeStyle="#ffefbb";c.lineWidth=1.4;
   c.beginPath();c.moveTo(32,552);c.bezierCurveTo(83,363,197,367,192,161);
   c.lineTo(220,220);c.bezierCurveTo(210,383,129,386,52,552);c.closePath();c.fill();c.stroke();
   c.restore();
 }
 return c.canvas;
}
