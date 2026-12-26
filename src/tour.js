import {clamp} from "./clubs.js";
import {buildArena} from "./arena.js";
import {Telecast} from "./telecast.js";
import {PI} from "./graphics.js";

// [focus x, y, depth, orbit radius, height, yaw, field of view]. The tour and
// live play share the arena builder, lighting, ticker and renderer. No match,
// input frames, player stats or career records are created by the tour.
const rigs=[
  [0,1.085,0,17.56,7.985,-.185,63.5],
  [-12.11,2.38,0,4.92,1.62,.64,58],
  [0,.43,0,6.66,3.51,-.11,56],
  [0,10.37,0,13.45,1.68,1.11,74],
  [0,0,0,.14,29.53,0,41]
];
export class ArenaTour{
  constructor(view,team,away,quality){
    this.view=view;this.team=team;this.clean=false;
    this.state={tour:true,cfg:{clubs:[team,away]},time:720,clock:24,timed:true,score:[0,0],label:"Q1",
      elapsed:0,led:0,net:[0,0],ball:{x:0,y:0,z:0}};
    this.prepare(quality);this.select(0);this.draw(0);
  }
  prepare(quality){
    const v=this.view;
    v.clear();v.quality=quality;v.renderer.shadowMap.enabled=quality>0;
    v.renderer.info.autoReset=false;
    v.resize();
    if(quality)v.pass=new Telecast(v.renderer,quality,"main");
    this.update=buildArena(v.scene,this.team,"main",quality,this.state.cfg.clubs[1]);
  }
  select(index){
    this.index=(index+rigs.length)%rigs.length;
    this.yaw=rigs[this.index][5];this.tilt=this.zoom=0;this.auto=false;this.direction=1;
  }
  orbit(dx,dy,dz){
    this.yaw+=dx;
    this.tilt=clamp(this.tilt+dy,-1,1);this.zoom=clamp(this.zoom+dz,-1,1);
    if(this.index===0)this.yaw=clamp(this.yaw,-.68,.68);
  }
  draw(dt){
    const {camera:cam,renderer,scene,pass}=this.view;
    renderer.info.reset();
    this.state.elapsed+=dt;
    if(this.auto){
      if(this.index===0&&Math.abs(this.yaw)>.67)this.direction=-Math.sign(this.yaw);
      this.orbit(this.direction*dt*(this.index===0?.09:.148),0,0);
    }
    const [x,y,z,r,h,,lens]=rigs[this.index];
    const zoom=1-.29*this.zoom;
    const wide=Math.max(1,Math.min(1.87,1.73/cam.aspect));
    if(this.index===4){
      const radius=r+Math.abs(this.tilt)*10.41;
      cam.position.set(Math.sin(this.yaw)*radius,h*wide*zoom,Math.cos(this.yaw)*radius);
      cam.up.set(-Math.sin(this.yaw),0,-Math.cos(this.yaw));
      cam.fov=lens;
    }else{
      const radius=r*(this.index===0?1:zoom);
      const maxX=this.index===0?16.57:13.26;
      const maxZ=this.index===0?21.7:8.07;
      cam.position.set(clamp(x+Math.sin(this.yaw)*radius,-maxX,maxX),clamp(h-this.tilt*3.48,this.index===0?7.37:.43,10.45),
        clamp(z+Math.cos(this.yaw)*radius,-maxZ,maxZ));
      cam.up.set(0,1,0);
      cam.fov=lens*(this.index===0?zoom:1)+21*(wide-1);
    }
    cam.lookAt(x,y,z);cam.updateProjectionMatrix();cam.updateMatrixWorld();
    this.update(this.state,cam);
    if(pass)pass.draw(renderer,scene,cam);
    else renderer.render(scene,cam);
  }
}
