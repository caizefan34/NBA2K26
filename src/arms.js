import * as T from "three";
import {armChart,inkStyle} from "./markings.js";
import {mapSurface,finishSurface} from "./surface.js";
import bytes from "./arms.bin";
import {vec,standard} from "./graphics.js";
import {clamp} from "./clubs.js";

const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
const nv=data.getUint32(0,true),nq=data.getUint32(4,true);
const read=(offset,count)=>Float32Array.from({length:count},(_,i)=>data.getFloat32(offset+i*4,true));
const rest=read(8,12),coords=read(56,3*nv),influence=read(56+12*nv,4*nv);
const triangles=[],indices=new Uint16Array(4*nv);
for(let i=0;i<nq;i++){
  const base=56+28*nv+8*i;
  const [a,b,c,d]=[0,2,4,6].map(j=>data.getUint16(base+j,true));
  triangles.push(a,b,c,c,d,a);
}
for(let i=0;i<nv;i++){
  const side=coords[3*i]<0?0:3;
  indices.set([0,1+side,2+side,3+side],i*4);
}
const reference=side=>[0,1,2,3].map(i=>vec(side*rest[i*3],rest[i*3+1],rest[i*3+2]));
const bases=[reference(-1),reference(1)];
const axis=vec(0,1,0),chart=armChart(coords,bases[1]);
const palmFrame=(toward,normal)=>{
  const y=toward.clone().normalize(),x=vec().crossVectors(y,normal).normalize();
  return new T.Matrix4().makeBasis(x,y,vec().crossVectors(x,y));
};
const palmRest=bases.map(([, ,wrist,end],i)=>{
  const axis=end.clone().sub(wrist),sign=i===0?-1:1;
  // Across the knuckles from little finger toward index in the rest pose.
  const normal=vec().crossVectors(axis,vec(-sign*.033,.037,.068)).multiplyScalar(sign);
  return palmFrame(axis,normal).transpose();
});
export const orient=(a,b,c,d,width)=>{
  const from=vec().subVectors(b,a);
  const to=vec().subVectors(d,c);
  const y=to.length()/from.length();
  const inv=new T.Quaternion().setFromUnitVectors(from.normalize(),axis);
  const q=new T.Quaternion().setFromUnitVectors(from,to.normalize());
  const r=inv.clone().invert();
  const out=new T.Matrix4().compose(c,q.multiply(r),vec(width,y,width));
  out.multiply(new T.Matrix4().makeRotationFromQuaternion(inv));
  return out.multiply(new T.Matrix4().makeTranslation(-a.x,-a.y,-a.z));
};
export class UpperBody {
  constructor(root,p,skin,kit,hi,maps,art=null){
    const g=new T.BufferGeometry();
    const vertices=coords.slice();
    // Keep the open seam inside the neck while the shoulders rotate.
    for(let i=0;i<nv;i++){
      const k=i*3;
      // Leave the collar ring exactly at the shared rest coordinates.
      const underArm=clamp((Math.abs(coords[k])-.158)/.072)*clamp((.56-coords[k+1])/.035);
      vertices[k+2]*=1+.034*underArm;
    }
    g.setAttribute("position",new T.BufferAttribute(vertices,3));
    g.setAttribute("skinIndex",new T.BufferAttribute(indices,4));
    g.setAttribute("skinWeight",new T.BufferAttribute(influence,4));
    g.setIndex(triangles);g.computeVertexNormals();
    const color=new T.Color(skin);
    const sleeve=new T.Color(p.team===0?"#151c2b":kit);
    const rgb=new Float32Array(nv*3),hasSleeve=p.sleeve===0||p.sleeve===1;
    for(let i=0;i<nv;i++){
      const k=i*3,x=coords[k],y=coords[k+1];
      const under=clamp((0.665-y)*4)*clamp((.23-Math.abs(x))*7);
      const chin=clamp((y-.594)/.085)*clamp((.109-Math.abs(x))/.051)
        *clamp((coords[k+2]+.027)/.08);
      const base=clamp((.566-y)/.049)*clamp((.131-Math.abs(x))/.053);
      const ink=color.clone().multiplyScalar(1-.13*under-.34*chin-.18*base);

      rgb.set(ink.toArray(),k);
    }
    g.setAttribute("color",new T.BufferAttribute(rgb,3));
    const m=standard("#ffffff",{vertexColors:true,roughness:.465,side:T.DoubleSide});
    this.warmth={value:0};
    if(art){
      const style=inkStyle(p.sculpt+p.face*151);
      const panels=new T.Vector4(...style,hasSleeve?(p.sleeve===1?-1:1):0);
      g.setAttribute("armChart",new T.BufferAttribute(chart,3));
      // Also expose the shared texture to the scene's resource disposer.
      m.armDecoration=art;
      m.onBeforeCompile=shader=>{
        shader.uniforms.sleeveColor={value:sleeve};
        shader.uniforms.artSheet={value:art};
        shader.uniforms.panel={value:panels};
        shader.uniforms.warmth=this.warmth;
        shader.vertexShader="attribute vec3 armChart;\nvarying vec3 coordsArm,restArm;\n"+shader.vertexShader
          .replace("#include <begin_vertex>","#include <begin_vertex>\n restArm=position;coordsArm=armChart;");
        shader.fragmentShader=`varying vec3 restArm,coordsArm;
          uniform vec3 sleeveColor;
          uniform sampler2D artSheet;
          uniform vec4 panel;
          uniform float warmth;
        `+shader.fragmentShader;
        shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
            float h=coordsArm.x;
            float layer=restArm.x<0.?panel.x:panel.y;
            float a=atan(coordsArm.z,coordsArm.y+.000001)-.36;
            float u=clamp(a*.201+.5,.002,.998);
            vec2 xy=vec2(u,clamp(h,.002,.998));
            float idx=max(layer,0.);
            vec2 uvInk=(vec2(mod(idx,4.),floor(idx*.25))+xy)*vec2(.25,.5);
            float work=texture2D(artSheet,uvInk).a*smoothstep(.215,.267,abs(restArm.x))*
              (1.-smoothstep(1.96,2.42,abs(a)))*step(0.,layer)*panel.z;
            vec3 pigment=vec3(.012,.018,.022)+diffuseColor.rgb*vec3(.091,.139,.142);
            diffuseColor.rgb=mix(diffuseColor.rgb,pigment,work);
            float sx=restArm.x*panel.w;
            float top=restArm.y+.85*(sx+.298);
            float bottom=restArm.y+.38*(sx+.542)-.45*(restArm.z-.17);
            float mask=abs(panel.w)*(1.-smoothstep(.401,.404,top))*smoothstep(.188,.191,bottom)*(1.-smoothstep(-.247,-.218,sx));
            float weave=.91+.054*sin(865.*restArm.y);
            float seam=1.-smoothstep(.001,.002,abs(top-.394));
            diffuseColor.rgb=mix(diffuseColor.rgb,sleeveColor*weave+vec3(.024*seam),mask);
          `).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
            float exposed=smoothstep(.175,.25,abs(restArm.x))*(1.-smoothstep(.89,1.04,h));
            roughnessFactor=mix(roughnessFactor-.108*warmth*exposed,.785,mask);
          `);
      };
      m.customProgramCacheKey=()=>"courtline-arm-detail-v1";
    }
    mapSurface(g,"arms");
    finishSurface(m,maps,hi?.44:.34,.53);
    this.bones=Array.from({length:7},()=>new T.Bone());
    const rig=new T.Skeleton(this.bones);
    this.mesh=new T.SkinnedMesh(g,m);
    this.mesh.bind(rig,new T.Matrix4());this.mesh.bindMode=T.DetachedBindMode;
    this.mesh.castShadow=true;this.mesh.receiveShadow=true;this.mesh.frustumCulled=false;
    this.mesh.matrixAutoUpdate=false;
    root.add(this.mesh);
    this.width=(1.047+(p.build??0)*.72)*p.frame;
  }
  body(base,hip,q){
    this.mesh.matrix.copy(base);this.mesh.matrixWorldNeedsUpdate=true;
    this.bones[0].matrixWorld.compose(hip,q,vec(1,1,1));
  }
  arm(side,shoulder,elbow,hand,contact){
    const off=side<0?1:4;
    const [a,b,c,d]=bases[side<0?0:1];
    const wrist=contact?.wrist||vec().lerpVectors(elbow,hand,.755);
    const tip=vec().lerpVectors(elbow,hand,1.263);
    const palm=contact?palmFrame(contact.dir,contact.normal)
      .multiply(palmRest[side<0?0:1]).scale(vec(.96,.88,.93)).setPosition(wrist)
      .multiply(new T.Matrix4().makeTranslation(-c.x,-c.y,-c.z)):orient(c,d,wrist,tip,1);
    const fold=vec().subVectors(shoulder,elbow).normalize().dot(vec().subVectors(wrist,elbow).normalize());
    const tension=clamp((fold+.88)*.76);
    for(const [i,m] of [
      [0,orient(a,b,shoulder,elbow,this.width*(1+.066*tension))],
      [1,orient(b,c,elbow,wrist,this.width)],
      [2,palm]
    ])this.bones[off+i].matrixWorld.copy(m);
  }
}
