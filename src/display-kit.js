import * as T from "three";
import {CLUB,clamp} from "./clubs.js";
import {displayGarment} from "./garment.js";
import {jerseyMap} from "./jersey.js";
import {kitColors} from "./club-kit.js";
import {prepareMarks,crest} from "./crest.js";
import {disposeTree} from "./graphics.js";
import {arenaStyle,collectorShirt} from "./records.js";
import {leagueName,shirtLabel} from "./players.js";
import {click,esc,ico,icon,go} from "./kit.js";
import {pool,label,rosterDate,positionNames} from "./league.js";

const number=p=>p.jersey==null||p.jersey===""?"—":String(p.jersey);
const club=p=>CLUB[p.teamId]||CLUB.GSW;
const pi=Math.PI;
const btn=(id,text,title)=>click("shirt-"+id,text,"kit-btn",`title="${title}"`);
function displayMarkup(p,roster){
 return `<article class="modal-box kit-room" aria-label="球衣展示" style="${arenaStyle(club(p))}">
  <header class="fp-trim"><b>UNIFORM ROOM</b><span>球衣展示</span>${ico("close","cross","返回档案")}</header>
  <div class="kit-split">
    <section class="kit-stand">
      <div class="kit-decor"><div class="kit-wall"></div><div class="kit-watermark"></div><div class="kit-light"></div>
        <div class="kit-floor"></div></div>
      <canvas aria-label="球衣，左右拖拽旋转，滚轮缩放"></canvas>
      <div class="kit-flat"></div>
      <div class="kit-note">${icon("rotate",20)}<span>拖动旋转　·　滚轮缩放</span></div>
    </section>
    <aside class="kit-info">
      <div class="kit-id"></div>
      ${roster.length>1?`<div class="kit-cycle">${ico("shirt-prev","left","上一件 Z")}<span></span>${ico("shirt-next","right","下一件 X")}</div>`:""}
      <section class="kit-controls">
        <div class="kit-choices">${btn("color","球队色","切换配色 V")}${btn("light","白色","切换配色 V")}</div>
        <div class="kit-choices kit-angle">${btn("back","背面","翻面 F")}${btn("front","正面","翻面 F")}</div>
        <div class="kit-choices kit-zoom">${btn("out","−","缩小 E")}${btn("reset","重置视角","重置 0")}${btn("in","+","放大 Q")}</div>
      </section>
      <small>${esc(rosterDate)}　/　名单背名与号码 · 自绘款式</small>
      ${go("close","返回档案")}
    </aside>
  </div>
 </article>`;
}
function inscription(p,team){
 const name=shirtLabel(p),scale=Math.min(1,11.5/Math.max(1,name.length));
 return `<div class="kit-badge">${crest(team)}<div><b>${team.city}${team.name}</b><span>${team.id}　·　${esc(positionNames[p.pos]||p.pos||"—")}</span></div></div>
   <div class="kit-tag"><strong style="font-size:${scale*100}%">${esc(name)}</strong><b><i>#</i>${esc(number(p))}</b></div>
   <h2>${esc(label(p))}</h2><p>${esc(leagueName(p))}</p>`;
}

// Standalone product viewer. It receives a printed name and number and has
// no skeleton, portrait, athlete mesh or animation clips. Render on demand.
export class UniformRoom{
 constructor(a,p){
   const roster=pool[p.teamId]||[];
   const index=roster.findIndex(q=>String(q.espn)===String(p.espn));
   this.list=p.evolving||index<0?[p]:roster;
   this.index=this.list.length===1?0:index;
   this.a=a;this.dark=true;this.yaw=pi;this.pitch=-.025;this.zoom=1;
   a.showModal("kitRoom",displayMarkup(p,this.list),"shirt-back");
   this.root=a.overlay.querySelector(".kit-room");
   this.canvas=this.find("canvas");this.showText();
   this.events();
   this.init();
 }
 find(sel){return this.root.querySelector(sel)}
 get player(){return this.list[this.index]}
 showText(){
   const p=this.player,t=club(p);
   this.a.cardPlayer=p;
   this.root.dataset.player=String(p.espn||p.id);
   this.root.dataset.print=shirtLabel(p);this.root.dataset.number=number(p);
   this.find(".kit-id").innerHTML=inscription(p,t);this.find(".kit-watermark").textContent=t.id;
   const counter=this.find(".kit-cycle span");
   if(counter)counter.textContent="队内球衣　"+(this.index+1)+" / "+this.list.length;
   this.find(".kit-flat").innerHTML=collectorShirt(p,t,kitColors(t,this.dark,null));
   this.buttons();
 }
 async init(){
   try{
     await Promise.all([prepareMarks(),document.fonts.load("100px Anton","ČĆĢŅJ"),document.fonts.ready]);
     if(this.closed)return;
     const gl=this.canvas.getContext("webgl2",{antialias:true,alpha:true});
     if(!gl)throw Error("WebGL 2 unavailable");
     this.renderer=new T.WebGLRenderer({canvas:this.canvas,context:gl,antialias:true,alpha:true});
     this.renderer.setClearColor(0x000000,0);
     this.renderer.setPixelRatio(clamp(devicePixelRatio,1,2));
     this.camera=new T.PerspectiveCamera(31,1,.05,8);
     this.scene=new T.Scene();
     this.kit=displayGarment();this.scene.add(this.kit.group);
     this.scene.add(new T.HemisphereLight(0xe4eeff,0xa59380,1.03));
     const sun=(x,y,z,color,f)=>{
       const l=new T.DirectionalLight(color,f);l.position.set(x,y,z);this.scene.add(l);
     };
     sun(-1.5,1.85,1.45,0xfff6e8,2.44);sun(1.73,.53,.76,0xccdeff,1.13);
     sun(.86,1.2,-1.4,0xffffff,3.28);
     this.observer=new ResizeObserver(()=>this.size());this.observer.observe(this.canvas);
     this.apply();this.size();
     this.root.classList.add("kit-ready");
     this.root.dataset.render="3d";
   }catch(e){
     if(!this.closed){console.warn("Uniform preview:",e.message);this.fallback()}
   }
 }
 fallback(){
   this.release();this.root.classList.remove("kit-ready");this.root.classList.add("kit-static");
   this.root.dataset.render="flat";this.find(".kit-note span").textContent="静态预览 · 3D 需要 WebGL 2";
   this.find("[data-do=shirt-color]").focus({preventScroll:true});
 }
 events(){
   const c=this.canvas;
   c.onpointerdown=e=>{
     if(!e.isPrimary||e.button!==0)return;
     c.setPointerCapture(e.pointerId);this.x=e.clientX;this.y=e.clientY;
   };
   c.onpointermove=e=>{
     if(!c.hasPointerCapture(e.pointerId))return;
     const dx=e.clientX-this.x,dy=e.clientY-this.y;
     this.x=e.clientX;this.y=e.clientY;
     this.rotate(dx*5.25/Math.min(c.clientWidth,c.clientHeight),dy*.006);
   };
   c.onwheel=e=>{e.preventDefault();this.magnify(-Math.sign(e.deltaY)*.108)};
   c.ondblclick=()=>this.act("reset");
   c.addEventListener("webglcontextlost",()=>{if(!this.closed)this.fallback()});
 }
 apply(){
   if(!this.kit)return;
   const p=this.player,t=club(p),style=kitColors(t,this.dark,null);
   const {fabric,piping,trim,seam}=this.kit;
   const print={number:number(p),shirt:shirtLabel(p),sculpt:t.index};
   const map=jerseyMap(print,t,style,true,true);
   map.wrapS=T.RepeatWrapping;map.name=print.shirt+" #"+print.number;
   fabric.map?.dispose();fabric.map=map;
   trim.color.set(style.trim);
   piping.color.set(style.gold?"#fff":this.dark?style.accent:t.trim);
   seam.color.set(style.kit).multiplyScalar(.64);
   this.render();
 }
 size(){
   if(!this.renderer)return;
   const {clientWidth:w,clientHeight:h}=this.canvas;
   if(w<1||h<1)return;
   this.renderer.setSize(w,h,false);this.camera.aspect=w/h;
   this.camera.updateProjectionMatrix();this.render();
 }
 render(){
   if(!this.renderer||this.closed)return;
   const {camera,kit}=this;
   const focus=(this.zoom-1)*.15;
   camera.position.set(0,focus,1.62/this.zoom*Math.max(1,.785/camera.aspect));
   camera.lookAt(0,focus,0);
   kit.group.rotation.set(this.pitch,this.yaw,0,"XYZ");
   this.renderer.render(this.scene,camera);
 }
 buttons(){
   const set=(id,v)=>this.find("[data-do=shirt-"+id+"]").setAttribute("aria-pressed",String(v));
   set("color",this.dark);set("light",!this.dark);
   set("back",Math.cos(this.yaw)<0);set("front",Math.cos(this.yaw)>=0);
 }
 rotate(dx,dy=0){
   this.yaw=(this.yaw+dx)%(2*pi);this.pitch=clamp(this.pitch+dy,-.62,.62);
   this.buttons();this.render();
 }
 magnify(delta){
   this.zoom=clamp(this.zoom+delta,.78,1.9);this.render();
 }
 act(id){
   if(this.closed)return;
   if(id==="prev"||id==="next"){
     if(this.list.length<2)return;
     this.index=(this.index+(id==="next"?1:-1)+this.list.length)%this.list.length;
     this.showText();this.apply();return;
   }
   if(id==="color"||id==="light"||id==="paint"){
     const dark=id==="paint"?!this.dark:id==="color";
     if(this.dark!==dark){this.dark=dark;this.showText();this.apply()}
     return;
   }
   if(!this.renderer)return;
   if(id==="left"||id==="right")return this.rotate(id==="left"?-.205:.205);
   if(id==="in"||id==="out")return this.magnify(id==="in"?.14:-.14);
   if(id==="reset")this.zoom=1;
   if(id==="flip")id=Math.cos(this.yaw)<0?"front":"back";
   this.yaw=id==="front"?0:pi;this.pitch=-.025;this.buttons();this.render();
 }
 release(){
   this.observer?.disconnect();
   if(this.scene)disposeTree(this.scene);
   const renderer=this.renderer;this.renderer=null;this.kit=null;this.scene=null;
   if(renderer){renderer.dispose();if(!renderer.getContext().isContextLost())renderer.forceContextLoss()}
 }
 dispose(){this.closed=true;this.release()}
}
