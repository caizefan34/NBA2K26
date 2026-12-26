import {sheet,TAU,poly,disk,grad,line,grain,random,mix,smooth} from "./tools.js";
export function jersey(){
 const c=sheet(538,682,2),r=random(4471);
 const path=new Path2D("M141 14L197 5 Q214 51 267 50Q320 51 341 5L401 14L456 40C444 139 470 220 501 242L515 381 499 515 519 638 485 654Q274 689 37 649L18 634 35 493 25 298 37 242Q94 194 80 38Z");
 c.fillStyle="#151637";c.fill(path);
 c.fillStyle=grad(c,90,158,466,173,"#6a6d90","#e9dacc","#b6b3b0","#867e7f","#4c3943");
 c.beginPath();c.moveTo(144,15);c.quadraticCurveTo(271,48,402,15);c.lineTo(377,96);c.lineTo(130,96);c.fill();
 c.save();c.clip(path);
 c.fillStyle=grad(c,10,0,548,562,"#fff","#fef9e9","#e1e2e8","#909299","#7a7d86");c.fillRect(0,0,538,682);
 c.fillStyle="#ece4bb";
 c.fillRect(259,76,19,28);c.fillStyle="#1a1a32";c.fillRect(263,79,11,22);
 for(const [w,ink] of [[27,"#081a38"],[17,"#ea3a20"],[9,"#061c3d"]]){
   c.strokeStyle=ink;c.lineWidth=w;c.beginPath();c.moveTo(185,-7);c.bezierCurveTo(199,88,337,88,353,-7);c.stroke();
 }
 for(const k of [0,1]){
  c.save();if(k){c.translate(538,0);c.scale(-1,1)}
  for(const [w,ink] of [[41,"#071f49"],[29,"#f14125"],[16,"#101633"]]){
   c.strokeStyle=ink;c.lineWidth=w;c.beginPath();c.moveTo(78,16);c.bezierCurveTo(86,97,70,240,6,249);c.stroke();
  }
  poly(c,[29,232,70,225,54,430,76,677,0,675,0,250],"#141b3e");
  poly(c,[49,241,55,240,39,407,60,654,48,654,33,408],"#fb4b26");
  c.restore();
 }
 c.fillStyle="#161d33";c.textAlign="center";
 const word="COURTLINE";c.font="55px ClType";
 for(let k=0;k<word.length;k++){
  const a=(k-4)*.098;
  c.save();c.translate(269,446);c.rotate(a);c.fillText(word[k],0,-265);c.restore();
 }
 c.strokeStyle="#ad2c21";c.lineWidth=10;c.lineJoin="round";c.font="297px ClType";c.strokeText("27",268,490);
 c.strokeStyle="#fbf5de";c.lineWidth=5;c.strokeText("27",268,490);c.fillText("27",268,490);
 c.fillStyle="#182741";c.fillRect(375,600,72,34);
 c.font="20px ClType";c.fillStyle="#f5ecdb";c.fillText("CL  /  27",411,627);
 c.lineWidth=1.8;c.strokeStyle="#18183090";
 for(let h of [636,641]){c.beginPath();c.moveTo(10,h);c.quadraticCurveTo(270,h+36,524,h);c.stroke()}
 const folds=[[36,256,250,586,68],[133,22,88,399,39],[185,20,174,206,24],[431,18,362,306,32],[460,201,290,577,69],
  [485,268,276,332,32],[455,657,357,331,56],[102,669,159,424,57],[42,495,222,596,58],[179,683,279,472,73],[532,589,189,525,53]];
 for(const [x,y,u,v,w] of folds){
   c.save();const h=Math.hypot(u-x,v-y);c.translate(x,y);c.rotate(Math.atan2(x-u,v-y));
   const g=grad(c,-w,0,w,0,"#1a235400","#232c5830","#0e143282","#fff9cc29","#ffffff00");
   for(let i=0;i<h;i++){
     c.save();c.scale(1.1-.96*i/h,1);
     c.globalAlpha=1-smooth(h*.2,h,i);
     c.fillStyle=g;c.fillRect(-w,i,w*2,1.08);c.restore();
   }
   c.restore();
 }
 c.fillStyle="#1a254234";
 for(let i=0;i<195;i++)for(let j=0;j<117;j++){
   const x=j*4.7+(i%2)*2.35+Math.sin(i*.13)*.5,y=i*3.8+.001*(x-267)**2*(i/165)*.26;
   disk(c,x,y,.77,1.12,"rgba(13,20,48,"+(.14+r()*.14)+")");
 }
 c.fillStyle=grad(c,0,115,535,87,"#4a336c99","#a5adce00","#e7eaff00","#08204a29","#2316539c");c.fillRect(0,0,538,700);
 c.restore();
 // Displace the original cloth coordinates by a few folds and seam ripples.
 const im=c.getImageData(0,0,1076,1364),out=c.createImageData(1076,1364);
 for(let y=0;y<1364;y++)for(let x=0;x<1076;x++){
   const u=Math.round(x+Math.sin(y*.028+x*.008)*2.4+y*.004*Math.sin(y*.068-x*.004));
   const v=Math.round(y+Math.cos(x*.023+y*.007)*5.3+y*.005*Math.sin(x*.05-y*.006)+Math.sin(x*.008+y*.002)*8);
   if(u>=0&&u<1076&&v>=0&&v<1364){
     const dst=4*(1076*y+x),src=4*(1076*v+u);
     for(let k=0;k<4;k++)out.data[dst+k]=im.data[src+k];
   }
 }
 c.putImageData(out,0,0);grain(c,11,889);
 return c.canvas;
}

export function rim(){
 const c=sheet(720,712,1.5),r=random(607);
 const cx=354,cy=200,rx=282,ry=99;
 // A foreshortened glass backboard, braces, bolts, rim and hand-braided diamond net.
 poly(c,[135,10,704,10,704,258,121,109],grad(c,153,40,620,102,"#bba8bd48","#adcaf186","#cedfff43"));
 for(const w of [24,18]){
   for(const [x,y,u,v] of [[131,9,125,110],[124,111,707,257],[697,255,697,12]]){
     line(c,x,y,u,v,w>20?"#232343":"#e1efff",w)
   }
 }
 line(c,337,6,337,92,"#f7f6fd",16);line(c,329,91,668,167,"#f7f6fd",17);line(c,667,178,667,5,"#f7f6fd",17);
 poly(c,[411,91,557,120,530,173,344,134],"#772324");
 poly(c,[412,79,563,113,525,152,336,116],grad(c,350,130,565,91,"#ff6431","#ed411a","#a9210b"));
 for(let j=0;j<5;j++)disk(c,431+j*23,100+j*5,6,4,"#531211");
 function edge(front){
   const g=grad(c,40,100,640,241,"#c42c12","#ff6b32","#e33b12","#ff752b","#b8180a");
   for(const [width,color,lift] of [[26,"#6d170e",4],[22,g,0],[4,"#ffb15e",-6],[2,"#eb561b",4]]){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.ellipse(cx,cy+lift,rx,ry,0,front?0:Math.PI,front?Math.PI:TAU);c.stroke();
   }
 }
 edge(false);
 const count=14;
 const point=(row,j)=>{
   const t=TAU*(j+(row%2)*.5+.19)/count;
   const radius=[279,271,211,187,169,156,149,154,161][row];
   const z=Math.sin(t);
   const y=[8,59,147,207,264,318,369,424,481][row];
   return [cx+Math.cos(t)*radius-34*(row/8)**2+Math.sin(j+row)*1.4,cy+y+z*(ry*(1-row/9)),z];
 };
 const cords=[];
 for(let row=0;row<8;row++){
   for(let j=0;j<count;j++){
    const p=point(row,j);
    if(!row){
     const [x,y]=p;
     line(c,x,y-3,x,y+24,"#c43013",9);
     disk(c,x,y+18,7,8,"#e54413");
    }
    for(let dir=0;dir<2;dir++){
     const q=point(row+1,j+(row%2)-dir);
     cords.push({p,q,row,z:p[2]+q[2]});
    }
   }
 }
 cords.sort((a,b)=>a.z-b.z);
 c.lineCap="round";
 for(const rope of cords){
   const {p:[x,y],q:[u,v],z}=rope;
   const bright=z>-.2;
   line(c,x+1,y+3,u+1,v+3,"#101333a6",8);
   line(c,x,y,u,v,bright?"#a5afc1":"#6a7695",bright?7.5:6);
   line(c,x-1,y-1,u-1,v-1,bright?"#f6fbff":"#b9c8dc",bright?4.6:3.2);
   const n=Math.hypot(u-x,v-y)/5;
   for(let j=0;j<n;j++){
    const a=(j+r()*.2)/n,s=mix(x,u,a),t=mix(y,v,a);
    line(c,s-2.3,t+2,s+2.3,t-1.5,bright?"#485c806b":"#1e244550",1.25);
   }
   disk(c,u,v,5.6,6.7,bright?"#e6eefc":"#afb9ce");
 }
 edge(true);
 grain(c,9,322);return c.canvas;
}
