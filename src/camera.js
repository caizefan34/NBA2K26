import * as T from "three";
import {ChalkLines} from "./chalk-lines.js";
import {PI,mesh,vec,flat,canvas,texture,disposeTree} from "./graphics.js";
import {visiblePossession} from "./handling.js";
import {rendererName} from "./performance.js";
import {Telecast} from "./telecast.js";
import {highlightView} from "./highlights.js";
import {Diagram} from "./diagram.js";
import {Athletes} from "./athletes.js";
import {buildArena,basketball} from "./arena.js";
import {clamp,mix} from "./clubs.js";
import {fitSubjects,proCamera} from "./player-lens.js";
import {clearance} from "./lens.js";
import {ATTACK,RIM} from "./simulation.js";

function contact(scene,count){
  const tex=texture(canvas(128,128,c=>{
    const grad=c.createRadialGradient(64,64,0,64,64,64);
    grad.addColorStop(0,"#100910ee");grad.addColorStop(.32,"#160f2093");grad.addColorStop(1,"#1e181d00");
    c.fillStyle=grad;c.fillRect(0,0,128,128);
  }));
  const mat=flat("#fff",{transparent:true,map:tex,depthWrite:false});
  const geo=new T.PlaneGeometry(1,1);
  const n=count*3+1;
  const opacity=new T.InstancedBufferAttribute(new Float32Array(n),1);
  geo.setAttribute("shade",opacity);
  mat.onBeforeCompile=shader=>{
    shader.vertexShader="attribute float shade; varying float strength;\n"+shader.vertexShader
      .replace("#include <begin_vertex>","#include <begin_vertex>\n strength=shade;");
    shader.fragmentShader="varying float strength;\n"+shader.fragmentShader
      .replace("#include <opaque_fragment>","diffuseColor.a*=strength;\n#include <opaque_fragment>");
  };
  const mesh=new T.InstancedMesh(geo,mat,n);mesh.frustumCulled=false;
  mesh.renderOrder=1;
  scene.add(mesh);
  const s=new T.Object3D();
  const shadow=(i,x,z,w,h,angle,alpha)=>{
    s.position.set(x,.011,z);s.rotation.set(-PI/2,angle,0,"YXZ");
    s.scale.set(w,h,1);s.updateMatrix();
    mesh.setMatrixAt(i,s.matrix);opacity.setX(i,alpha);
  };
  return (m,soles,staff)=>{
    for(let i=0;i<count;i++){
      const p=m.all[i]||staff[i-m.all.length];
      const feet=soles[i];
      const air=Math.max(0,Math.min(feet[0].y,feet[1].y)-.11);
      shadow(i*3,p.x-.065,p.z+.022,1.58+air*.41,.924+air*.45,p.angle,.52/(1+air*3.4));
      for(let j=0;j<2;j++){
        const v=feet[j],dy=Math.max(0,v.y-.111);
        shadow(i*3+1+j,v.x,v.z,.323+dy,.634+dy,p.angle,.91/(1+dy*29));
      }
    }
    const b=m.ball,diameter=.39+clamp(b.y,0,4)*.138;
    shadow(n-1,b.x,b.z,diameter,diameter,0,.96/(1+b.y*1.23));
    mesh.instanceMatrix.needsUpdate=true;opacity.needsUpdate=true;
  };
}
function indicator(scene,team){
  const g=new T.Group();
  const color=team===0?"#ff4e31":"#55c9ff";
  const dark=flat("#10131d",{transparent:true,opacity:.81,depthWrite:false});
  const bright=flat(color);
  for(const [a,b,mat] of [[.405,.517,dark],[.437,.486,flat("#fffaf2")]]){
    const obj=mesh(g,new T.RingGeometry(a,b,58),mat,0,0.016+(a-.405)*.1,0);
    obj.rotation.x=-PI/2;
  }
  const gauge=new T.RingGeometry(.44,.504,60,1,-PI/2,PI*1.96);
  const energy=mesh(g,gauge,bright,0,0.024,0);energy.rotation.x=-PI/2;
  const attack=mesh(g,new T.CircleGeometry(0.117,3,team===0?0:PI),bright,ATTACK(team)*.632,0.045,0);
  attack.rotation.x=-PI/2;
  scene.add(g);
  return m=>{
    const p=m.cfg?.players>team?m.units[team]:null;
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
    this.camera=new T.PerspectiveCamera(38,1,0.18,125);
    this.camera.layers.enable(1);
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:"high-performance"});
    this.gpu=rendererName(this.renderer);
    canvas.addEventListener("webglcontextrestored",()=>{this.gpu=rendererName(this.renderer)});
    this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.renderer.outputColorSpace=T.SRGBColorSpace;
    this.point=vec();this.track=vec();this.cam=vec();
  }
  clear(){
    this.pass?.dispose();this.pass=null;
    disposeTree(this.scene);
    this.camera.up.set(0,1,0);this.camera.userData.endline=0;this.axis=0;
    this.scene.background=null;this.scene.fog=null;
    this.updateCourt=null;this.drawShadow=null;this.rings=null;this.diagram=null;this.athletes=null;this.ball=null;this.chalk=null;
    this.renderer.info.autoReset=true;
    this.renderer.renderLists.dispose();
  }
  prepare(m,settings){
    this.clear();
    // Account for the shadow, reflection, court and grading passes together.
    this.renderer.info.autoReset=false;
    this.opening=0;this.camera.fov=38;this.settings=settings;this.first=true;this.quality=settings.quality;
    this.renderer.shadowMap.enabled=settings.quality>0;
    this.resize();
    if(settings.quality>0)this.pass=new Telecast(this.renderer,this.quality,settings.arena);
    const team=m.cfg.clubs[m.cfg.homeSide||0];
    this.updateCourt=buildArena(this.scene,team,settings.arena,settings.quality,m.cfg.clubs[m.cfg.homeSide?0:1]);
    this.rings=[0,1].slice(0,m.cfg.challenge?0:Math.max(1,m.cfg.players)).map(t=>indicator(this.scene,t));
    if(m.cfg.rosterSheets){
      this.diagram=new Diagram(this.scene,m,settings.shirts);
      this.drawShadow=contact(this.scene,0);
    }else{
      this.athletes=new Athletes(this.scene,m);
      this.drawShadow=contact(this.scene,this.athletes.soles.length);
    }
    if(m.cfg.n===5&&!m.cfg.practice)this.chalk=new ChalkLines(this.scene);
    this.ball=basketball(this.scene);
    if(this.athletes&&m.rotations){
      this.render(m,.01,null,this.athletes.warmLineup(m));
      this.first=true;
    }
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
    if(replay?.camera===4&&replay.clip){
      const {camera,aim,fov}=highlightView(replay.clip,replay.at,aspect);
      this.camera.position.copy(camera);this.camera.fov=fov;this.camera.userData.endline=0;
      this.track.copy(aim);this.cam.copy(camera);this.camera.lookAt(this.track);
      this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();
      this.axis=0;this.first=true;return;
    }
    const tracked=m.cfg.career&&mode==="default"&&!replay&&m.phase!=="jump"&&m.phase!=="free"?m.all[m.cfg.career.role%5]:null;
    const subject=tracked?.uid===m.cfg.career?.uid?tracked:null;
    const track=this.track;
    const axis=mode==="baseline"&&!replay?dir:0;
    // A period reset can teleport the ball without changing possession.
    // Do not interpolate the tracking rig through empty court in that case.
    if(this.axis!==axis||axis&&Math.hypot(this.lastX-b.x,this.lastZ-b.z)>3.1)this.first=true;
    this.lastX=b.x;this.lastZ=b.z;
    this.axis=axis;this.camera.userData.endline=axis;
    const zoom=clamp(1.68/aspect,0.94,2.18);
    const tx=clamp(b.x*0.78+dir*1.86,-8.9,8.9);
    const high=mode==="wide"&&!replay, tight=mode==="close"&&!replay;
    const cx=high?tx*0.22:tx;
    const z=high?0:b.z*0.28;
    const aimY=high?0.61:1.01+clamp((b.y-2.3)*0.18,0,0.57);
    const dest=vec(cx,aimY,z), from=vec();
    let lens=42;
    if(replay?.camera===3){
      const {yaw,elevation,radius}=replay.orbit;
      const distance=radius*Math.cos(elevation);
      const handler=m.all[m.ownerId];
      const x=handler?handler.x:b.x,z=handler?handler.z:b.z;
      const aim=handler?1.16+clamp((b.y-1.67)*.54,0,.88):clamp(b.y*.79+.29,1.24,3.72);
      dest.set(x,aim,z);
      const px=clamp(x+Math.sin(yaw)*distance,-15.1,15.1);
      const pz=clamp(z+Math.cos(yaw)*distance,-8.4,8.41);
      const limit=clearance(px,pz);
      const y=Math.max(limit,aim+Math.sin(elevation)*radius);
      // Frame the subject from above if we're backed against the boards.
      const lift=Math.sqrt(Math.max(0,2.72-(px-x)**2-(pz-z)**2));
      from.set(px,y+lift,pz);
      lens=38;
    }else if(replay?.camera===2){
      const center=clamp(b.x,-10.9,10.9);
      // Slide the baseline rig inside the backboard plane as the ball
      // travels to the far corner. From behind it the post can hide a shooter.
      const corner=clamp((-b.z-.3)/2.95);
      const baseX=Math.min(center*dir+7.12*zoom,15.29-3.23*corner);
      dest.set(center,clamp(b.y*.48+.93,1.38,3.25),b.z*.84);
      lens=36;
      from.set(dir*baseX,2.18*zoom,(5.27-2.84*corner)*zoom+b.z*.21);
    }else if(replay&&replay.camera===0){
      const spin=replay.progress;
      const focus=clamp(b.x*0.59+dir*RIM*0.41,-12.2,12.2);
      const a=0.32+spin*0.63;
      lens=35;
      dest.set(focus,clamp(b.y*0.52+0.87,1.4,3.26),b.z*0.63);
      from.set(focus-dir*(4.5+2.78*Math.sin(a)),3.18+1.55*spin,6.75*Math.cos(a)+2.05);
    }else if(axis){
      // A trailing camera aligned with the length of the floor. Cut cleanly on
      // turnovers to avoid reversing movement partway through a spinning shot.
      const x=b.x*dir,attack=clamp((x+5)/11),wide=clamp(1.57/aspect,1,1.87);
      const z=b.z*.51;
      const near=Math.max(m.cfg.practice?-16.8:-21.9,Math.min(x-8.09*wide,1.81*wide));
      const target=clamp(x+mix(4.25,2.68,attack),-8.02,10.41);
      from.set(near*dir,mix(8.38,6.16,attack)*wide,z);
      dest.set(target*dir,1.04+clamp((b.y-2.6)*.21,0,.75),z);
      lens=47+(wide-1)*21;
    }else if(mode==="aerial"&&!replay){
      lens=41;
      dest.set(0,.03,.36);
      const range=Math.max(10.6,17.47/aspect);
      from.set(0,range/Math.tan(lens*Math.PI/360),4.17);
    }else if(m.phase==="jump"&&!replay&&mode==="default"){
      const tap=clamp((m.elapsed-m.tip.start-1.28)/.58);
      dest.set(b.x*.45,1.29+clamp((b.y-1.6)*.22,0,.39),b.z*.18);
      const portrait=clamp(1.34/aspect,1,2.8);
      from.set(-2.28+tap*1.83,3.59*portrait+tap*2.48,9.84*portrait+tap*4.34);
      lens=34.5;
    }else if(subject){
      lens=35;
      if(Math.hypot(b.x-this.prevBallX,b.z-this.prevBallZ)>3.1||!this.trackingPro)this.first=true;
      proCamera(from,dest,aspect,dir,subject,b);
    }else if(m.cfg.rosterSheets&&mode==="default"&&!replay){
      const bias=clamp((dir*b.x+1)/5);
      dest.set(clamp(b.x*.69+dir*(1.29+1.12*bias),-9.5,9.5),.32,b.z*.194+.3);
      lens=40;
      from.set(dest.x*.9,19.75*zoom,8.72*zoom+b.z*.18);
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
      lens=37;
      dest.x=clamp(b.x*.87+dir*1.81,-10.3,10.3);
      dest.z=b.z*.52;
      dest.y=1.27+clamp((b.y-2.05)*.34,0,1.2);
      from.set(dest.x*.62,6.05*zoom,12.33*zoom+b.z*.51);
    }else if(mode==="floor"&&!replay){
      // A low sideline dolly. Track both endpoints of the action on a jump shot.
      lens=30;
      const lead=dir*clamp((RIM-dir*b.x)*.26,.06,1.74);
      dest.set(b.x+lead,1.27+clamp((b.y-1.88)*.54,0,2.51),b.z*.77);
      from.set(dest.x*.65,2.44*zoom,9.68*zoom+b.z*.75);
    }else{
      // Longer lens, handheld-height fills for the near corner, and a slight
      // pan toward the hoop. Preserve passing lanes on the far side.
      lens=35;
      const bias=clamp((dir*b.x+1)/5);
      dest.x=clamp(b.x*.76+dir*(1.47+1.21*bias),-10.33,10.33);
      dest.y=1.12+clamp((b.y-2.26)*.24,0,.86);
      dest.z=b.z*.34+.4;
      from.set(dest.x*.69,8.42*zoom,16.62*zoom+b.z*.28);
    }
    this.trackingPro=!!subject;this.prevBallX=b.x;this.prevBallZ=b.z;
    const ease=this.first||Math.abs(track.x-dest.x)>14?1:1-Math.exp(-delta*(replay?5.5:axis&&b.type==="pass"?9.4:6.2));
    track.lerp(dest,ease);
    this.cam.lerp(from,ease);
    const intro=replay?0:this.opening||0;
    const lift=intro*intro*(3-2*intro);
    // Begin above the home sideline. A smooth crane moves from the far
    // baseline toward the live camera while the clock is still stopped.
    const establish=vec(-dir*6.22,9.33*zoom,17.1*zoom);
    if(subject)fitSubjects(this.cam,track,lens,aspect,subject,b);
    this.camera.position.copy(this.cam).lerp(establish,lift);
    if(replay?.camera===3){
      const p=this.camera.position;
      p.y=Math.max(p.y,clearance(p.x,p.z));
    }
    this.camera.lookAt(track.clone().lerp(vec(0,.22,1.26),lift));
    const targetFov=mix(lens,54,lift);
    const fov=mix(this.camera.fov,targetFov,this.first?1:1-Math.exp(-delta*10));
    if(Math.abs(fov-this.camera.fov)>.0001){this.camera.fov=fov;this.camera.updateProjectionMatrix()}
    this.camera.updateMatrixWorld();
    this.first=false;
  }
  project(x,y,z){
    this.point.set(x,y,z).project(this.camera);
    return {x:(this.point.x+1)*0.5*this.canvas.clientWidth,
      y:(1-this.point.y)*0.5*this.canvas.clientHeight,depth:this.point.z};
  }
  render(m,delta=1/60,replay=null,warmup=null){
    this.renderer.info.reset();
    m=visiblePossession(m);
    if(replay&&this.chalk)this.chalk.mesh.visible=false;
    this.frame(m,delta,this.settings.camera,replay);
    this.updateCourt(m,this.camera);
    if(this.diagram){
      this.diagram.draw(m,this.camera);
      this.drawShadow(m);
    }else{
      this.athletes.draw(warmup||m);
      this.drawShadow(m,this.athletes.soles,this.athletes.staff);
    }
    const noRing=replay||m.cfg.career&&m.units[0]?.uid!==m.cfg.career.uid;
    for(const ring of this.rings)ring(noRing?{units:[]}:m);
    const b=m.ball;
    this.ball.position.set(b.x,b.y,b.z);this.ball.rotation.set(b.spin*0.45,b.spin*0.14,b.spin*0.96);
    if(this.pass)this.pass.draw(this.renderer,this.scene,this.camera);
    else this.renderer.render(this.scene,this.camera);
  }
}
