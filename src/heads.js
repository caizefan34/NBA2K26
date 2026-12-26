import * as T from 'three';
import {vec,quat,standard,loft,PI,TAU} from './graphics.js';
import {randomStream,clamp} from './clubs.js';
import {contour,headShape} from "./features.js";
import {mapSurface,finishSurface} from "./surface.js";
import bytes from './sculpts.bin';
import poses from './expressions.bin';

const shapes=["lidDelta","effortDelta","breathDelta","cheerDelta"];
const morphs=new DataView(poses.buffer,poses.byteOffset,poses.byteLength);

const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
const nV=view.getUint32(8,true),nQ=view.getUint32(12,true),count=view.getUint32(4,true);
const index=Array.from({length:nQ*4},(_,i)=>view.getUint16(16+i*2,true));
const origin=16+nQ*8;
const stride=6+nV*7;
const landmark=(offset)=>view.getInt16(offset,true)/1e5;
export const complexion=["#dfa176","#955334","#bc724b","#6e3c29","#efbc8f"];
export const haircuts=["渐层卷发","短寸","蓬松卷发","剃光","短发","束发","短脏辫","低渐层"];
export const beards=["净面","短胡茬","络腮胡","山羊胡"];
const noir="#171316";

// The same face normals and landmark field are used in live play and the locker room.
// A single subdivision pass is reserved for the close-up view.
function geometry(p,hi){
  const id=p.face;
  if(!Number.isInteger(id)||id<0||id>=count)throw new RangeError("Invalid face profile");
  const at=origin+id*stride;
  const other=origin+((id+1+(p.sculpt%11))%count)*stride;
  const shape=headShape(p);
  const blend=.123+(p.sculpt/299)*.343;
  let v=[],quads=[];
  for(let i=0;i<nV;i++){
    const a=at+6+i*6,b=origin+6+i*6;
    const alt=other+6+i*6;
    const morph=k=>landmark(a+k)*(1-blend)+landmark(alt+k)*blend;
    const x=morph(0),y=morph(2),z=morph(4);
    v.push([...contour(p,shape,x,y,z),landmark(b)/.111,landmark(b+2)/.111,landmark(b+4)/.108,
      view.getUint8(at+6+6*nV+i)/255]);
    for(let j=0;j<shapes.length;j++){
      const offset=6*(nV*j+i);
      v[i].push(morphs.getInt16(offset,true)/1e5,morphs.getInt16(offset+2,true)/1e5,
        morphs.getInt16(offset+4,true)/1e5);
    }
  }
  for(let i=0;i<nQ;i++)quads.push(index.slice(i*4,i*4+4));
  if(hi){
    const edges=new Map(),newFaces=[],verts=v.slice();
    const avg=ids=>v[ids[0]].map((_,j)=>ids.reduce((s,i)=>s+v[i][j],0)/ids.length);
    const mid=(a,b)=>{
      const k=Math.min(a,b)*nV+Math.max(a,b);
      if(!edges.has(k))edges.set(k,verts.push(avg([a,b]))-1);
      return edges.get(k);
    };
    const around=Array.from({length:nV},()=>[]);
    for(const face of quads){
      const c=verts.push(avg(face))-1;
      for(let k=0;k<4;k++){
        const a=face[k],b=face[(k+1)%4],d=face[(k+3)%4];
        around[a].push(b);
        newFaces.push([a,mid(a,b),c,mid(a,d)]);
      }
    }
    for(let i=0;i<nV;i++)if(around[i].length>2&&v[i][1]>-.162){
      const smooth=avg(around[i]);
      verts[i]=v[i].map((value,j)=>value*0.61+0.39*smooth[j]);
    }
    v=verts;quads=newFaces;
  }
  const geo=new T.BufferGeometry(),indices=[];
  const pos=new Float32Array(v.length*3), mask=new Float32Array(v.length*4);
  for(let i=0;i<v.length;i++){
    pos.set(v[i].slice(0,3),i*3);mask.set(v[i].slice(3,7),i*4);
  }
  for(const [a,b,c,d] of quads)indices.push(a,b,c,c,d,a);
  geo.setAttribute("position",new T.BufferAttribute(pos,3));
  geo.setAttribute("profileData",new T.BufferAttribute(mask,4));
  shapes.forEach((name,j)=>{
    const attr=new T.BufferAttribute(new Float32Array(3*v.length),3);
    const at=7+j*3;
    for(let i=0;i<v.length;i++)attr.setXYZ(i,v[i][at],v[i][at+1],v[i][at+2]);
    geo.setAttribute(name,attr);
  });
  geo.setIndex(indices);geo.computeVertexNormals();
  return {geo,shape,eye:vec(...contour(p,shape,landmark(at),landmark(at+2),landmark(at+4)))};
}

const cosmetics=`
  varying vec4 vProfile;
  float strandMask=0.;
  uniform float chinType;
  uniform float haircut;
  uniform float headband;
  float grain(vec2 uv){
    vec3 p=fract(vec3(uv.xyx)*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }
  float band(float value, float middle, float width, float soft){
    return 1.-smoothstep(width-soft,width+soft,abs(value-middle));
  }
  float island(vec2 p, vec2 center, vec2 radius){
    vec2 r=(p-center)/radius;return exp(-dot(r,r));
  }
  vec3 surface(vec3 color){
    vec3 f=vProfile.xyz;
    float x=abs(f.x), y=f.y, z=f.z;
    vec2 xy=vec2(x,y);
    float front=smoothstep(.37,.87,z);
    float skinNoise=grain(floor((f.xy+vec2(f.z*.5,0.))*255.));
    float stubble=grain(floor((f.xy+vec2(f.z*.71,0.))*161.));
    float light = .39+.64*pow(max(vProfile.a,0.),.76);
    vec3 base=color*light*(.94+.117*skinNoise);
    vec3 dark=vec3(.008,.005,.006);
    float periorbital=island(xy,vec2(.30,.008),vec2(.235,.115));
    base*=1.-.25*periorbital*front;
    base*=1.-.26*island(xy,vec2(.105,-.482),vec2(.097,.032))*front;
    base*=1.-.17*island(xy,vec2(.04,-.86),vec2(.152,.05))*front;
    float cheek=island(xy,vec2(.413,-.347),vec2(.215,.25));
    base*=mix(vec3(1.),vec3(1.09,.915,.927),front*cheek);
    float lipY=-.714-.016*smoothstep(.18,.31,x);
    float lipAmt=band(y,lipY,.105*(1.-smoothstep(.06,.30,x)),.023)*(1.-smoothstep(.24,.33,x))*front;
    base=mix(base,base*vec3(.88,.53,.69)+vec3(.012,.003,.004),lipAmt);
    base*=1.-.52*front*band(y,lipY,.009,.012)*(1.-smoothstep(.185,.31,x));
    float u=clamp((x-.112)/.44,0.,1.);
    float browHeight=.115+.103*u-.087*u*u+.024*sin(4.3*u)-.06*smoothstep(.60,1.,u);
    float brow=band(y,browHeight,.043-.022*u,.014)*smoothstep(.07,.15,x)*(1.-smoothstep(.47,.58,x));
    base=mix(base,dark,front*brow*(.69+.31*stubble));
    float crease=band(y,.073-.019*pow(abs(x-.33)*5.,2.),.006,.008)*island(xy,vec2(.31,.05),vec2(.172,.079));
    base*=1.-front*crease*.42;
    float hairline=.584-.048*x+.071*smoothstep(.28,.48,x)-.37*smoothstep(.43,.66,x)
        -.28*(1.-smoothstep(.08,.61,z))-.38*(1.-smoothstep(-.29,.16,z))-.39*(1.-smoothstep(-.77,-.37,z));
    float fade=haircut==3.?0.:smoothstep(hairline-.052,hairline+.015,y+.021*stubble)*smoothstep(-.71,-.49,y);
    strandMask=fade;
    if(haircut==1.)fade*=.76;
    if(haircut==7.){
      float sideFade=smoothstep(.02,.35,y-hairline+.025*stubble);
      fade*=.36+.64*sideFade;
      float part=band(f.x-.28*z+.142*y,-.45,.013,.006)*smoothstep(.49,.76,y)*smoothstep(.12,.65,z);
      fade*=1.-part*.89;
    }
    float jawLine=-.961+.13*x+.42*smoothstep(.24,.719,x)+.32*(1.-smoothstep(.1,.58,z));
    float beard=(1.-smoothstep(jawLine-.04,jawLine+.025,y))*smoothstep(-.27,.162,z)*smoothstep(-1.35,-1.09,y);
    float mustache=band(y,-.565-.18*x,.047,.018)*smoothstep(.004,.078,x)*(1.-smoothstep(.25,.353,x))*front;
    float soulPatch=island(xy,vec2(0.,-.89),vec2(.075,.086))*front;
    if(chinType==0.)beard=0.;
    else if(chinType==1.)beard=(max(max(beard,mustache),soulPatch))*.36;
    else if(chinType==2.)beard=max(max(beard,mustache),soulPatch);
    else beard=max(max(beard*(1.-smoothstep(.21,.344,x)),mustache),soulPatch);
    strandMask=max(strandMask,beard*.94);
    base=mix(base,dark,clamp(max(beard*(.78+.215*stubble),fade*(.93+.07*stubble)),0.,1.));
    if(haircut==5.){
      float strand=.5+.5*cos(32.*f.x-.4*z);
      float locks=.7+.32*sin((z+y)*60.+4.7*sin(32.*f.x));
      base=mix(base,vec3(.032,.021,.019)*locks*(.18+strand),fade);
    }
    if(haircut==4.){
      float strand=.38+.1*abs(sin(92.*f.x+z*9.+y*13.))+.43*skinNoise;
      base=mix(base,vec3(.052,.022,.011)*strand,fade*.89);
    }
    if(headband>0.){
      float h=y-.432-.058*z+.019*f.x;
      float fabric=1.-smoothstep(.107,.114,abs(h));
      float edge=band(abs(h),.081,.005,.004);
      vec3 white=vec3(.91,.87,.77),ink=vec3(.014,.019,.032);
      vec3 cloth=headband==1.?white:ink;
      vec3 contrast=headband==1.?ink:white;
      float mark=(1.-smoothstep(.043,.051,abs(f.x-h*.24)))*band(h,0.,.036,.004)*front;
      cloth=mix(cloth,contrast,max(mark,.14*edge));
      base=mix(base,cloth*(.82+.17*skinNoise+.045*sin(341.*h)),fabric);
    }
    float throat=(1.-smoothstep(-1.57,-1.08,y))*(1.-smoothstep(.59,.88,z));
    return mix(base,color*mix(.857,.73,smoothstep(-1.57,-1.23,y)),throat);
  }
`;
function skinMaterial(p,hi){
  const mat=standard(complexion[p.skin],{roughness:hi?.498:.47});
  mat.color.multiplyScalar(1+headShape(p).tone*.66);
  const collar=mat.userData.collar=new T.Matrix3();
  const gloss=mat.userData.gloss={value:0};
  const moods=mat.userData.moods=new T.Vector4(0,0,0,0);
  mat.onBeforeCompile=shader=>{
    shader.uniforms.gloss=gloss;
    shader.uniforms.collar={value:collar};
    shader.uniforms.moods={value:moods};
    shader.uniforms.chinType={value:p.beard??0};
    shader.uniforms.haircut={value:p.hair};
    shader.uniforms.headband={value:p.band?1+p.team:0};
    shader.vertexShader=`
      attribute vec4 profileData;
      attribute vec3 lidDelta,effortDelta,breathDelta,cheerDelta;
      uniform vec4 moods;
      varying vec4 vProfile;
      uniform mat3 collar;
      float neckWeight(vec3 p){
        return 1.-max(smoothstep(-.164,-.076,p.y),smoothstep(.057,.088,p.z));
      }
    `+shader.vertexShader
      .replace("#include <beginnormal_vertex>",`#include <beginnormal_vertex>
        objectNormal=mix(objectNormal,collar*objectNormal,neckWeight(position));`)
      .replace("#include <begin_vertex>",`#include <begin_vertex>
        vProfile=profileData;
        transformed+=moods.x*lidDelta+moods.y*effortDelta+moods.z*breathDelta+moods.w*cheerDelta;
        transformed=mix(transformed,collar*transformed,neckWeight(position));`);
    shader.fragmentShader="uniform float gloss;\n"+cosmetics+"\n"+shader.fragmentShader
      .replace("#include <color_fragment>","#include <color_fragment>\n diffuseColor.rgb=surface(diffuseColor.rgb);")
      .replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
          float grainMask=grain(floor(vProfile.xy*184.));
          vec2 faceUv=vec2(abs(vProfile.x),vProfile.y);
          float sweat=(island(faceUv,vec2(.202,.312),vec2(.55,.203))+
                    island(faceUv,vec2(.399,-.16),vec2(.241,.153))+
                    island(faceUv,vec2(.022,-.084),vec2(.122,.246)))*
                    smoothstep(.42,.805,vProfile.z)*gloss;
          roughnessFactor=mix(max(.239,roughnessFactor-.055*grainMask-.147*sweat),.89,strandMask);
      `);
  };
  mat.customProgramCacheKey=()=>"courtline-skin-2";
  return mat;
}
const smooth=(lo,hi,x)=>{const t=clamp((x-lo)/(hi-lo));return t*t*(3-2*t)};
function scalp(x,y,z){
  x=Math.abs(x);
  const temple=smooth(.43,.66,x)*.37;
  const edge=.584-.048*x+.071*smooth(.28,.48,x)-temple
    -.28*(1-smooth(.08,.61,z))-.38*(1-smooth(-.29,.16,z))-.39*(1-smooth(-.77,-.37,z));
  return y-edge;
}
// Raise the scalp surface along its own normals. Keep the hairline on the
// underlying sculpt and sample curl centers on the resulting surface.
function haircut(g,p,hi){
  const style=p.hair;
  if(style===3)return [];
  const {position:v,normal:n,profileData:f}=g.attributes;
  const rng=randomStream(47+p.sculpt*711+p.face*51);
  const volume=[.012,.0017,.030,0,.009,.005,.008,.006][style];
  const pos=vec(),normal=vec(),w=new Float32Array(v.count);
  const isCurly=style===0||style===2||style===6;
  for(let i=0;i<v.count;i++){
    const x=f.getX(i),y=f.getY(i),z=f.getZ(i);
    if(y<-.68)continue;
    const roots=scalp(x,y,z);
    const mask=smooth(.015,.165,roots)*smooth(-.44,.15,y);
    w[i]=mask;
    if(mask<.01)continue;
    pos.fromBufferAttribute(v,i);normal.fromBufferAttribute(n,i);
    const rise=style===4?smooth(.12,.96,y)*(.58+.4*(x+.8)):isCurly?.5+.5*smooth(.12,.84,y):1;
    const ridge=style===4?.0014*Math.sin(39*x+4*y+4*z):style===5?.006*Math.cos(32*x-.4*z):0;
    const d=mask*(volume*rise+ridge+(rng()-.36)*(isCurly?.004:.0013));
    pos.addScaledVector(normal,d);
    v.setXYZ(i,pos.x,pos.y,pos.z);
  }
  g.computeVertexNormals();
  const tufts=[];
  if(!isCurly)return tufts;
  const total=style===6?(hi?112:59):hi?1600:46,tri=[];
  let sum=0;
  for(let i=0;i<g.index.count;i+=3){
    const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);
    if(Math.min(w[a],w[b],w[c])<.38)continue;
    const x=vec().fromBufferAttribute(v,a),y=vec().fromBufferAttribute(v,b),z=vec().fromBufferAttribute(v,c);
    const normal=vec().crossVectors(y.clone().sub(x),z.clone().sub(x));
    if(normal.y<0||x.y<.032)continue;
    sum+=normal.length()*(.3+smooth(.015,.102,x.y));
    tri.push({x,y,z,normal:normal.normalize(),sum});
  }
  if(!sum)return tufts;
  let j=0;
  for(let i=0;i<total;i++){
    const pick=sum*(i+rng())/total;
    while(j<tri.length-1&&tri[j].sum<pick)j++;
    const {x,y,z,normal}=tri[j];
    const u=rng(),v=rng(),s=Math.sqrt(u);
    const at=vec().addScaledVector(x,1-s).addScaledVector(y,s*(1-v)).addScaledVector(z,s*v);
    const scale=smooth(.025,.092,at.y);
    if(p.band && at.y < .069)continue;
    if(style===6){tufts.push({at,normal});continue}
    const size=(hi?.0062:.013)*(style===0?.97:1.6)*(.84+rng()*.65)*(.15+.85*scale);
    at.addScaledVector(normal,size*(rng()*.57-.48));
    tufts.push({at,size:vec(size,size*1.04,size*.94),color:new T.Color(noir).multiplyScalar(.7+rng()*.5),
      rotation:quat(u*6,v*6,i*.47)});
  }
  return tufts;
}

export function createHead(p,hi,maps){
  const {geo,eye,shape}=geometry(p,hi);
  if(shape.beard)facialHair(geo,p,shape);
  const fur=haircut(geo,p,hi);
  const locks=p.hair===6?shortLocks(fur,p,hi):null;
  const tufts=locks?[]:fur;
  mapSurface(geo,"head",hi);
  const mat=skinMaterial(p,hi);
  finishSurface(mat,maps,hi?.41:.36,.55);
  return {geo,mat,eye,tufts,locks};
}

export function drawHead(parts,head,p,at,rotation,hi,torso,pose,look){
  const {blink,strain,jaw,cheer}=pose;
  head.mat.userData.moods.set(blink*.89,strain,jaw,cheer);
  const relative=rotation.clone().invert().multiply(torso);
  head.mat.userData.collar.setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(relative));
  const here=(a)=>a.clone().applyQuaternion(rotation).add(at);
  const q=(alt)=>rotation.clone().multiply(alt);
  const ell=(x,y,z,rx,ry,rz,col,extra=rotation)=>parts.ell(here(vec(x,y,z)),rx,ry,rz,col,extra);
  parts.add(head.geo,at,1,"#fff",rotation,head.mat);
  if(head.locks){
    const {geometry,material}=head.locks;
    material.userData.bend.set(p.pose?.ax||0,p.pose?.az||0,p.pose?.turn||0);
    parts.add(geometry,at,1,"#fff",rotation,material);
  }
  ell(0,-.077-.0024*jaw,.067,.033,.013+.004*jaw,.015,"#251312");
  for(const side of [-1,1]){
    const x=head.eye.x*side,y=head.eye.y,z=head.eye.z;
    const retract=.00296*blink;
    ell(x,y,z-retract,.0155,.0151,.0163,"#c6b3a2");
    const bx=x+.0023*look.x,by=y+.0015*look.y-.0011*blink;
    const bz=z-retract-.00019*look.x*look.x;
    ell(bx,by,bz+.01545,.0064,.0065,.00148,"#180f0c");
    ell(bx,by+.00008,bz+.01588,.00555,.00555,.00129,p.face===2||p.face===7?"#5c624F":"#553828");
    ell(bx,by+.00017,bz+.0167,.0031,.0031,.00081,"#0b0b0b");
    if(hi){
      ell(bx-.00196,by+.00142,bz+.01786,.00112,.00102,.00072,"#fffbea");
      ell(bx+.0021,by+.00089,bz+.01769,.00063,.00058,.00053,"#b7c9d9");
    }
  }
  for(const f of head.tufts)parts.add(parts.oval,here(f.at),f.size,f.color,q(f.rotation));
  if(p.hair===5){
    ell(0,.085,-.091,.049,.035,.044,noir);
    for(let j=-4;j<=4;j++){
      const offset=j*.0097;
      ell(offset,.093-Math.abs(offset)*.36,-.103,.014,.033,.036-Math.abs(offset)*.22,"#201917",q(quat(-.5,0,offset*-9)));
    }
  }
}


// Extend the lower jaw's own vertices. Beard growth must taper out before the
// eyelids, cheeks, lips and the fixed collar seam.
function facialHair(geo,p,shape){
  const {position:v,normal:n,profileData:f}=geo.attributes;
  const rng=randomStream(1944+23*p.sculpt),at=vec(),normal=vec();
  for(let i=0;i<v.count;i++){
    const x=Math.abs(f.getX(i)),y=f.getY(i),z=f.getZ(i);
    if(y>-.412||v.getY(i)<-.138||z<-.25)continue;
    const line=-.961+.13*x+.42*smooth(.24,.719,x)+.32*(1-smooth(.1,.58,z));
    const edge=smooth(-.2,.22,z)*(1-smooth(line-.19,line-.03,y))*smooth(-1.23,-1.07,y);
    const mask=p.beard===3?edge*(1-smooth(.21,.34,x)):edge;
    if(!mask)continue;
    const depth=shape.beard*mask*(.317+.68*(1-smooth(-1.04,-.456,y)))*(.78+.32*rng());
    at.fromBufferAttribute(v,i);normal.fromBufferAttribute(n,i);
    at.addScaledVector(normal,depth);
    v.setXYZ(i,at.x,at.y-depth*.23,at.z);
  }
  geo.computeVertexNormals();
}

// Sweep fine tapered ropes directly from the sampled scalp surface. A per-vertex
// tip weight lets the ends lag behind a sudden cut without moving the roots.
function shortLocks(roots,p,hi){
  const rng=randomStream(2626+27*p.sculpt),positions=[],bend=[],indices=[],colors=[];
  const rings=hi?11:6,sides=hi?8:5;
  const ink=new T.Color("#201918"),light=new T.Color("#4a3125");
  for(const {at,normal} of roots){
    const root=at.clone().addScaledVector(normal,-.004);
    const length=(.039+.053*rng())*(p.band?.73:1);
    const radius=.0053+.004*rng(),phase=rng()*TAU;
    const right=vec(normal.z,0,-normal.x).normalize();
    const out=vec(normal.x,.16,normal.z).normalize();
    const q=rng()*2-1,base=positions.length/3;
    const curve=new T.CatmullRomCurve3([
      root,at.clone().addScaledVector(normal,.018),
      at.clone().addScaledVector(out,.026).addScaledVector(right,.014*q).add(vec(0,.015,.004)),
      at.clone().addScaledVector(out,.034).addScaledVector(right,.025*q).add(vec(0,.033-length,.005))
    ]);
    const axes=curve.computeFrenetFrames(rings,false);
    const tipTint=(p.sculpt%3===0?.49:.12)*rng();
    for(let j=0;j<=rings;j++){
      const t=j/rings,o=curve.getPointAt(t);
      const r=radius*(.85+.16*Math.sin(phase+t*TAU*3.5))*(1-.26*t)*(j===rings?.22:1);
      for(let i=0;i<sides;i++){
        const theta=TAU*i/sides+t*.78;
        const point=o.clone().addScaledVector(axes.normals[j],r*Math.cos(theta)).addScaledVector(axes.binormals[j],r*Math.sin(theta));
        positions.push(point.x,point.y,point.z);bend.push(t*t);
        const tint=ink.clone().lerp(light,tipTint*t).multiplyScalar(.54+.43*t+.25*rng());
        colors.push(tint.r,tint.g,tint.b);
        if(j){
          const a=base+(j-1)*sides+i,b=base+(j-1)*sides+(i+1)%sides;
          indices.push(a,b,a+sides,a+sides,b,b+sides);
        }
      }
    }
  }
  const geometry=new T.BufferGeometry(),material=standard("#ffffff",{vertexColors:true,roughness:.91,side:T.DoubleSide});
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute("lag",new T.Float32BufferAttribute(bend,1));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const inertia=material.userData.bend=vec();
  material.onBeforeCompile=s=>{
    s.uniforms.inertia={value:inertia};
    s.vertexShader="attribute float lag;\nuniform vec3 inertia;\n"+s.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
      transformed.xz-=.014*lag*inertia.xy;
      transformed.xz+=.135*lag*inertia.z*vec2(-position.z,position.x);
    `);
  };
  material.customProgramCacheKey=()=>"twists-v1";
  return {geometry,material};
}