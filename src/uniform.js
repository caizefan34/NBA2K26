import * as T from "three";
import {vec,canvas,texture,standard,mark2d,TAU} from "./graphics.js";
import {drawMark} from "./crest.js";
import {clamp,mix} from "./clubs.js";

// A split garment. Its open hip sections share the same seams at the front and
// back. They meet in a saddle, then continue as separate cuffs over the knees.
function pattern(hi){
  const seg=hi?48:24;
  const geom=new T.BufferGeometry(),pos=[],uv=[],bones=[],weight=[],idx=[];
  const bands=[
    [.062,.201,.154,0,0],[.056,.207,.157,0,0],[.045,.211,.158,0,0],
    [.014,.218,.160,0,0],[.005,.226,.162,0,0],[-.038,.24,.166,0,0],
    [-.106,.244,.168,0,.062],[-.154,.246,.162,.26,.293],
    [-.198,.245,.152,.58,.584],[-.242,.24,.142,.89,.793],
    [-.271,.234,.135,1,.924],[-.301,.23,.126,1,.988],
    [-.319,.231,.125,1,1],[-.325,.233,.127,1,1],[-.33,.228,.123,1,1],[-.326,.224,.117,1,1]
  ];
  for(const side of [-1,1]){
    for(let j=0;j<bands.length;j++){
      const [height,width,depth,leg,blend]=bands[j];
      for(let i=0;i<=seg;i++){
        const u=i/seg,a=(u-.5)*TAU,c=Math.cos(a),s=Math.sin(a);
        const inside=clamp(-c),v=(.062-height)/.392;
        const crease=Math.sin(a*7+v*4)*.0047+Math.sin(a*4-v*5)*.0038+Math.sin(a*12.4+v*5)*.0027;
        const drape=clamp((v-.17)*3)*(.6+.4*Math.cos(3*v));
        const w=width+crease*drape;
        const x=mix(w*Math.max(0,c),.109+(w-.109)*c,leg);
        const z=(depth+crease*drape)*s-.009*clamp((.5-v)*4);
        const y=height-(j>=6?inside*(1-leg)*.089:0)+drape*.008*Math.sin(a*3)*leg;
        const k=pos.length/3;
        pos.push(x*side,y,z);uv.push(u,1-v);
        bones.push(0,side<0?1:2,0,0);
        weight.push(1-blend,blend,0,0);
        if(i===0||j===0)continue;
        if(j<=6&&(i<=seg/4||i>seg*3/4))continue;
        const prev=k-(seg+1);
        if(side===1)idx.push(prev-1,prev,k,prev-1,k,k-1);
        else idx.push(k,prev,prev-1,k-1,k,prev-1);
      }
    }
  }
  geom.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geom.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geom.setAttribute("skinIndex",new T.Uint16BufferAttribute(bones,4));
  geom.setAttribute("skinWeight",new T.Float32BufferAttribute(weight,4));
  geom.setIndex(idx);geom.computeVertexNormals();
  const normal=geom.getAttribute("normal");
  const smooth=(a,b)=>{
    const n=vec().fromBufferAttribute(normal,a).add(vec().fromBufferAttribute(normal,b)).normalize();
    for(const j of [a,b])normal.setXYZ(j,n.x,n.y,n.z);
  };
  const len=(seg+1)*bands.length;
  for(let j=0;j<bands.length;j++){
    const at=j*(seg+1);
    if(j<=6)for(const k of [seg/4,seg*3/4])smooth(at+k,at+k+len);
    if(j>=6)for(const k of [at,at+len])smooth(k,k+seg);
  }
  return geom;
}
const art=(kit,accent,trim,team)=>texture(canvas(512,384,c=>{
  c.fillStyle=kit;c.fillRect(0,0,512,384);
  c.fillStyle=trim;c.fillRect(225,0,62,384);c.fillRect(0,354,512,29);
  c.fillStyle=accent;c.fillRect(230,0,6,384);c.fillRect(276,0,6,384);
  c.fillRect(0,361,512,6);
  c.fillStyle=kit;c.fillRect(241,0,30,384);
  c.fillStyle=trim;c.fillRect(0,0,512,48);
  c.fillStyle=kit;c.fillRect(0,6,512,33);
  c.fillStyle=accent;c.fillRect(0,11,512,5);
  c.fillRect(0,31,512,4);
  if(!team||!drawMark(c,team.id,322,288,77,71))mark2d(c,313,298,22,accent,kit);
  c.globalAlpha=.1;c.fillStyle="#0d0e1a";
  for(let y=0;y<384;y+=5)for(let x=y%10;x<512;x+=5)c.fillRect(x,y,1,2);
  c.globalAlpha=.11;c.fillRect(0,0,512,51);
}));
const down=vec(0,-1,0);
export class Shorts{
  constructor(root,kit,accent,trim,hi,team){
    const g=pattern(hi),mat=standard("#fff",{map:art(kit,accent,trim,team),roughness:.86,side:T.DoubleSide});
    this.bones=[new T.Bone(),new T.Bone(),new T.Bone()];
    this.mesh=new T.SkinnedMesh(g,mat);
    this.mesh.bind(new T.Skeleton(this.bones),new T.Matrix4());
    this.mesh.bindMode=T.DetachedBindMode;
    this.mesh.frustumCulled=this.mesh.matrixAutoUpdate=false;
    this.mesh.castShadow=this.mesh.receiveShadow=true;
    root.add(this.mesh);
    this.basis=new T.Quaternion();
  }
  waist(base,hip){
    this.mesh.matrix.copy(base);this.mesh.matrixWorldNeedsUpdate=true;
    this.bones[0].matrixWorld.makeTranslation(hip.x,hip.y,hip.z);
  }
  leg(side,top,knee){
    const q=this.basis.setFromUnitVectors(down,vec().subVectors(knee,top).normalize());
    const center=vec(.108*side,-.014,0).applyQuaternion(q);
    const offset=top.clone().sub(center);
    this.bones[side<0?1:2].matrixWorld.makeRotationFromQuaternion(q).setPosition(offset);
  }
}