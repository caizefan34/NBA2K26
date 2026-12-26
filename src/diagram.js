import * as T from "three";
import {kitColors} from "./club-kit.js";
import {PI,mesh,canvas,texture,flat,standard} from "./graphics.js";

// A tactical diagram uses numbered counters only. No head, body, clothes,
// skeleton or animation assets are linked to the statistical roster.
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
export class Diagram{
 constructor(scene,m){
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
   mesh(group,this.base,standard("#181c2a",{roughness:.3,metalness:.33}),0,.079,0,true);
   const face=mesh(group,this.top,flat("#fff",{map:numberPlate(uniform,p.number)}),0,.144,0);
   const edge=mesh(group,this.rim,flat(uniform.trim),0,.024,0);edge.rotation.x=-PI/2;
   const item={face,group,key:p.uid};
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
     const {face,group}=this.appearance[p.id];
     group.visible=true;
     const height=p.jump>0?.198*Math.sin(PI*p.jump/.6):0;
     group.position.set(p.x,height,p.z);
     face.rotation.set(-PI/2,Math.atan2(camera.matrixWorld.elements[8],camera.matrixWorld.elements[10]),0,"YXZ");
   }
 }
}
