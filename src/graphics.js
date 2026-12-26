import * as T from "three";
import {clamp} from "./clubs.js";
export const PI=Math.PI, TAU=Math.PI*2;
export const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const quat=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,"YXZ"));
export const color=(hex,s=1)=>new T.Color(hex).multiplyScalar(s);
export function canvas(w,h,draw){
  const el=document.createElement("canvas");el.width=w;el.height=h;
  const c=el.getContext("2d",{alpha:true});
  draw(c,w,h);
  return el;
}
export function texture(element,aniso=4){
  const t=new T.CanvasTexture(element);
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=aniso;return t;
}
export function standard(hex,props={}){return new T.MeshStandardMaterial({color:hex,roughness:0.72,...props})}
export function flat(hex,props={}){return new T.MeshBasicMaterial({color:hex,...props})}
export function mesh(parent,geo,mat,x=0,y=0,z=0,casts=false){
  const obj=new T.Mesh(geo,mat);obj.position.set(x,y,z);
  obj.castShadow=casts;obj.receiveShadow=casts;parent.add(obj);return obj;
}
export function box(parent,mat,w,h,d,x=0,y=0,z=0,casts=false) {
  return mesh(parent,new T.BoxGeometry(w,h,d),mat,x,y,z,casts);
}
export function tube(parent,mat,r,a,b,segments=10) {
  const obj=mesh(parent,new T.CylinderGeometry(r,r,a.distanceTo(b),segments),mat);
  obj.position.lerpVectors(a,b,0.5);obj.quaternion.setFromUnitVectors(vec(0,1,0),vec().subVectors(b,a).normalize());
  return obj;
}
export function billboard(parent,tex,w,h,x,y,z,rot=0,lit=false,alpha=false){
  const props={map:tex,transparent:alpha};
  const obj=mesh(parent,new T.PlaneGeometry(w,h),lit?standard(0xffffff,props):flat(0xffffff,props),x,y,z);
  obj.rotation.y=rot;
  return obj;
}
export function disposeTree(parent){
  const seen=new Set();
  const release=obj=>{if(obj&&!seen.has(obj)){obj.dispose?.();seen.add(obj)}};
  parent.traverse(o=>{
    release(o.geometry);
    if(o.isInstancedMesh||o.isReflector)release(o);
    if(o.isSkinnedMesh)release(o.skeleton);
    if(o.lightShadow)release(o.lightShadow);
    if(o.shadow)release(o.shadow);
    if(o.material)for(const m of [].concat(o.material)){
      for(const tex of Object.values(m))if(tex?.isTexture)release(tex);
      release(m);
    }
  });
  parent.clear();
}

// Loft elliptical sections along Y, with continuous normals across the UV seam.
// Sections are [height, half-width, half-depth, forward offset, x offset].
export function loft(sections,segments=16,warp=null){
  const positions=[],uv=[],indices=[];
  const y0=sections[0][0], y1=sections.at(-1)[0];
  for(let j=0;j<sections.length;j++){
    const [y,w,d,cz=0,cx=0]=sections[j];
    for(let i=0;i<=segments;i++){
      const u=i/segments,a=(u-0.5)*TAU;
      const v=(y-y0)/(y1-y0);
      const p=vec(cx+Math.sin(a)*w,y,cz+Math.cos(a)*d);
      if(warp)warp(p,Math.sin(a),Math.cos(a),v,j);
      positions.push(p.x,p.y,p.z);uv.push(u,v);
      if(j>0&&i>0){
        const a=j*(segments+1)+i,b=a-segments-1;
        indices.push(b-1,b,a,a,a-1,b-1);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
  g.computeVertexNormals();const normals=g.attributes.normal;
  for(let j=0;j<sections.length;j++){
    const i=j*(segments+1),q=i+segments;
    const blended=vec().fromBufferAttribute(normals,i).add(vec().fromBufferAttribute(normals,q)).normalize();
    for(const k of [i,q])normals.setXYZ(k,blended.x,blended.y,blended.z);
  }
  return g;
}
export function mark2d(c,x,y,r,fill="#fff",ink="#10151e"){
  c.save();c.translate(x,y);c.scale(r/100,r/100);
  c.fillStyle=fill;
  c.beginPath();c.arc(0,0,100,0,TAU);c.fill();
  c.save();c.clip();
  c.rotate(-0.3);c.strokeStyle=ink;c.lineWidth=5.6;
  for(const side of [-1,1]){
    c.beginPath();c.moveTo(-100*side,23*side);c.bezierCurveTo(-36*side,25*side,-4*side,59*side,-9*side,103*side);c.stroke();
  }
  c.beginPath();c.moveTo(-47,-92);c.quadraticCurveTo(57,-30,49,93);c.stroke();
  c.beginPath();c.moveTo(-92,-44);c.quadraticCurveTo(-74,25,18,100);c.stroke();
  c.restore();
  c.save();c.transform(1,0,-0.23,1,0,0);c.fillStyle=ink;
  c.beginPath();c.moveTo(-117,-22);c.lineTo(2,-22);c.lineTo(-7,-4);c.lineTo(134,-4);
  c.lineTo(12,11);c.lineTo(20,24);c.lineTo(-125,24);c.closePath();c.fill();
  c.restore();c.restore();
}
export const displayFont=(px,italic=false)=>`${italic?"italic ":""}${px}px "Anton",Impact,sans-serif`;
export const fit=(n)=>clamp(n,0,1);
