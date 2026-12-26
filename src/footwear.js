import * as T from "three";
import {PI,loft,standard,vec,quat} from "./graphics.js";
import {clamp} from "./clubs.js";

// Longitudinal sections are [forward, half width, upper height, spring].
// There is a separate toe box, a narrow waist at the arch, and a raised collar.
const form=[
  [-.103,.002,.032,.012],[-.098,.029,.065,.009],[-.088,.046,.083,.004],
  [-.071,.056,.096,.001],[-.043,.06,.09,0],[-.008,.059,.083,0],
  [.021,.057,.080,.001],[.044,.058,.081,.003],[.066,.059,.063,.005],
  [.087,.061,.047,.004],[.106,.063,.035,.001],[.129,.064,.024,0],
  [.151,.062,.013,.002],[.171,.056,.006,.007],[.191,.043,-.003,.014],
  [.205,.024,-.012,.022],[.211,.002,-.019,.027]
];
const shade=standard("#ffffff",{roughness:.64,vertexColors:true});
const color=(geometry,tint)=>{
  const uv=geometry.attributes.uv,rgb=[];
  for(let i=0;i<uv.count;i++){
    const value=tint(uv.getX(i),uv.getY(i));
    rgb.push(value,value,value);
  }
  geometry.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
  geometry.surface=shade;
  return geometry;
};
export function makeShoes(hi){
  const n=hi?32:16;
  const shell=(outline,roundness)=>{
    const bands=form.map(([z,w,high,rise])=>[z,w,1,0]);
    const g=loft(bands,n,(v,s,c,t,j)=>{
      const [z,w,high,rise]=form[j];
      const [width,low,top]=outline(z,w,high,rise);
      v.x=Math.sign(s)*Math.pow(Math.abs(s),roundness)*width;
      v.z=-(low+top)*.5+(top-low)*.5*Math.sign(c)*Math.pow(Math.abs(c),roundness);
      if(c<-.3&&z>-.074&&z<.016&&top>.05)v.z+=.026*(-c-.3);
    });
    return g.rotateX(PI*.5);
  };
  const shoe=shell((z,w,h,r)=>[w,-.077+r,h],.758);
  const sole=shell((z,w,h,r)=>[w*1.06,-.098+r,-.064+r+.017*clamp((-.013-z)/.082)],.342);
  const rubber=shell((z,w,h,r)=>[w*1.065,-.102+r,-.092+r],.285);
  const heel=shell((z,w,h,r)=>[w*(z<-.018?1.041:.982),-.064+r,
      -.047+r+.078*clamp((.006-z)/.091)],.372);
  const trim=shell((z,w,h,r)=>[w*1.035,-.072+r,-.062+r+.02*clamp((-.04-z)/.065)],.31);
  color(shoe,(u,t)=>{
    const stripe=clamp((Math.abs(u-.5)-.18)*4);
    const grain=.078*Math.cos(t*65)*Math.sin(u*252);
    const suede=t<.29?.57:t>.79?.87:1;
    return (.76+stripe*.22+grain)*suede;
  });
  color(sole,(u,t)=>.91-.36*clamp((.19-t)*6)+.079*Math.cos(t*33));
  return {shoe,sole,rubber,heel,trim};
}

const ink="#10151e",ivory="#f7f6ed";
export function sneakers(parts,g,p,foot,kick,side,colors,air,hi,yaw=side*.121){
  const {shoe,accent,trim}=colors;
  const rot=quat(kick+air*.21,yaw,side*.014);
  const at=(x,y,z)=>vec(x,y,z).applyQuaternion(rot).add(foot);
  const dark=new T.Color(shoe).getHSL({}).l<.51;
  const contrast=p.official?"#444853":dark?ivory:ink;
  const accentInk=accent===shoe?trim:accent;
  const tongue=(p.role??p.index)===1?accentInk:dark?ink:shoe;
  parts.add(g.shoe,foot,1,shoe,rot);
  parts.add(g.sole,foot,1,p.official||(p.role??p.index)===2?ink:"#e6e3dc",rot);
  parts.add(g.rubber,foot,1,(p.role??p.index)===1?trim:ink,rot);
  parts.add(g.heel,foot,1,p.shoe===3?accent:trim,rot);
  parts.add(g.trim,foot,1,p.shoe%2===0?contrast:ink,rot);
  parts.ell(at(0,.053,.08),.034,.013,.082,tongue,rot.clone().multiply(quat(.607)));
  // Twin angular side panels and flat, crossed laces.
  for(let i=0;i<2;i++){
    const z=.013+i*.036;
    parts.ell(at(side*.056,-.011,z),.004,.011,.037, i?trim:accentInk,rot.clone().multiply(quat(-.84,side*.053,0)));
  }
  const lines=hi?6:4;
  const eyelet=(s,i)=>at(s*.026,.092-i*.053/lines,.039+i*.078/lines);
  for(let i=0;i<lines;i++){
    for(const s of [-1,1]){
      parts.link(parts.bar,eyelet(s,i),eyelet(-s,i+1),.0025,.0025,contrast);
      if(hi)parts.ell(eyelet(s,i),.0048,.0035,.005,trim,rot);
    }
  }
  parts.add(parts.cube,at(0,.064,-.095),vec(.025,.054,.008),accentInk,rot);
  if(hi)for(let j=0;j<12;j++){
    const z=-.08+j*.0227;
    parts.add(parts.cube,at(0,-.1+clamp((z-.13)/.08)*.012,z),vec(.092,.005,.006),ink,rot);
  }
}
