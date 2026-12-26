import * as T from "three";
import {Athletes} from "./athletes.js";
import {basketball} from "./arena.js";
import {vec,quat} from "./graphics.js";
import {Match} from "./simulation.js";
import {CLUBS,clamp,lineup} from "./clubs.js";

// A shared renderer keeps the preview and the game on the same WebGL context.
export class Studio {
  constructor(view,config={}){
    this.view=view;this.scene=view.scene;
    this.turn=config.turn??-0.32;this.zoom=config.zoom??0.1;this.spin=false;
    this.refresh(config);
  }
  refresh({club=CLUBS[0],role=0,kit}){
    const view=this.view;
    const stage=view.canvas.parentNode;
    stage.dataset.club=club.id;
    stage.style.setProperty("--home-kit",club.color);
    stage.style.setProperty("--home-trim",club.trim);
    view.clear();view.quality=2;view.resize();
    view.renderer.shadowMap.enabled=false;
    this.scene.background=null;
    const m=this.m=new Match({practice:true,n:5,players:1,clubs:[club,CLUBS[1]]});
    const p=m.all[role%5];
    if(role>=5)Object.assign(p,lineup(club,5,true)[role%5]);
    for(const k of ["shoe","band","sleeve"])if(kit?.[k]!=null)p[k]=kit[k];
    p.id=0;p.x=p.z=0;p.angle=p.facing=this.turn;p.run=false;
    m.all=[p];m.teams=[[p],[]];m.owner=null;
    this.player=p;
    const ambient=new T.HemisphereLight("#ffeedf","#9898b5",0.58);
    this.scene.add(ambient);
    const add=(c,strength,x,y,z)=>{
      const light=new T.DirectionalLight(c,strength);light.position.set(x,y,z);this.scene.add(light);return light;
    };
    this.key=add("#ffebdd",2.55,-5.4,6.4,4.6);
    this.fill=add("#c9dfff",0.66,4.6,1.75,3);
    this.accent=add("#ff6235",4.16,3.9,2.6,-3.5);
    add("#cdecff",3.45,-4.0,4.5,-6);
    this.athletes=new Athletes(this.scene,m,true);
    this.ball=basketball(this.scene,true);this.ball.rotation.set(0.7,0.84,-0.93);
    this.draw(0);
  }
  draw(elapsed=0){
    const {view,player:p,m}=this;
    m.elapsed=elapsed;
    const yaw=this.turn+(this.spin?elapsed*0.39:0);
    p.facing=yaw;p.angle=yaw;
    const t=Math.sin(elapsed*1.92)*0.006;
    const S=p.height/1.95;
    const hero={
      ball:vec(-.326,1.061+t,.342),
      feet:[vec(-0.195,0.102,-0.012),vec(0.184,0.102,0.095)],
      hands:[vec(-0.412,1.035+t,0.323),vec(0.32,0.816-t,0.12)],
      head:quat(0.043+t,-0.073,0.01),
      pose:({hip,torsoRot})=>{hip.y=0.985+t;torsoRot.copy(quat(0.01+t,0.082,0.012))},
    };
    this.athletes.draw(m,hero);
    this.ball.position.copy(hero.ball.applyQuaternion(quat(0,yaw)).multiplyScalar(S));
    const zoom=clamp(this.zoom);
    const target=S*(0.993+(1-Math.pow(1-zoom,1.68))*0.768);
    const dist=S*(0.804+Math.pow(1-zoom,1.34)*3.56);
    view.camera.fov=29;
    view.camera.position.set(0,target+0.062,dist+0.061);
    view.camera.lookAt(0,target,0.028);
    view.camera.updateProjectionMatrix();
    view.renderer.render(this.scene,view.camera);
  }
}
