import * as T from "three";
import {PI,TAU,vec,standard} from "./graphics.js";
import {HEIGHT,RIM} from "./simulation.js";

// Both sides of a diamond meet at the same knot. Starting coordinates are
// immutable so a seek or reverse step reproduces a swish without integration.
export function netting(parent,side,rim){
  const rows=[.227,.214,.185,.159,.141,.134,.129,.132];
  const knots=[],strands=[],dummy=new T.Object3D();
  const yarn=standard("#fffbee",{roughness:.84,emissive:"#342e24"});
  for(let j=0;j<rows.length;j++){
    for(let i=0;i<12;i++){
      const phase=(i+(j%2)*.5)*TAU/12;
      const r=rows[j],v=j/(rows.length-1);
      knots.push(vec(Math.sin(phase)*r,HEIGHT-v*.478-.014,Math.cos(phase)*r));
      if(j){
        const up=(j-1)*12;
        strands.push([j*12+i,up+i],[j*12+i,up+(i+(j%2?1:11))%12]);
      }
    }
  }
  const strings=new T.InstancedMesh(new T.CylinderGeometry(.0058,.0058,1,5,1,true),yarn,strands.length);
  const loops=new T.InstancedMesh(new T.TorusGeometry(.016,.004,5,8),rim,12);
  for(let i=0;i<12;i++){
    dummy.position.copy(knots[i]);dummy.rotation.set(0,i*PI/6,0);dummy.updateMatrix();loops.setMatrixAt(i,dummy.matrix);
  }
  // Adaptive silhouettes at long range. Without the line core the far net
  // becomes subpixel geometry and flickers between MSAA samples.
  const g=new T.BufferGeometry(),ends=new T.BufferAttribute(new Float32Array(strands.length*6),3);
  g.setAttribute("position",ends);
  const core=new T.LineSegments(g,new T.LineBasicMaterial({color:"#fff6df",transparent:true,opacity:.29}));
  strings.frustumCulled=core.frustumCulled=false;
  parent.add(strings,loops,core);
  const yAxis=vec(0,1,0),direction=vec(),nodes=knots.map(pt=>pt.clone());
  let last=-2;
  return m=>{
    const remaining=m.net[side>0?0:1];
    if(remaining===0&&last===0)return;
    last=remaining;
    const time=.55-remaining;
    const x=side*m.ball.z,z=-side*(m.ball.x-side*RIM);
    const stretch=Math.sin(Math.min(1,time/.295)*PI)*.145;
    const settle=remaining>0?Math.sin(24*time)*Math.min(1,remaining*3)*.041:0;
    for(let i=0;i<knots.length;i++){
      const p=knots[i],v=Math.floor(i/12)/(rows.length-1);
      const node=nodes[i].copy(p);
      node.y-=stretch*v**1.4;
      node.x+=settle*.73*v;
      node.z-=settle*v;
      if(v>0&&remaining>0&&m.ball.type==="net"){
        const dy=node.y-m.ball.y;
        const r=Math.sqrt(Math.max(0,.142**2-dy**2));
        const dx=node.x-x,dz=node.z-z,d=Math.hypot(dx,dz);
        // A moving sphere pushes the closest links out and down. The top ring
        // stays fixed to the 12 steel loops, even during a dunk.
        if(d<r&&d<.0001){
          node.x=x+Math.sin(i*TAU/12)*r;node.z=z+Math.cos(i*TAU/12)*r;
        }else if(d<r){
          const f=(r-d)/d;
          node.x+=dx*f;node.z+=dz*f;
        }
      }
    }
    for(let i=0;i<strands.length;i++){
      const [a,b]=strands[i],u=nodes[a],v=nodes[b];
      direction.subVectors(v,u);
      dummy.position.lerpVectors(u,v,.5);dummy.scale.set(1,direction.length()+.006,1);
      dummy.quaternion.setFromUnitVectors(yAxis,direction.normalize());dummy.updateMatrix();
      strings.setMatrixAt(i,dummy.matrix);
      ends.setXYZ(2*i,u.x,u.y,u.z);ends.setXYZ(2*i+1,v.x,v.y,v.z);
    }
    strings.instanceMatrix.needsUpdate=ends.needsUpdate=true;
  };
}
