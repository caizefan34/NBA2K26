import * as T from "three";
import headUV from "./head-uv.bin";
import limbsUV from "./arms-uv.bin";
import shinUV from "./legs-uv.bin";
import amber from "./maps/amber.webp";
import amberN from "./maps/amberN.webp";
import umber from "./maps/umber.webp";
import umberN from "./maps/umberN.webp";

// Albedo and tangent-space relief are packaged offline. Only decode the source
// images once. GPU textures belong to a scene and are released when it closes.
let loading,images;
export function warmSurfaces(){
  return loading??=Promise.all([amber,amberN,umber,umberN].map(async src=>{
    const image=new Image();image.src=src;await image.decode();return image;
  })).then(result=>{images=result});
}
export function surfaces(hi){
  const pairs=[];
  return p=>{
    const dark=p.skin===1||p.skin===3||(p.skin===2&&p.sculpt%2===0);
    const i=dark?2:0;
    if(pairs[i])return pairs[i];
    const map=new T.Texture(images[i]),normalMap=new T.Texture(images[i+1]);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=hi?4:2;
    map.needsUpdate=normalMap.needsUpdate=true;
    const reference=new T.Color(dark?"#583525":"#c69477");
    return pairs[i]={map,normalMap,reference};
  };
}

const lookup=new Map();
function topology(part,hi,index){
  const key=part+(hi?1:0);
  if(lookup.has(key))return lookup.get(key);
  const data={head:headUV,arms:limbsUV,legs:shinUV}[part];
  const uv=new DataView(data.buffer,data.byteOffset,data.byteLength);
  const output=[],sources=[],coords=[],map=new Map();
  let count=0;
  const midpoint=(a,b)=>[(a[0]+b[0])*.5,(a[1]+b[1])*.5];
  const emit=(q,reverse)=>{
    for(const k of reverse?[2,1,0,0,3,2]:[0,1,2,2,3,0]){
      const id=index[count++],[s,t]=q[k],u=Math.round(s),v=Math.round(t);
      const code=id*4294967296+u*65536+v;
      let at=map.get(code);
      if(at===undefined){
        at=sources.length;map.set(code,at);sources.push(id);
        coords.push(u/65535,v/65535);
      }
      output.push(at);
    }
  };
  for(let leg=0;leg<(part==="legs"?2:1);leg++){
    for(let at=0;at<uv.byteLength;at+=16){
      const q=[];
      for(let i=0;i<4;i++)q.push([uv.getUint16(at+4*i,true),uv.getUint16(at+4*i+2,true)]);
      if(part==="head"&&hi){
        const center=midpoint(midpoint(q[0],q[1]),midpoint(q[2],q[3]));
        for(let i=0;i<4;i++)emit([q[i],midpoint(q[i],q[(i+1)%4]),center,midpoint(q[i],q[(i+3)%4])]);
      }else emit(q,part==="legs"&&leg===0);
    }
  }
  if(count!==index.length||sources.length>=65536)throw Error("Inconsistent athlete texture topology");
  const cached={indices:new Uint16Array(output),sources,uv:new Float32Array(coords)};
  lookup.set(key,cached);return cached;
}
// Split vertices at UV seams only after calculating smooth normals. The body
// weights and face profile use exactly the same vertex remap as positions.
export function mapSurface(geo,part,hi=false){
  const {sources,indices,uv}=topology(part,hi,geo.index.array);
  for(const [name,attr] of Object.entries(geo.attributes)){
    const size=attr.itemSize,old=attr.array,arr=new old.constructor(size*sources.length);
    for(let i=0;i<sources.length;i++){
      for(let j=0;j<size;j++)arr[size*i+j]=old[sources[i]*size+j];
    }
    geo.setAttribute(name,new T.BufferAttribute(arr,size,attr.normalized));
  }
  geo.setIndex(new T.BufferAttribute(indices,1));
  geo.setAttribute("uv",new T.BufferAttribute(uv,2));
}
export function finishSurface(material,pair,relief,contrast){
  const {map,normalMap,reference}=pair;
  material.map=map;material.normalMap=normalMap;material.normalScale.setScalar(relief);
  const inject=material.onBeforeCompile;
  const prior=material.customProgramCacheKey();
  material.onBeforeCompile=(shader,renderer)=>{
    inject.call(material,shader,renderer);
    shader.uniforms.referenceTone={value:reference};
    shader.uniforms.poreContrast={value:contrast};
    shader.fragmentShader="uniform vec3 referenceTone;\nuniform float poreContrast;\n"+shader.fragmentShader
      .replace("#include <map_fragment>",`
        vec3 naturalTone=texture2D(map,vMapUv).rgb;
        vec3 pores=clamp(naturalTone/(referenceTone+vec3(.0001)),vec3(.12),vec3(2.13));
        diffuseColor.rgb*=mix(vec3(1.),pores,poreContrast);
      `);
  };
  material.customProgramCacheKey=()=>prior+"-mapped";
}
