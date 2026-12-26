import {canvas,texture,vec,loft,standard,displayFont,mark2d,quat} from "./graphics.js";
import {clamp,mix} from "./clubs.js";

const black="#161920";
export function officials(m,studio){
  if(studio||m.cfg.practice)return [];
  const slots=m.cfg.n===5?[0,1,-1]:[0];
  return slots.map((end,i)=>({
    official:true,end,id:m.all.length+i,index:i,team:0,name:"裁判",
    height:[1.83,1.875,1.798][i],frame:.94,skin:[2,3,0][i],sculpt:32+i*9,
    face:[4,6,2][i],hair:[1,3,1][i],band:false,beard:[0,1,1][i],jaw:1,brow:1,
    build:-.036,sleeve:2,shoe:4,number:[18,43,27][i],energy:1,
    vx:0,vz:0,x:0,z:0,facing:0,angle:0,hand:1,stride:0,defending:false,follow:0
  }));
}
// Officials are a presentation layer. Their location and signals are a pure
// function of the replayable ball state, with no effect on contact or scoring.
export function positionOfficial(p,m){
  const {ball:b,elapsed:t}=m;
  const side=p.end;
  if(!side){
    p.x=Math.sin(t*.5)*2.06;p.z=-7.762;
    p.vx=1.03*Math.cos(t*.5);p.stride=6.6*Math.sin(t*.5);
  }else{
    p.x=side*14.87;p.z=-3.74+.67*Math.sin(t*.66+side);
    p.vz=.442*Math.cos(t*.66+side);p.stride=2.21*Math.sin(t*.66+side);
  }
  p.toss=null;
  if(!side&&m.tip){
    const age=t-m.tip.start;
    if(age<=3.82){
      // Retreat along the open lane behind the jumpers. Blend back into
      // sideline coverage only after both players have landed.
      const c=clamp((age-.59)/2.41),fade=clamp((age-2.19)/1.48);
      const shift=fade*fade*(3-2*fade);
      p.z=mix(-.563,p.z,c*c*(3-2*c));
      p.vz=-7.199*6*c*(1-c)/2.41;
      p.x*=shift;p.vx*=shift;
      p.stride=mix(-p.z*3.26,p.stride,shift);
      if(age<1.26)p.toss=age;
    }
  }
  const dx=b.x-p.x,dz=b.z-p.z;
  p.facing=p.angle=Math.atan2(dx,dz);
  const active=b.points===3&&(!side||side*b.x>0);
  const release=b.type==="net"?clamp((1.14-b.t)/.27):1;
  p.signal=release*(active&&(b.type==="shot"||b.type==="net")?clamp((b.t||0)*5+(b.type==="net"?1:0)):0);
  p.scored=active&&b.type==="net"?release*clamp((b.t||0)*5):0;
}
export function refereeKit(p){
  const map=texture(canvas(512,256,(c,w,h)=>{
    c.fillStyle="#adb2bd";c.fillRect(0,0,w,h);
    c.fillStyle=black;c.fillRect(0,0,w,12);
    for(const x of [128,384]){
      c.fillRect(x-25,0,50,h);
      c.fillStyle="#596477";c.fillRect(x-32,0,7,h);c.fillRect(x+25,0,7,h);
      c.fillStyle=black;
    }
    for(const x of [0,512]){
      c.textAlign="center";c.font=displayFont(75);c.fillText(p.number,x,136);
      c.font=displayFont(17);c.fillText("OFFICIAL",x,53);
    }
    c.strokeStyle=black;c.lineWidth=3;
    c.beginPath();c.moveTo(223,0);c.lineTo(256,95);c.lineTo(290,0);c.stroke();
    c.fillRect(250,92,12,25);
    mark2d(c,304,66,14,"#152345","#fafaff");
  }));
  return standard("#fff",{map,roughness:.83});
}
export function tailoring(){
  return {
    sleeve:loft([[-.55,.028,.023],[-.485,.072,.076],[-.32,.093,.099],[0,.095,.098],
      [.42,.084,.086],[.465,.091,.089],[.504,.088,.086],[.515,.071,.076]],12),
    waist:loft([[-.167,.187,.124],[-.096,.216,.156],[-.035,.216,.158],
      [-.007,.207,.155],[.031,.199,.151],[.046,.177,.144]],20),
    trouser:loft([[-.538,.076,.078],[-.48,.11,.121],[-.18,.114,.119],
      [.21,.103,.106],[.48,.091,.096],[.569,.084,.091]],12),
    hem:loft([[-.56,.081,.086],[-.49,.092,.09],[-.31,.095,.087],
      [.24,.081,.084],[.47,.081,.086],[.54,.084,.096]],12)
  };
}
export function uniformLeg(parts,g,hip,knee,foot){
  parts.link(g.trouser,hip,knee,1,1,black);
  parts.link(g.hem,knee,foot,1,1,black);
  parts.ell(knee,.092,.087,.094,black);
}
export function whistlePosture(p,side,shoulder,step,v){
  const amount=side>0?p.signal:p.scored;
  const target=shoulder.clone().add(vec(side*.053,-.578,.087-.15*step*v));
  target.lerp(shoulder.clone().add(vec(side*.076,.718,.056)),amount);
  const swing=Math.sin(Math.PI*amount);
  target.z+=.49*swing;target.x+=side*.163*swing;
  return target;
}
export function whistleSleeve(b,g,a,elbow){
  b.link(g.sleeve,a.clone().lerp(elbow,-.16),a.clone().lerp(elbow,.71),1,1,black);
}
export function belt(b,g,hip){
  b.add(g.waist,hip,1,black);
  b.add(b.cube,hip.clone().add(vec(0,.023,.152)),vec(.049,.031,.014),"#7c7c7d",quat());
}
