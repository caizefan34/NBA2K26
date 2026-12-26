import * as T from "three";
import {mapSurface,finishSurface} from "./surface.js";
import bytes from "./legs.bin";
import {orient} from "./arms.js";
import {vec,standard} from "./graphics.js";
import {clamp} from "./clubs.js";

const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
const count=data.getUint32(0,true),faces=data.getUint32(4,true);
const floats=(off,n)=>Float32Array.from({length:n},(_,i)=>data.getFloat32(off+4*i,true));
const rest=floats(8,9),vertices=floats(44,3*count),influence=floats(44+12*count,count);
const joints=[-1,1].map(sign=>Array.from({length:3},(_,i)=>vec(sign*rest[i*3],rest[i*3+1],rest[i*3+2])));
const geometry=()=>{
  const g=new T.BufferGeometry(),indices=[];
  const v=new Float32Array(6*count),weights=new Float32Array(8*count),skin=new Uint16Array(8*count);
  for(let leg=0;leg<2;leg++){
    const offset=leg*count;
    for(let i=0;i<count;i++){
      const j=offset+i,f=3*i;
      const y=vertices[f+1],t=clamp(y/rest[4]);
      // Taper the hidden portion inside the shorts, keeping the knee silhouette.
      const size=1-.77*clamp((y+.362)/.116);
      const x=rest[3]*t,z=rest[5]*t;
      v.set([(x+(vertices[f]-x)*size)*(leg?1:-1),y,z+(vertices[f+2]-z)*size],3*j);
      weights[j*4]=1-influence[i];weights[j*4+1]=influence[i];
      skin[j*4]=leg*2;skin[j*4+1]=leg*2+1;
    }
    for(let f=0;f<faces;f++){
      const [a,b,c,d]=[0,2,4,6].map(j=>data.getUint16(44+16*count+f*8+j,true)+offset);
      if(leg)indices.push(a,b,c,c,d,a);
      else indices.push(c,b,a,a,d,c);
    }
  }
  g.setAttribute("position",new T.BufferAttribute(v,3));
  g.setAttribute("skinWeight",new T.BufferAttribute(weights,4));
  g.setAttribute("skinIndex",new T.BufferAttribute(skin,4));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
};
export class Legs {
  constructor(scene,p,skin,trim,maps){
    const g=geometry();
    const rgb=new Float32Array(count*6);
    for(let leg=0;leg<2;leg++){
      const compress=(p.role??p.index)===2||(p.role??p.index)===4||((p.role??p.index)===0&&leg);
      const base=new T.Color(compress?"#191e2d":skin);
      for(let i=0;i<count;i++){
        const y=vertices[3*i+1],z=vertices[3*i+2];
        const shadow=clamp((y+.48)*5.3)*.29;
        const under=clamp((.045-z)*18)*.093;
        base.clone().multiplyScalar(1-shadow-under).toArray(rgb,(leg*count+i)*3);
      }
    }
    g.setAttribute("color",new T.BufferAttribute(rgb,3));
    this.rig=new T.Skeleton(Array.from({length:4},()=>new T.Bone()));
    const cloth=standard("#ffffff",{vertexColors:true,roughness:.71,side:T.DoubleSide});
    // The sock follows the deformed shin in rest space, including the cuff and knit.
    cloth.onBeforeCompile=shader=>{
      shader.uniforms.sockTrim={value:new T.Color(trim)};
      shader.uniforms.sockTop={value:[-.692,-.745,-.663,-.70,-.728][(p.role??p.index)]};
      shader.vertexShader="varying vec3 restLeg;\n"+shader.vertexShader
        .replace("#include <begin_vertex>","#include <begin_vertex>\n restLeg=position;");
      shader.fragmentShader="varying vec3 restLeg;\nuniform vec3 sockTrim;\nuniform float sockTop;\n"+shader.fragmentShader
        .replace("#include <color_fragment>",`#include <color_fragment>
          float t=sockTop-restLeg.y+.033*restLeg.z;
          float knit=.91+.023*sin(restLeg.x*1040.+restLeg.z*230.);
          float stripe=1.-smoothstep(.0045,.0059,abs(t-.017));
          stripe+=1.-smoothstep(.0015,.0028,abs(t-.034));
          vec3 sock=mix(vec3(.94,.925,.895)*knit,sockTrim,stripe)*(1.-.19*clamp((t-.065)*11.,0.,1.));
          diffuseColor.rgb=mix(diffuseColor.rgb,sock,smoothstep(-.001,.001,t));`);
    };
    cloth.customProgramCacheKey=()=>"courtline-sock";
    mapSurface(g,"legs");
    finishSurface(cloth,maps,.31,.4);
    this.mesh=new T.SkinnedMesh(g,cloth);
    this.mesh.bind(this.rig,new T.Matrix4());this.mesh.bindMode=T.DetachedBindMode;
    this.mesh.castShadow=this.mesh.receiveShadow=true;
    this.mesh.frustumCulled=false;this.mesh.matrixAutoUpdate=false;scene.add(this.mesh);
    this.width=.96+p.build*.6+(p.frame-1)*.3;
  }
  pose(base,side,hip,knee,foot){
    if(side<0){this.mesh.matrix.copy(base);this.mesh.matrixWorldNeedsUpdate=true}
    const off=side<0?0:2;
    const [a,b,c]=joints[off/2];
    this.rig.bones[off].matrixWorld.copy(orient(a,b,hip,knee,this.width));
    this.rig.bones[off+1].matrixWorld.copy(orient(b,c,knee,foot,this.width));
  }
}
