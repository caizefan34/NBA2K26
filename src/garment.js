import * as T from "three";
import {clamp} from "./clubs.js";
import {vec,mesh,standard} from "./graphics.js";

const S=(v,a,b)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
const {cos,sin,abs,PI}=Math;
export const underArm=.625,neck=.5;

// Pattern coordinates run from the lower hem to the shoulders, with front
// and back cut separately. The side seams, shoulder seams and openings are
// geometric constraints, not a transparency mask wrapped around a trunk.
export function drape(u,t,side){
  const a=abs(u),q=S(t,underArm,1),arm=S(t,underArm,.925);
  const w=.271-.0135*sin(PI*t)-.094*arm+.009*S(t,.92,1);
  const low=1-S(t,.06,.58);
  const scoop=Math.sqrt(Math.max(0,1-(a/neck)**2));
  const sideFold=sin(16*u+.58*cos(9*t+u)+t*.97);
  const shoulderSlope=.023*S(a,neck,1)*q;
  const x=u*w+.0047*low*sin(t*8-.8)+.0027*low*sin(4*u+6*t)
    +.0039*u*sideFold*cos(t*4.3-1.7);
  // Ease the neckline into the upper third. Its slope must stay below
  // the fabric rise, or the panel doubles back over the logo.
  const cut=clamp((t-.733)/.267);
  const y=.726*t-.358-shoulderSlope-cut*cut*(1.95-.95*cut)*scoop*(side===1?.104:.042)
    +low*(.007*cos(6*u+t)+.003*sin(u*14)-.021*u*u);
  const g=Math.max(0,(t-underArm)/(1-underArm));
  const opening=.078*sin(g*PI)**1.24;
  const envelope=Math.sqrt(Math.max(0,1-u*u));
  const crease=.0081*sin(13*u+2*t+.7*sin(8*t-2*u))+.0056*cos(22*u-t*5+.4*sideFold)
    +.0028*sin(37*u+5*t+1.5*cos(t*4.7+8*u))
    +.002*cos(54*u+3.3*t+sideFold);
  const spread=.25+.8*low+.70*abs(u)**2+.65*S(t,.71,1);
  const z=(.061+.021*cos(PI*(t-.53)))*(1-.45*low)+crease*spread
    +.005*sin(28*(t-u*.25)+2*sideFold)*u*u;
  const depth=envelope*z*(1-S(t,.82,1))+.061*scoop*S(t,.84,1)+opening*u*u;
  return vec(x,y,side*depth);
}

export function panels(across=96,up=80){
  const pos=[],uv=[],rgb=[],indices=[],stride=across+1;
  for(const side of [1,-1]){
    const base=pos.length/3;
    for(let j=0;j<=up;j++)for(let i=0;i<=across;i++){
      const u=i*2/across-1,t=j/up;
      const vertex=drape(u,t,side);
      pos.push(...vertex.toArray());
      // Outside of back is read from -Z. Span both repeats of a single
      // print instead of squeezing or mirroring the name across the join.
      uv.push((side===1?.5:0)+side*u*.25,t);
      const light=.97-.085*Math.pow(abs(u),5)-.068*(1-S(t,.005,.14))-.047*S(t,.92,1);
      rgb.push(light,light,light);
      if(i<across&&j<up){
        const k=base+j*stride+i,n=k+stride;
        if(side===1)indices.push(k,k+1,n,k+1,n+1,n);
        else indices.push(k,n,k+1,k+1,n,n+1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  for(const [k,values,count] of [["position",pos,3],["uv",uv,2],["color",rgb,3]]){
    geo.setAttribute(k,new T.Float32BufferAttribute(values,count));
  }
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

function binding(parent,points,material,radius){
  const path=new T.CatmullRomCurve3(points);
  mesh(parent,new T.TubeGeometry(path,points.length,radius,7,false),material);
}
export function displayGarment(){
  const group=new T.Group();
  const fabric=standard("#ffffff",{roughness:.87,side:T.DoubleSide,vertexColors:true});
  fabric.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`
      #include <map_fragment>
      if(!gl_FrontFacing)diffuseColor.rgb=mix(vec3(.025),diffuseColor.rgb,.21);
    `);
  };
  const trim=standard("#f5c13a"),piping=standard("#f9f4ef");
  const seam=standard("#333333");
  mesh(group,panels(),fabric);
  const line=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
  for(const side of [-1,1]){
    const neckLine=d=>line(96,t=>drape(-neck*cos(t*PI),1-d,side));
    binding(group,neckLine(0),trim,.0069);
    binding(group,neckLine(.0145),piping,.0034);
    binding(group,neckLine(.0215),trim,.0021);
    for(const sign of [-1,1]){
      const cut=dist=>line(80,t=>drape(sign*(1-dist),underArm+(1-underArm)*t,side));
      binding(group,cut(0),trim,.0066);
      binding(group,cut(.046),piping,.0035);
      binding(group,cut(.077),trim,.00195);
    }
    for(const t of [.002,.019,.026])binding(group,line(86,u=>drape(u*2-1,t,side)),seam,t<.01?.00246:.00094);
  }
  return {group,fabric,trim,piping,seam};
}
