import * as T from "three";
import {PI,mesh,vec,flat,canvas,texture,disposeTree} from "./graphics.js";
import {Athletes} from "./athletes.js";
import {buildArena,basketball} from "./arena.js";
import {clamp,mix} from "./clubs.js";
import {ATTACK,RIM} from "./simulation.js";

function contact(scene,count){
  const tex=texture(canvas(128,128,c=>{
    const grad=c.createRadialGradient(64,64,0,64,64,64);
    grad.addColorStop(0,"#080515d4");grad.addColorStop(0.39,"#130f2758");grad.addColorStop(1,"#130f2700");
    c.fillStyle=grad;c.fillRect(0,0,128,128);
  }));
  const mat=flat("#ffffff",{transparent:true,map:tex,depthWrite:false,opacity:0.79});
  const plane=new T.PlaneGeometry(1,1);
  const shadows=Array.from({length:count+1},()=>mesh(scene,plane,mat));
  for(const shadow of shadows)shadow.rotation.x=-PI/2;
  return m=>{
    m.all.forEach((p,i)=>{
      shadows[i].position.set(p.x,0.015,p.z);shadows[i].scale.set(1.7,1.18,1);
    });
    const b=m.ball;
    shadows[count].position.set(b.x,0.018,b.z);
    shadows[count].scale.setScalar(0.37+clamp(b.y,0,4)*0.115);
  };
}
function indicator(scene,team){
  const g=new T.Group();
  const color=team===0?"#8afd48":"#47c5ff";
  const dark=flat("#151b28");
  const bright=flat(color);
  for(const [a,b,mat] of [[0.472,0.625,dark],[0.486,0.591,bright],[0.51,0.53,dark]]){
    const obj=mesh(g,new T.RingGeometry(a,b,58),mat,0,0.026+a*0.33-0.15,0);
    obj.rotation.x=-PI/2;
  }
  const gauge=new T.RingGeometry(0.65,0.712,60,1,-PI/2,PI*1.95);
  const energy=mesh(g,gauge,bright,0,0.045,0);energy.rotation.x=-PI/2;
  const attack=mesh(g,new T.CircleGeometry(0.159,3,team===0?0:PI),bright,ATTACK(team)*0.858,0.045,0);
  attack.rotation.x=-PI/2;
  scene.add(g);
  return m=>{
    const p=m.units[team];
    if(!p){g.visible=false;return}
    g.visible=true;g.position.set(p.x,0,p.z);
    gauge.setDrawRange(0,Math.round(60*p.energy)*6);
    bright.color.set(p.energy<0.2?"#ffb636":color);
    attack.visible=m.poss===team;
  };
}

export class CourtView{
  constructor(canvas){
    this.canvas=canvas;
    this.scene=new T.Scene();
    this.camera=new T.PerspectiveCamera(42,1,0.12,110);
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:"high-performance"});
    this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.renderer.outputColorSpace=T.SRGBColorSpace;
    this.point=vec();this.track=vec();this.cam=vec();
  }
  clear(){
    disposeTree(this.scene);
    this.scene.background=null;this.scene.fog=null;
    this.updateCourt=null;this.drawShadow=null;this.rings=null;this.athletes=null;this.ball=null;
    this.renderer.renderLists.dispose();
  }
  prepare(m,settings){
    this.clear();
    this.camera.fov=42;this.settings=settings;this.first=true;this.quality=settings.quality;
    this.renderer.shadowMap.enabled=settings.quality>0;
    this.resize();
    const team=m.cfg.clubs[m.cfg.homeSide||0];
    this.updateCourt=buildArena(this.scene,team,settings.arena,settings.quality);
    this.drawShadow=contact(this.scene,m.all.length);
    this.rings=[0,1].slice(0,m.cfg.challenge?0:m.cfg.players).map(t=>indicator(this.scene,t));
    this.athletes=new Athletes(this.scene,m);
    this.ball=basketball(this.scene);
    this.render(m,0.01);
  }
  resize(){
    const width=this.canvas.clientWidth||innerWidth, height=this.canvas.clientHeight||innerHeight;
    const pixels=[1080000,2073600,4150000][this.quality??1];
    const ratio=Math.min(devicePixelRatio,Math.sqrt(pixels/(width*height)),1.75);
    this.renderer.setPixelRatio(Math.max(0.5,ratio));
    this.renderer.setSize(width,height,false);
    this.camera.aspect=width/height;
    this.camera.updateProjectionMatrix();
  }
  frame(m,delta,mode,replay){
    const b=m.ball,dir=ATTACK(m.poss), aspect=this.camera.aspect;
    const track=this.track;
    const zoom=clamp(1.68/aspect,0.94,2.18);
    const tx=clamp(b.x*0.78+dir*1.86,-8.9,8.9);
    const high=mode==="wide"&&!replay, tight=mode==="close"&&!replay;
    const cx=high?tx*0.22:tx;
    const z=high?0:b.z*0.28;
    const aimY=high?0.61:1.01+clamp((b.y-2.3)*0.18,0,0.57);
    const dest=vec(cx,aimY,z), from=vec();
    if(replay?.camera===2){
      const center=clamp(b.x,-10.9,10.9);
      dest.set(center,clamp(b.y*.48+.93,1.38,3.25),b.z*.63);
      from.set(center+dir*8.2*zoom,3.12*zoom,5.8*zoom+b.z*.34);
    }else if(replay&&replay.camera===0){
      const spin=replay.progress;
      const focus=clamp(b.x*0.59+dir*RIM*0.41,-12.2,12.2);
      const a=0.32+spin*0.63;
      dest.set(focus,clamp(b.y*0.52+0.87,1.4,3.26),b.z*0.63);
      from.set(focus-dir*(5.2+3.2*Math.sin(a)),4.8+1.6*spin,7.7*Math.cos(a)+2.85);
    }else if(m.cfg.challenge&&!replay&&!high){
      const p=m.all[0],q=Math.abs(p.z),s=Math.sign(p.z)||1;
      const factor=(tight?.89:1)*zoom;
      dest.set(mix(p.x,RIM,.42),1.82+clamp((b.y-2.5)*.45,0,1.32),p.z*.58);
      from.set(p.x-(q>4?6.52:4.41)*factor,4.35*factor+.55,
        q>4?s*Math.min(8.68,q+2.25*factor):4.16*factor);
    }else if(m.phase==="free"){
      dest.set(10.67*dir,1.88+clamp((b.y-1.5)*.24,0,.93),0);
      from.set(dir*(10.67-6.66*zoom),3.64*zoom,2.64*zoom);
    }else if(high){
      from.set(cx*0.4,17.9*zoom,19.2*zoom);
    }else if(tight){
      dest.x=clamp(b.x*0.92+dir*1.23,-10.5,10.5);
      from.set(dest.x*0.75,7.53*zoom,12.35*zoom+b.z*0.33);
    }else{
      from.set(cx*0.68,11.29*zoom,16.16*zoom+z*0.63);
    }
    const ease=this.first||Math.abs(track.x-dest.x)>14?1:1-Math.exp(-delta*(replay?5.5:6.2));
    track.lerp(dest,ease);
    this.cam.lerp(from,ease);
    this.camera.position.copy(this.cam);
    this.camera.lookAt(track);
    this.camera.updateMatrixWorld();
    this.first=false;
  }
  project(x,y,z){
    this.point.set(x,y,z).project(this.camera);
    return {x:(this.point.x+1)*0.5*this.canvas.clientWidth,
      y:(1-this.point.y)*0.5*this.canvas.clientHeight,depth:this.point.z};
  }
  render(m,delta=1/60,replay=null){
    this.frame(m,delta,this.settings.camera,replay);
    this.updateCourt(m,this.camera);this.drawShadow(m);
    this.athletes.draw(m);
    for(const ring of this.rings)ring(replay?{units:[]}:m);
    const b=m.ball;
    this.ball.position.set(b.x,b.y,b.z);this.ball.rotation.set(b.spin*0.45,b.spin*0.14,b.spin*0.96);
    this.renderer.render(this.scene,this.camera);
  }
}
