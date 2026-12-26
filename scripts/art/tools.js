// Shared drawing primitives. The coordinate system of each layer is independent of export scale.
export const TAU=Math.PI*2, sat=x=>Math.max(0,Math.min(1,x));
export const mix=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,t)=>{const f=sat((t-a)/(b-a));return f*f*(3-2*f)};
export function random(seed){
 let s=seed;return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296};
}
export function sheet(w,h,scale=1){
 const canvas=document.createElement("canvas");canvas.width=w*scale;canvas.height=h*scale;
 const c=canvas.getContext("2d",{willReadFrequently:true});
 c.scale(scale,scale);return c;
}
export function line(c,x,y,u,v,ink,width=1){
 c.strokeStyle=ink;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
export function poly(c,xy,ink){
 c.beginPath();for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
 c.closePath();c.fillStyle=ink;c.fill();
}
export function grad(c,x,y,u,v,...colors){
 const g=c.createLinearGradient(x,y,u,v);
 colors.forEach((p,i)=>Array.isArray(p)?g.addColorStop(...p):g.addColorStop(i/(colors.length-1),p));return g;
}
export function disk(c,x,y,w,h,ink){
 c.fillStyle=ink;c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);c.fill()
}
export function glow(c,x,y,w,h,rgb,a=1){
 c.save();c.translate(x,y);c.scale(w,h);
 const g=c.createRadialGradient(0,0,.0001,0,0,1);
 for(const [d,k] of [[0,1],[.05,.91],[.19,.55],[.37,.28],[.69,.069],[1,0]])
  g.addColorStop(d,`rgba(${rgb},${a*k})`);
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
export function grain(c,amount,seed){
 const {width:w,height:h}=c.canvas,r=random(seed);
 const im=c.getImageData(0,0,w,h),p=im.data;
 for(let i=0;i<p.length;i+=4){
  if(!p[i+3])continue;
  let v=(r()+r()-1)*amount;
  p[i]+=v;p[i+1]+=v;p[i+2]+=v;
 }
 c.putImageData(im,0,0);
}
