import * as T from "three";
import {routes,lineColor} from "./guide.js";

// Court-space ribbon. Depth testing leaves shoes, the ball, markers and
// uniforms in front of the drawing, also on the reverse sideline camera.
// One streaming buffer, one draw call. Never include it in reflections.
const stroke=new T.Color("#0a1931");
const colors=Object.fromEntries(Object.entries(lineColor).map(([k,v])=>[k,new T.Color(v)]));
export class ChalkLines{
 constructor(scene){
   const geometry=this.geometry=new T.BufferGeometry();
   for(const name of ["position","color"]){
     this[name]=new T.BufferAttribute(new Float32Array(12288*3),3).setUsage(T.DynamicDrawUsage);
     geometry.setAttribute(name,this[name]);
   }
   geometry.setDrawRange(0,0);
   this.mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,
      depthWrite:false,opacity:.887,toneMapped:false,fog:false,forceSinglePass:true}));
   this.mesh.frustumCulled=false;this.mesh.visible=false;this.mesh.layers.set(1);
   this.mesh.name="Live play routes";this.mesh.renderOrder=4;
   scene.add(this.mesh);
 }
 vertex(x,z){
   const c=this.tint;
   this.position.setXYZ(this.size,x,this.height,z);
   this.color.setXYZ(this.size,c.r,c.g,c.b);
   this.size++;
 }
 strip(x,z,u,v,width){
   const dx=u-x,dz=v-z,k=width/(Math.hypot(dx,dz)||1);
   const a=-dz*k,b=dx*k;
   this.vertex(x+a,z+b);this.vertex(x-a,z-b);this.vertex(u+a,v+b);
   this.vertex(x-a,z-b);this.vertex(u-a,v-b);this.vertex(u+a,v+b);
 }
 ring(x,z,radius,width){
   let u=x+radius,v=z;
   for(let i=1;i<=22;i++){
     const theta=i*Math.PI/11,a=x+radius*Math.cos(theta),b=z+radius*Math.sin(theta);
     this.strip(u,v,a,b,width);u=a;v=b;
   }
 }
 line(path,border){
   const {from:p,to:q,kind,quiet}=path,ball=kind==="ball",pass=kind==="pass",screen=kind==="screen";
   const dx=q.x-p.x,dz=q.z-p.z,r=Math.max(.001,Math.hypot(dx,dz));
   const x=dx/r,z=dz/r;
   const start=pass||ball?.56:.38,end=r-(pass?.52:screen?.18:.12);
   const width=(quiet?.028:pass?.056:ball?.065:.047)+(border?.024:0);
   this.tint=border?stroke:colors[kind];
   this.height=border?.027:.032;
   if(screen&&r<1.04){
      this.ring(q.x,q.z,.53,width);return;
   }
   if(end<=start+.12)return;
   const at=(a,b)=>this.strip(p.x+a*x,p.z+a*z,p.x+b*x,p.z+b*z,width);
   if(pass)for(let i=start;i<end;i+=.502)at(i,Math.min(end,i+.29));
   else at(start,end-.035);
   const u=p.x+end*x,v=p.z+end*z;
   const head=quiet?.266:.423,spread=quiet?.167:.239;
   if(screen)this.strip(u-z*.49,v+x*.49,u+z*.49,v-x*.49,width*1.14);
   else for(const side of [-1,1]){
       this.strip(u,v,u-x*head-z*spread*side,v-z*head+x*spread*side,width*1.04);
   }
   if(ball&&r>2.16)this.ring(q.x,q.z,.318,width*.59);
 }
 draw(m,enabled){
   const mesh=this.mesh;
   if(!enabled||m.phase!=="live"){mesh.visible=false;return}
   if(mesh.visible&&m.elapsed>=this.last&&m.elapsed-this.last<.028)return;
   this.last=m.elapsed;this.size=0;
   const list=routes(m);
   for(const outline of [true,false])for(const path of list)this.line(path,outline);
   mesh.visible=this.size>0;
   if(!mesh.visible)return;
   for(const attribute of [this.position,this.color]){
     attribute.clearUpdateRanges();attribute.addUpdateRange(0,this.size*3);attribute.needsUpdate=true;
   }
   this.geometry.setDrawRange(0,this.size);
 }
}
