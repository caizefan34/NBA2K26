import {sheet,TAU,line,disk,poly,grad,grain,glow,smooth,sat,mix,random} from "./tools.js";
export function bowl(){
 const c=sheet(1920,1080,1.5),rnd=random(77364);
 const shade=(v,a=1)=>`rgba(${v},${v*1.13},${v*1.38},${a})`;
 const ice="123,193,255",blue="106,147,255";
 c.fillStyle=grad(c,0,0,0,1080,"#090b15","#1d2c47","#0c1120","#0b111e");
 c.fillRect(0,0,1920,1080);
 const curve=x=>((x-1040)/1040)**2;
 const tier=(x,y,depth)=>y-depth*curve(x);
 const band=(y,depth,w,ink)=>{
    c.beginPath();for(let x=-10;x<=1930;x+=10)c.lineTo(x,tier(x,y,depth));
    c.strokeStyle=ink;c.lineWidth=w;c.stroke();
 };
 for(let i=0;i<36;i++){
   const x=15+i*56;
   const y=tier(x,392,261),u=mix(1000,x,1.92);
   line(c,x,y,u,-100,shade(3),8);
   line(c,x+2,y+3,u+3,-100,shade(29),1.6);
   line(c,x,y,u+84,-100,shade(10),2.3);
   for(let j=0;j<8;j++){
     const k=j/8;
     line(c,mix(x,u,k),mix(y,-100,k),mix(x+56,u+104,k+.09),mix(y,-100,k+.09),shade(2),1.7)
   }
 }
 for(let k=0;k<9;k++){
  const y=338-57*k,d=300-k*18;
  band(y,d,22,shade(6));band(y+9,d,1.6,shade(32));band(y-9,d,1.1,shade(41));
  if(k%2===0)for(let i=0;i<1920;i+=14){
    const x=i,u=i+14;
    line(c,x,tier(x,y-7,d),u,tier(u,y+7,d),shade(48),1.25);
    line(c,x,tier(x,y+7,d),u,tier(u,y-7,d),shade(36),1.45)
  }
 }
 // Lighting rig and underhung catwalks.
 for(let j=0;j<32;j++){
  const x=-50+j*69,h=tier(x,391,260);
  const y=h-128-rnd()*55;
  line(c,x,h,x-28,y,shade(5),2);
  line(c,x+24,h,x-13,y-20,shade(31),1);
  c.fillStyle=shade(7);c.fillRect(x,y,55,28);
  if(j%4===0)line(c,x,y+16,x+43,y+16,"#d7fbff",2);
  if(j%2===0)for(let k=0;k<9;k++){
    c.fillStyle=shade(5+rnd()*18);c.fillRect(x+2,h+14*k,19,12);
  }
 }
 for(const [y,d] of [[381,259],[436,306]]){
   band(y,d,30,shade(4));band(y-12,d,2,shade(54));band(y+11,d,3,shade(40));
   for(let i=0;i<=1920;i+=6){
    line(c,i,tier(i,y+1,d),i+2,tier(i,y-14,d),shade(30),1);
    if(i%30===0)line(c,i,tier(i,y-10,d),i+30,tier(i+30,y+13,d),shade(45),1.6);
   }
 }
 const fan=(x,y,s)=>{
   const v=6+rnd()**3*74;
   const base=rnd()<.087?"#523d48":shade(v);
   disk(c,x,y-1.2*s,s*.69,s*.96,shade(v*.26+6));disk(c,x,y-1.46*s,.45*s,.54*s,shade(v*.46+13));
   disk(c,x,y+.6*s,1.52*s,1.76*s,base);
   if(rnd()<.089)line(c,x+s,y+.34*s,x+s*(rnd()*6-2),y-s*3.3,shade(v),s*.66);
 };
 for(let section=0;section<3;section++){
   const y0=[483,639,795][section],num=[18,16,24][section];
   const height=section===2?276:125;
   const d=291-section*47;
   for(let i=0;i<num;i++){
    const k=i/num,scale=1.68+section*.66+k*.21;
    const mid=y0+height*k;
    band(mid,d-k*47,4.8,shade(6+rnd()*6));
    band(mid-1,d-k*47,.92,shade(30));
    for(let j=-6;j<1925;j+=3.4*scale){
       const x=j+rnd()*2.3,y=tier(x,mid,d-k*47)+rnd()*2;
       const sec=(x-1040)/(135+22*section-k*21);
       if(Math.abs(sec-Math.round(sec))<.038) {c.fillStyle=shade(35);c.fillRect(x,y,scale*2,1);continue}
       if((i>num*.68)&&Math.abs(sec-.25-Math.round(sec-.25))<.085)continue;
       if(rnd()<.97)fan(x,y,scale);
    }
   }
   const strip=y0-22;
   band(strip,d,36,"#050915");
   band(strip,d,25,"#1d3860");
   band(strip+11,d,1.2,"#95bbff");band(strip-14,d,1.2,"#5f7aa7");
   for(let x=3;x<1940;x+=223){
     c.save();c.translate(x,tier(x,strip,d));c.rotate(Math.atan(-2*d*(x-1040)/1040**2));
     c.font="15px ClType";c.fillStyle="#edfdff";c.fillText("COURTLINE   /   27",9,6);
     c.fillStyle="#a5c3ff";c.font="13px ClType";c.fillText("BASKETBALL",124,5);
     for(let k=0;k<4;k++)poly(c,[198+k*5,-7,201+k*5,-7,195+k*5,7,192+k*5,7],"#dfecff");
     c.restore();
   }
   for(let i=0;i<20;i++)band(strip-11+i*1.2,d,.42,"rgba(3,13,35,.55)");
 }
 c.globalCompositeOperation="screen";
 for(let j=0;j<1120;j++){
   const x=rnd()*1920,y=498+tier(x,579*rnd(),249);
   const q=rnd()**6;
   glow(c,x,y,4+q*21,3+q*9,j%17===0?"255,154,91":ice,.12+q*.66);
   if(q>.33)disk(c,x,y,.68+q,.95+q,"#e1edff")
 }
 for(let j=0;j<29;j++){
    const x=-35+j*72,y=tier(x,397,259);
    const shift=(x-1040)*.22;
    if(j%2===1){
      const g=grad(c,x,y,x-shift,y+500,`rgba(148,191,255,${.14+rnd()*.28})`,"#5faae100");
      poly(c,[x-14,y+1,x+15,y+1,x+135-shift,y+419,x-141-shift,y+481],g)
    }
    glow(c,x,y,131,112,ice,j%3===1?.52:.22);
    const slope=-2*(x-1040)*259/1040**2;
    for(let i=-3;i<=3;i++){
      const u=x+6.4*i,v=y+slope*i*6.4;
      glow(c,u,v,12,14,"191,225,255",.68);
      disk(c,u,v,2.34,2.74,"#f3fbff");
      if(i%2===0)disk(c,u+2.1,v+6,1.21,1.62,"#dceaff")
    }
 }
 for(const i of [0,3,8,11,18,21,26]){
    const x=-35+i*72,y=tier(x,397,259);
    glow(c,x,y,297,232,blue,.45);glow(c,x,y,157,113,ice,.45);
    glow(c,x,y,182,3,ice,.67);glow(c,x,y,39,42,"243,250,255",.89);
    glow(c,x,y,2.2,44,ice,.76);
    c.save();c.translate(x,y);c.rotate(.76);glow(c,0,0,95,3,ice,.56);c.rotate(-1.4);glow(c,0,0,67,3,ice,.65);c.restore()
 }
 for(let i=0;i<180;i++){
   const x=rnd()*1920,y=tier(x,390+rnd()*360,230),q=rnd();
   glow(c,x,y,60+q*223,40+q*115,i%6===0?"144,95,127":"64,118,201",.025+rnd()*.08)
 }
 c.globalCompositeOperation="source-over";
 c.fillStyle=grad(c,0,0,0,1080,"#06081733","#07132206","#04051638","#020410c3");c.fillRect(0,0,1920,1080);
 grain(c,8,3045);return c.canvas;
}
// Alpha masks for a dry brush and distressed, printed graphics. No bitmap inputs.
export function brush(){
 const c=sheet(1100,600,1.5),r=random(3233);
 for(let i=0;i<1430;i++){
  const y=30+r()*550,k=y/600;
  const gap=1-smooth(.24,.43,Math.abs(k-.54));
  const x=184-97*k+Math.sin(k*25)*49+Math.cos(k*79)*12+18*(r()-.5)-r()**5*102;
  const len=(765+r()*100+Math.sin(k*16)*62+r()**4*107)*(.65+.31*gap);
  line(c,x,y,x+len,y+(r()-.6)*13,`rgba(255,255,255,${r()*.7+.3})`,1+r()*(2.2+4*gap))
 }
 for(let i=0;i<1647;i++){
  const x=r()**3*180+25,y=r()*590;
  disk(c,x,y,r()**5*5+.31,r()**5*4+.3,"white");
 }
 c.globalCompositeOperation="destination-out";
 for(let i=0;i<15260;i++){
   const x=r()*1100,y=r()*600;
   const strength=.12+r()**9*1.48;
   if(i%61===0)line(c,x,y,x+r()*180,y+1,"#ffffff84",r()*.88+.21);
   else disk(c,x,y,strength,strength*.74,`rgba(255,255,255,${r()*.95})`);
 }
 return c.canvas;
}
