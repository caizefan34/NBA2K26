import * as T from "three";
import {TAU,PI,mesh,texture,canvas,flat,standard,billboard} from "./graphics.js";
import {drawMark} from "./crest.js";
import {titles,VENUES} from "./venues.js";
import {type} from "./lettering.js";

const iron="#141922";
export function banners(parent,team){
  // Use a contemporary selection of local title banners. The LA floor retains
  // all five early titles around the centre emblem.
  const years=(titles[team.id]||[]).filter(y=>y!==1979&&y!==1951&&y!==1955&&y!==1958&&y!==1947&&y!==1956&&(team.id!=="LAL"||y>=1972));
  if(!years.length)return;
  const light=team.id==="BOS"||team.id==="CHI";
  const ground=light?"#ede8d8":team.id==="LAL"||team.id==="GSW"?"#f8b840":team.color;
  const ink=light?team.color:ground===team.color?"#fff9e9":team.id==="LAL"?"#42136c":"#143e8e";
  const surface=canvas(212*years.length,398,c=>{
    for(const [k,year] of years.entries()){
      c.save();c.translate(k*212+8,0);
      c.fillStyle=ground;c.fillRect(0,0,196,386);
      c.strokeStyle=ink;c.lineWidth=7;c.strokeRect(9,10,178,365);
      type(c,VENUES[team.id].nickname,98,54,148,35,ink,"block");
      drawMark(c,team.id,98,156,139,138);
      type(c,"CHAMPIONS",98,252,142,22,ink,"block","",13);
      type(c,String(year),98,319,143,69,ink,"block","",4);
      const folds=c.createLinearGradient(0,0,196,0);
      for(let i=0;i<10;i++)folds.addColorStop(i/9,["#12121c3b","#0f10236d","#fff8df08"][i%3]);
      c.fillStyle=folds;c.fillRect(0,0,196,386);
      c.restore();
    }
  });
  // One rippled sheet of alpha-cut cloth for the whole row of pennants.
  const width=1.62*years.length;
  const geo=new T.PlaneGeometry(width,3.08,years.length*15,3);
  const p=geo.getAttribute("position");
  for(let i=0;i<p.count;i++){
    const x=p.getX(i);
    p.setZ(i,.054*Math.sin(x*13)+.103*Math.cos(x*3.73));
    p.setY(i,p.getY(i)-.039*Math.sin(x*2));
  }
  const flags=mesh(parent,geo,flat("#d6cfc4",{map:texture(surface),alphaTest:.48,side:T.DoubleSide}),0,10.98,-17.08);
  if(team.id==="NYK")flags.position.set(0,13.68,-13.94);
  flags.layers.set(1);
}
export function garden(parent,rig){
  // A warm radial cable soffit and two suspended galleries.
  const steel="#655949";
  const ceiling=texture(canvas(1536,1536,c=>{
    c.fillStyle="#181516";c.fillRect(0,0,1536,1536);
    c.translate(768,768);
    for(let i=0;i<96;i++){
      c.rotate(TAU/96);c.fillStyle=i%2?"#8f6950":"#755641";
      c.beginPath();c.moveTo(0,0);c.arc(0,0,768,0,TAU/96-.006);c.fill();
    }
    c.strokeStyle="#1c1717";c.lineWidth=4.5;
    for(let i=0;i<18;i++){
      c.beginPath();c.arc(0,0,71+i*41,0,TAU);c.stroke();
    }
  }));
  const roof=mesh(parent,new T.CircleGeometry(34,128),standard("#ac8b71",{map:ceiling}),0,16.82,0);
  roof.rotation.x=PI/2;
  for(let i=0;i<48;i++){
    const a=i*TAU/48;
    rig.panel(steel,Math.sin(a)*15.2,15.91,Math.cos(a)*15.2,.095,.12,20,-.069,a);
  }
  for(const r of [5.22,7.2,14.38,22.44]){
    const rim=mesh(parent,new T.TorusGeometry(r,.122,6,96),standard(steel),0,15.67+(r-9)*.055,0);
    rim.rotation.x=PI/2;
  }
  for(const s of [-1,1]){
    const z=s*14.26;
    rig.panel("#1c2232",0,10.29,z,42,.58,2.04);
    rig.panel("#413b38",0,11.97,z,42,.22,2.11);
    rig.panel("#19243c",0,10.81,z-.98*s,42,.67,.09);
    rig.bulb("#9eb8de",0,11.2,z-1.01*s,42,.047,.03);
    for(let i=-10;i<=10;i++){
      const x=i*1.98;
      rig.panel(iron,x,13.25,z,.1,6.4,.14);
      rig.bulb("#c3a279",x,11.69,z+.96*s,1.83,.43,.1);
      rig.bulb("#d8c4a1",x,10,z-.98*s,1.34,.064,.15);
      for(let k=0;k<3;k++)rig.panel("#10111a",x+.53*(k-1),11.17,z,.364,.68+(i+k)%2*.08,.25);
    }
  }
}
export function archLights(roof,team){
  const cool=["BKN","WAS","SAS","MIN","DAL","OKC","ORL","GSW"].includes(team.id);
  const tint=team.id==="LAL"?"#e9b781":cool?"#a6c7ff":"#f6edd8";
  for(const r of [12.15,12.42]){
    const hoop=mesh(roof,new T.TorusGeometry(r,.033,4,72),flat(tint),0,15.19,0);
    hoop.rotation.x=PI/2;hoop.scale.x=1.41;
  }
  if(!["LAL","LAC","MIL","GSW","BOS","CHI","TOR"].includes(team.id))return;
  const a=team.id==="LAC"?1.33:1.46;
  for(const r of [10,10.32,10.65]){
    const frame=mesh(roof,new T.TorusGeometry(r,.073,5,82),standard("#394458"),0,14.59,0);
    frame.scale.x=a;frame.rotation.x=PI/2;
  }
}
export function sections(group,base,width,offset,team){
  const count=Math.floor((width+8)/6.6);
  const label=texture(canvas(256*count,98,c=>{
    c.fillStyle="#0d131e";c.fillRect(0,0,256*count,98);
    for(let i=0;i<count;i++){
      const x=i*256+128;
      c.fillStyle=team.color;c.fillRect(x-28,28,56,42);
      type(c,String(101+offset+i),x,49,39,29,"#f2e7d7","block");
    }
  }));
  billboard(group,label,width+10,.67,0,base,-12.924);
}
