import * as T from "three";
import {canvas,TAU,vec} from "./graphics.js";
import {clamp,randomStream} from "./clubs.js";

// Eight original ornamental panels. Draw the sheet once, then use a single
// GPU texture per scene and each player's own pair of panel coordinates.
let sheet;
function designs(){
 return canvas(1024,1024,c=>{
   const rng=randomStream(35428);
   const pen=(width,opacity=1)=>{
     c.lineWidth=width;c.strokeStyle=`rgba(14,12,13,${opacity})`;c.fillStyle=c.strokeStyle;
     c.lineJoin="round";c.lineCap="round";
   };
   const circle=(x,y,r,fill=false)=>{
     c.beginPath();c.arc(x,y,r,0,TAU);if(fill)c.fill();else c.stroke();
   };
   const stroke=(a,b,x,y)=>{c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.stroke()};
   const rays=(x,y,r,count,off,accent)=>{
     c.save();c.translate(x,y);c.rotate(off);
     for(let j=0;j<count;j++){
       const strong=j%accent===0,len=r*(strong?1.04:.72+.17*rng());
       pen(strong?4:1.65,strong?.96:.71);
       stroke(0,-r*.61,0,-len);if(strong)circle(0,-len-4,2,true);
       c.rotate(TAU/count);
     }
     c.restore();
   };
   const star=(x,y,r,n,slant=0)=>{
     c.save();c.translate(x,y);c.rotate(slant);
     for(let i=0;i<n;i++){
       const s=r*(i%2?.64:1);
       pen(2,.96);
       c.beginPath();c.moveTo(0,-s);c.lineTo(-r*.161,-r*.161);c.lineTo(0,0);c.closePath();c.fill();
       c.beginPath();c.moveTo(0,-s);c.lineTo(r*.161,-r*.161);c.lineTo(0,0);c.stroke();
       c.rotate(TAU/n);
     }
     circle(0,0,4,true);
     c.restore();
   };
   const branch=(x,y,t,length,side)=>{
     c.save();c.translate(x,y);c.rotate(t);pen(2.8);
     c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(side*42,-length*.57,0,-length);c.stroke();
     for(let i=1;i<12;i++){
       const f=i/12;
       for(const k of [-1,1]){
         c.save();c.translate(84*side*f*(1-f),-length*f);c.rotate(.87*k);
         const s=(17+16*Math.sin(f*Math.PI))*(.78+rng()*.42);
         pen(1,.98);c.beginPath();c.moveTo(0,0);
         c.bezierCurveTo(-7,-8,-6,-s*.83,0,-s);c.quadraticCurveTo(8,-s*.55,0,0);c.fill();
         c.restore();
       }
     }
     c.restore();
   };
   const bloom=(x,y,r,n)=>{
     c.save();c.translate(x,y);
     for(let layer=4;layer>0;layer--){
       const L=r*layer/4;
       c.rotate(.47);
       for(let i=0;i<n;i++){
         c.rotate(TAU/n);pen(3.7,.93);
         c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-.64*L,-.65*L,-.34*L,-.76*L,0,-L);
         c.bezierCurveTo(.32*L,-.75*L,.58*L,-.56*L,0,0);
         c.save();c.globalCompositeOperation="destination-out";c.fill();c.restore();c.stroke();
         for(let j=0;j<6;j++){pen(1.6,.54);stroke(0,-.53*L,(j-3)*L*.068,-L*(.72+.17*rng()))}
       }
     }
     circle(0,0,6,true);c.restore();
   };
   for(let tile=0;tile<8;tile++){
     c.save();c.translate(tile%4*256,Math.floor(tile/4)*512);c.beginPath();c.rect(4,6,248,500);c.clip();
     if(tile===0||tile===4){
       const y=tile===0?132:326;
       rays(122,y,105,56,0,7);pen(2.5);circle(122,y,71);circle(122,y,65);
       pen(6,.69);circle(122,y,56);star(122,y,89,8,-.34);
       if(tile===0){
         branch(50,305,-.55,140,-1);branch(192,303,.52,134,1);pen(2);stroke(122,233,122,412);
         for(let i=0;i<4;i++)star(122,268+42*i,19-i*2,4,.19);
       }
     }
     if(tile===1||tile===5){
       for(const k of [-1,1])branch(126+19*k,264,k*.29,167,k);
       bloom(125,97,76,8);bloom(128,200,43,6);
       if(tile===1){branch(89,455,-.31,170,-1);bloom(162,316,79,5)}
     }
     if(tile===2||tile===6){
       const y=tile===6?79:294;
       pen(8);circle(128,y+39,29,true);rays(128,y+39,67,24,.17,3);
       for(let r=0;r<22;r++){
         pen(r===0?5:1+rng()*2,.86-r*.018);
         c.beginPath();c.moveTo(15,y+84+r*2.7);
         for(let k=0;k<13;k++)c.lineTo(17+k*19,y+69+Math.cos(k*1.64)*14+r*2.74+rng()*14);
         c.stroke();
       }
       if(tile===2)for(const k of [211,227]){pen(k===211?9:3);stroke(7,k,249,k)}
       if(tile===6)for(let i=0;i<21;i++)star(37+rng()*184,243+rng()*201,4+rng()*10,4,rng()*.7);
     }
     if(tile===3||tile===7){
       const y=tile===3?114:339;
       for(let j=0;j<5;j++){
         pen(j%2?2:4,.93);circle(126,y,24+14*j);
       }
       star(126,y,108,12,.09);
       for(let i=0;i<52;i++){
         const a=TAU*i/52;
         pen(1,.87);circle(126+74*Math.cos(a),y+74*Math.sin(a),2.8,true);
       }
       for(const k of [226,233,248]){pen(k===233?6:2);stroke(2,k,254,k)}
       if(tile===3){branch(168,465,.39,182,1);branch(144,467,-.44,169,-1);star(151,331,37,6,.1)}
     }
     c.restore();
   }
 });
}
export function markings(){
 sheet??=designs();
 const tex=new T.CanvasTexture(sheet);
 tex.anisotropy=2;tex.flipY=false;
 return tex;
}
export function inkStyle(slot){
 const rng=randomStream(8402+slot*81307);
 const id=()=>Math.floor(rng()*8);
 const right=rng()<.47?id():-1;
 const left=rng()<(right>=0?.35:.4)?id():-1;
 return [left,right,.64+.29*rng()];
}

// Express both upper arm and forearm in a continuous cylindrical chart in the
// rest pose. Interpolate radial vectors, not angles, through the seam.
export function armChart(coords,bones){
 const [s,e,w]=bones;
 const U=e.clone().sub(s),V=w.clone().sub(e),l=U.length(),m=V.length();
 U.normalize();V.normalize();
 const normal=U.clone().add(V).normalize(),rad=vec(),at=vec(),axis=vec(),out=vec(),front=vec();
 const raw=new Float32Array(coords.length);
 for(let j=0;j<coords.length;j+=3){
   at.fromArray(coords,j);at.x=Math.abs(at.x);rad.copy(at).sub(e);
   const plane=rad.dot(normal);
   const a=clamp((plane+.046)/.092);
   axis.lerpVectors(U,V,a*a*(3-2*a)).normalize();
   out.set(-axis.y,axis.x,0).normalize();front.crossVectors(axis,out);
   const h=clamp((rad.dot(axis)+l-.003)/(l+m),-.44,1.26);
   raw[j]=h;raw[j+1]=rad.dot(out);raw[j+2]=rad.dot(front);
 }
 return raw;
}
