import * as T from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {TAU,PI,canvas,texture,mesh,mark2d,displayFont} from "./graphics.js";
import {randomStream} from "./clubs.js";
import {RIM,LENGTH,WIDTH,ARC} from "./simulation.js";

import {art} from "./crest.js";

// Stagger narrow maple strips. Annual rings, flecks and seams are in court
// coordinates, independent of the camera-dependent finish below.
function wood(c,rand,team){
  c.fillStyle="#dcb27f";c.fillRect(-18,-10,36,20);
  const pale=team.index%4===0,parquet=team.id==="BOS";
  const strip=(x,y,size,h)=>{
    const d=rand()*19-10+(pale?6:0);
    c.save();c.translate(x,y);
    c.fillStyle=`rgb(${217+d},${173+d*1.23},${119+d*1.42+(pale?7:0)})`;
    c.fillRect(0,0,size,h);
    c.strokeStyle="rgba(79,50,23,.22)";c.lineWidth=.006;c.strokeRect(0,0,size,h);
    c.fillStyle="rgba(255,243,203,.24)";c.fillRect(0,0,size,.009);
    for(let k=0;k<9;k++){
      const a=h*rand(),b=a+.038*(rand()-.5);
      c.lineWidth=.003+rand()*.009;
      c.strokeStyle=rand()>.38?"rgba(120,66,23,.124)":"rgba(255,237,211,.35)";
      c.beginPath();c.moveTo(0,a);c.bezierCurveTo(size*.3,b-.014,size*.67,b+.013,size,a);c.stroke();
    }
    c.restore();
  };
  if(parquet){
    const side=1.44;
    for(let i=-13;i<=12;i++)for(let j=-7;j<=6;j++){
      c.save();c.translate((i+.5)*side,(j+.5)*side);
      if((i+j)%2)c.rotate(PI/2);
      for(let n=0;n<10;n++)strip(-side*.5,(n-5)*side*.1,side,side*.1);
      c.restore();
    }
  }else for(let row=-64;row<=64;row++){
    const h=.144,y=row*h;
    for(let x=-21.53+rand()*3.48;x<18;){
      const size=1.11+rand()*2.92;
      strip(x,y,size,h);x+=size;
    }
  }
}
// Draw the same team-specific insignia seen on scoreboards, on the floor.
function seal(c,team,ink,paint,paper,circle){
  circle(0,0,2.39,ink);circle(0,0,2.345,paper);circle(0,0,2.28,team.trim);
  circle(0,0,2.207,paint);circle(0,0,1.851,ink);
  circle(0,0,1.809,paint);
  c.save();c.clip();
  c.fillStyle="#ffffff10";
  for(let j=-4;j<=4;j++){
    c.save();c.transform(1,0,-.46,1,j*.54,0);c.fillRect(0,-2.5,.2,5);c.restore();
  }
  c.restore();
  c.save();
  c.scale(.052,.052);c.translate(-50,-39);
  c.fillStyle=team.trim;c.fill(new Path2D(art[team.id]||art.GSW),"evenodd");
  c.restore();
  c.save();
  c.translate(0,.58);c.rotate(-.068);c.transform(1,0,-.19,1,0,0);c.scale(.01,.01);
  c.lineWidth=8;c.strokeStyle=ink;c.fillStyle=paper;c.font=displayFont(115);
  c.textAlign="center";c.textBaseline="middle";c.lineJoin="round";
  c.strokeText(team.id,0,4,246);c.fillText(team.id,0,4,246);
  c.restore();
  for(const s of [-1,1]){
    const text=s>0?team.market:"BASKETBALL CLUB";
    const step=clampStep(2.4/(text.length-1),.144,.277);
    for(let i=0;i<text.length;i++){
      c.save();c.rotate((i-(text.length-1)*.5)*step*s);
      c.translate(0,-s*2.036);c.scale(.01,.01);c.textAlign="center";c.textBaseline="middle";
      c.fillStyle=paper;c.font=displayFont(27);c.fillText(text[i],0,1);c.restore();
    }
    circle(2.021*s,0,.088,team.trim);
  }
}
const clampStep=(k,min,max)=>Math.max(min,Math.min(max,k));
function floorMap(team,style,quality){
  const practice=style==="gym",night=style==="night";
  const w=quality===0?2048:4096,h=w/2;
  const ink="#131f31", paper="#fff8e9",paint=night?"#00a18c":team.color;
  const rand=randomStream(778);
  return texture(canvas(w,h,(c)=>{
    c.translate(w/2,h/2);c.scale(w/36,h/18);
    wood(c,rand,team);
    if(night){
      c.fillStyle="rgba(8,20,39,.83)";c.fillRect(-18,-9,36,18);
    }
    const circle=(x,z,r,fill,start=0,end=TAU)=>{
      c.beginPath();c.arc(x,z,r,start,end);
      if(fill){c.fillStyle=fill;c.fill()}else c.stroke();
    };
    const line=(x,z,x2,z2)=>{c.beginPath();c.moveTo(x,z);c.lineTo(x2,z2);c.stroke()};
    const type=(str,x,z,size,fill,max=20)=>{
      c.font=displayFont(size*100);
      c.save();c.translate(x,z);c.scale(0.01,0.01);c.textAlign="center";c.textBaseline="middle";
      c.fillStyle=fill;c.fillText(str,0,0,max*100);c.restore();
    };
    if(!practice){
      c.fillStyle=night?ink:paint;
      c.fillRect(-18,-9,36,9-WIDTH);c.fillRect(-18,WIDTH,36,9-WIDTH);
      c.fillRect(-18,-WIDTH,18-LENGTH,WIDTH*2);c.fillRect(LENGTH,-WIDTH,18-LENGTH,WIDTH*2);
      c.fillStyle=team.trim;
      for(let i=-1;i<=1;i+=2)c.fillRect(-18,i*8.73-0.065,36,0.13);
    }
    c.lineWidth=0.053;
    const lane=2.435, ft=LENGTH-5.79;
    for(const side of [1,-1]){
      c.save();
      if(side<0)c.rotate(PI);
      const corner=RIM-Math.sqrt(ARC*ARC-6.7*6.7);
      c.beginPath();c.moveTo(LENGTH,-6.7);c.lineTo(corner,-6.7);
      const theta=Math.asin(6.7/ARC);
      c.arc(RIM,0,ARC,PI+theta,PI-theta,true);c.lineTo(LENGTH,6.7);c.closePath();
      c.fillStyle=night?"rgba(111,188,208,.12)":"rgba(255,244,226,.31)";c.fill();
      c.strokeStyle=night?"#96faf1":practice?"#333544":ink;
      c.stroke();
      c.fillStyle=practice?"rgba(115,65,20,.20)":paint;
      c.fillRect(ft,-lane,5.79,lane*2);
      if(!practice){
        c.fillStyle=ink;c.fillRect(ft,-lane,5.79,0.59);c.fillRect(ft,lane-0.59,5.79,0.59);
        c.fillStyle="rgba(255,255,255,.026)";
        for(let j=0;j<6;j++)c.fillRect(ft+j,-lane+0.6,0.5,2*lane-1.2);
      }
      c.strokeStyle=night?"#95f8ee":practice?"#333544":ink;
      circle(ft,0,1.83,null,PI*0.5,PI*1.5);
      c.strokeStyle=practice?ink:paper;
      c.strokeRect(ft,-lane,5.79,lane*2);
      c.setLineDash([0.26,0.23]);circle(ft,0,1.83,null,-PI/2,PI/2);c.setLineDash([]);
      for(const z of [-1,1]){
        line(ft,z*1.83,LENGTH,z*1.83);
        for(let i=0;i<4;i++)line(ft+0.63+i*0.92,z*lane,ft+0.63+i*0.92,z*(lane+0.24));
        line(RIM,z*1.22,RIM+0.39,z*1.22);
      }
      circle(RIM,0,1.22,null,PI/2,PI*1.5);
      line(RIM+0.4,-0.89,RIM+0.4,0.89);
      if(!practice){
        c.save();c.translate(LENGTH+0.94,0);c.rotate(-PI/2);
        type(team.market.split("").join(" "),0,0,1.15,paper,10.83);c.restore();
        type("C O U R T L I N E     /     2 7",-9,-8.21,0.44,paper,9);
        type("PRO   BASKETBALL",8,-8.21,0.44,paper,8);
        for(let j=0;j<4;j++){
          c.save();c.transform(1,0,-0.38,1,0,0);
          c.fillStyle=j===3?paper:paint;c.fillRect(-4+j*0.45,-8.6,0.28,0.77);c.restore();
        }
      }
      c.restore();
    }
    c.lineWidth=0.068;c.strokeStyle=practice?ink:paper;
    c.strokeRect(-LENGTH,-WIDTH,LENGTH*2,WIDTH*2);
    c.strokeStyle=night?"#affff6":ink;
    line(0,-WIDTH,0,WIDTH);
    for(const s of [-1,1]){
      line(-5.72,WIDTH*s,-5.72,(WIDTH-0.88)*s);line(5.72,WIDTH*s,5.72,(WIDTH-0.88)*s);
    }
    if(!practice){
      seal(c,team,ink,paint,paper,circle);
      for(const s of [-1,1]){
        c.save();if(s===-1)c.rotate(PI);
        c.globalAlpha=0.79;
        mark2d(c,2.71,5.91,.361,paint,paper);
        type("COURTLINE",3.99,5.8,.41,night?paper:ink,1.65);
        type("A  R  E  N  A",3.97,6.16,.204,night?paper:ink,1.65);
        c.restore();
      }
    }else{
      c.strokeStyle=ink;circle(0,0,1.83);
      mark2d(c,0,0,1.27,ink,"#e3b585");
      for(const x of [5.15,10.65]){
        for(const z of [-4.8,4.8]){
          c.strokeStyle="rgba(90,52,17,.45)";c.lineWidth=0.026;circle(x,z,0.4);
        }
      }
    }
    // Fine scuffs have low contrast. The changing highlights belong to the varnish.
    c.lineWidth=.005;
    for(let i=0;i<1120;i++){
      c.strokeStyle=i%3?"rgba(77,57,45,.131)":"rgba(255,255,232,.24)";
      const a=rand()*TAU;
      c.beginPath();c.arc(rand()*28-14,rand()*15-7.5,.03+rand()*.18,a,a+.42+rand()*.65);c.stroke();
    }
  }),8);
}

// The light array is evaluated where the reflected view intersects the rig.
// Grain breaks the highlights into board-length streaks, including at oblique
// angles. The planar pass supplies moving reflections of people and signs.
const varnish=`
  varying vec3 vWood;
  float unitNoise(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*.1031);
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  vec3 glaze(vec3 base){
    vec3 eye=cameraPosition-vWood;
    vec2 p=vWood.xz;
    float y=floor(p.y/.144);
    float board=unitNoise(vec2(floor(p.x*.42+fract(1.812*y)),y));
    float pores=unitNoise(floor(p*vec2(2.21,147.)));
    float variance=.65+.39*board+.13*pores;
    vec2 ceiling=p-eye.xz*(12.8/max(eye.y,1.));
    ceiling.x+=.17*pores+.14*board;
    float perimeter=(1.-smoothstep(9.,16.,abs(p.x)))*(1.-smoothstep(5.95,9.,abs(p.y)));
    vec2 fl=abs(ceiling);
    float dist=abs(mod(fl.x,3.86)-1.93);
    float dy=abs(fl.y-10.2);
    float blend=exp(-.019*dy*dy)*(1.-smoothstep(10.,27.,fl.x));
    float narrow=exp(-3.1*dist*dist);
    float lamps=blend*(.225+.478*narrow);
    lamps+=.77*exp(-9.1*dist*dist-.16*dy*dy)*(1.-smoothstep(13.,22.,fl.x));
    // Distant fascia throws a much wider soft band along the two sidelines.
    lamps+=.26*exp(-.005*(fl.y-22.)*(fl.y-22.))*(.51+.49*narrow);
    float grazing=1.-max(0.,normalize(eye).y);
    vec3 sheen=vec3(.9,.93,1.)*lamps*variance*(.147+.175*grazing);
    float edge=smoothstep(6.6,8.87,abs(p.y))+.93*smoothstep(12.2,17.91,abs(p.x));
    return base*mix(.665,.926,perimeter)+sheen*(1.-.365*edge)+vec3(.013,.017,.025)*grazing;
  }
`;
export function buildFloor(root,team,style,quality){
  const mat=new T.MeshPhongMaterial({map:floorMap(team,style,quality),specular:0x161617,shininess:72});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec3 vWood;\n"+shader.vertexShader.replace("#include <project_vertex>",
      "#include <project_vertex>\nvWood=(modelMatrix*vec4(transformed,1.)).xyz;");
    shader.fragmentShader=varnish+shader.fragmentShader.replace("#include <opaque_fragment>",
      "outgoingLight=glaze(outgoingLight);\n#include <opaque_fragment>");
  };
  const obj=mesh(root,new T.PlaneGeometry(36,18),mat);
  obj.rotation.x=-PI/2;obj.receiveShadow=true;
  if(quality>0){
    const mirror=new Reflector(new T.PlaneGeometry(35.96,17.98),{
      textureWidth:quality===2?1024:528,textureHeight:quality===2?576:300,multisample:0,clipBias:.002,
      shader:{...Reflector.ReflectorShader,fragmentShader:`
        uniform sampler2D tDiffuse;
        varying vec4 vUv;
        void main(){
          vec2 p=vUv.xy/vUv.w;
          vec2 d=vec2(.00117,.00356);
          vec3 result=texture2D(tDiffuse,p).rgb*.28;
          for(int i=1;i<=3;i++){
            vec2 v=vec2(d.x*sin(float(i)*1.7),d.y*float(i));
            result+=(texture2D(tDiffuse,p+v).rgb+texture2D(tDiffuse,p-v).rgb)*.12;
          }
          float intensity=.152+.137*(1.-smoothstep(2.,11.,cameraPosition.y));
          gl_FragColor=vec4(result*1.33,intensity);
          #include <colorspace_fragment>
        }`}
    });
    mirror.rotation.x=-PI/2;mirror.position.y=.004;
    mirror.material.transparent=true;mirror.material.depthWrite=false;
    mirror.renderOrder=-1;root.add(mirror);
  }
  return obj;
}
