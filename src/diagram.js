import * as T from "three";
import {kitColors} from "./club-kit.js";
import {PI,mesh,canvas,texture,flat,standard} from "./graphics.js";

// Only flat markers represent the statistical roster. Both marker designs
// share an identity and move with the same tactical diagram.
function numberPlate(dress,number){
 return texture(canvas(192,192,c=>{
   const circle=(r,fill)=>{
     c.fillStyle=fill;c.beginPath();c.arc(96,96,r,0,2*PI);c.fill();
   };
   circle(96,"#070c19");circle(91,"#fffdf8");circle(86,dress.kit);circle(80,dress.trim);circle(75,dress.kit);
   const shine=c.createLinearGradient(28,0,120,158);
   shine.addColorStop(0,"#ffffff40");shine.addColorStop(.63,"#ffffff03");shine.addColorStop(1,"#0a102521");
   circle(74,shine);
   c.textAlign="center";c.textBaseline="middle";
   c.fillStyle=dress.colored?dress.gold?"#210e48":"#fffbf1":"#10182a";
   c.font='100px Anton, Impact, sans-serif';c.fillText(String(number),96,101,123);
 }));
}
function shirtPlate(kit,p){
 const tex=texture(canvas(320,358,c=>{
   const outline=new Path2D("M95 12 Q160 46 225 12 L272 28 Q260 128 306 148 L297 336 Q155 362 23 336 L14 148 Q60 128 48 28 Z");
   c.lineJoin="round";c.strokeStyle="#080e18";c.lineWidth=17;c.stroke(outline);
   c.strokeStyle="#fff";c.lineWidth=10;c.stroke(outline);c.fillStyle=kit.kit;c.fill(outline);
   c.strokeStyle=kit.trim;c.lineWidth=6;c.stroke(outline);
   c.save();c.clip(outline);
   c.fillStyle=kit.trim;c.fillRect(9,147,29,204);c.fillRect(282,147,29,204);
   const light=c.createLinearGradient(0,0,317,37);
   for(const [x,t] of [[0,"#0009"],[.19,"#fff0"],[.62,"#ffffff13"],[1,"#060f294b"]])light.addColorStop(x,t);
   c.fillStyle=light;c.fillRect(0,0,320,358);c.restore();
   const ink=kit.colored?kit.gold?"#241040":"#fffefb":"#0f172b";
   c.fillStyle=ink;c.textAlign="center";c.textBaseline="middle";
   c.font='57px "Anton", Impact, sans-serif';
   c.fillText(p.backName,160,98,212);
   c.font='189px "Anton", Impact, sans-serif';
   c.strokeStyle=kit.trim;c.lineWidth=9;
   c.strokeText(p.number,160,225,213);c.fillText(p.number,160,225,213);
 }));
 tex.name=p.backName+" #"+p.number;
 return tex;
}
export class Diagram{
 constructor(scene,m,shirts=true){
   this.shirts=shirts;this.token=new T.PlaneGeometry(.94,1.05);
   this.discs=new Map();
   this.scene=scene;this.appearance=[];
   const home=m.cfg.homeSide||0;
   this.colors=m.cfg.clubs.map((team,i)=>kitColors(team,i===home,m.cfg.clubs[home]));
   this.base=new T.CylinderGeometry(.389,.382,.122,36);
   this.top=new T.CircleGeometry(.39,40);
   this.rim=new T.RingGeometry(.392,.416,45);
   this.glow=mesh(scene,new T.RingGeometry(.428,.46,44),flat("#ffa52b"),0,.037,0);
   this.glow.rotation.x=-PI/2;
 }
 equip(p){
   if(this.discs.has(p.uid))return this.discs.get(p.uid);
   const group=new T.Group();
   group.visible=false;
   this.scene.add(group);
   const uniform=this.colors[p.team];
   const disc=new T.Group();group.add(disc);
   mesh(disc,this.base,standard("#181c2a",{roughness:.3,metalness:.33}),0,.079,0,true);
   const face=mesh(disc,this.top,flat("#fff",{map:numberPlate(uniform,p.number)}),0,.144,0);
   const edge=mesh(disc,this.rim,flat(uniform.trim),0,.024,0);edge.rotation.x=-PI/2;
   const back=mesh(group,this.token,flat("#fff",{map:shirtPlate(uniform,p),alphaTest:.44,side:T.DoubleSide}),0,.519,0);
   const item={face,group,disc,back,key:p.uid};
   this.discs.set(p.uid,item);return item;
 }
 draw(m,camera){
   const focus=m.owner||m.all[m.ownerId];
   this.glow.visible=!!focus;
   if(focus)this.glow.position.set(focus.x,.041,focus.z);
   for(const p of m.all){
     const old=this.appearance[p.id];
     if(old?.key!==p.uid){
       if(old)old.group.visible=false;
       this.appearance[p.id]=this.equip(p);
     }
   }
   for(const p of m.all){
     const {face,group,disc,back}=this.appearance[p.id];
     disc.visible=!this.shirts;back.visible=this.shirts;
     if(this.shirts)back.quaternion.copy(camera.quaternion);
     group.visible=true;
     const height=p.jump>0?.198*Math.sin(PI*p.jump/.6):0;
     group.position.set(p.x,height,p.z);
     face.rotation.set(-PI/2,Math.atan2(camera.matrixWorld.elements[8],camera.matrixWorld.elements[10]),0,"YXZ");
   }
 }
}
