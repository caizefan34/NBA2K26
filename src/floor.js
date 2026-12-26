import * as T from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {TAU,PI,canvas,texture,mesh,mark2d,displayFont} from "./graphics.js";
import {randomStream} from "./clubs.js";
import {RIM,LENGTH,WIDTH,ARC} from "./simulation.js";

function wood(c,rand){
  c.fillStyle="#ddb079";c.fillRect(-18,-10,36,20);
  for(let row=0;row<86;row++){
    const y=-10+row*0.24;
    for(let x=-22+rand()*3.75;x<18;){
      const size=1.7+rand()*2.6;
      const delta=rand()*20-10;
      c.fillStyle=`rgb(${222+delta},${174+delta},${114+delta})`;
      c.fillRect(x,y,size,0.24);
      c.strokeStyle="rgba(72,42,24,.21)";c.lineWidth=0.009;c.strokeRect(x,y,size,0.24);
      c.lineWidth=0.005;
      for(let r=0;r<19;r++){
        const h=y+0.22*rand(), wobble=rand()*0.034;
        c.strokeStyle=rand()>0.46?"rgba(117,67,33,.115)":"rgba(255,245,210,.25)";
        c.beginPath();c.moveTo(x,h);c.bezierCurveTo(x+size*0.39,h+wobble,x+size*0.72,h-wobble,x+size,h);c.stroke();
      }
      x+=size;
    }
  }
}
function floorMap(team,style,quality){
  const practice=style==="gym",night=style==="night";
  const w=quality===0?2048:4096,h=w/2;
  const ink="#131f31", paper="#fff8e9",paint=night?"#00a18c":team.color;
  const rand=randomStream(778);
  return texture(canvas(w,h,(c)=>{
    c.translate(w/2,h/2);c.scale(w/36,h/18);
    wood(c,rand);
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
      c.fillStyle=ink;
      c.fillRect(-18,-9,36,9-WIDTH);c.fillRect(-18,WIDTH,36,9-WIDTH);
      c.fillRect(-18,-WIDTH,18-LENGTH,WIDTH*2);c.fillRect(LENGTH,-WIDTH,18-LENGTH,WIDTH*2);
      c.fillStyle=paint;
      for(let i=-1;i<=1;i+=2)c.fillRect(-18,i*8.73-0.065,36,0.13);
    }
    c.lineWidth=0.065;
    const lane=2.435, ft=LENGTH-5.79;
    for(const side of [1,-1]){
      c.save();
      if(side<0)c.rotate(PI);
      const corner=RIM-Math.sqrt(ARC*ARC-6.7*6.7);
      c.beginPath();c.moveTo(LENGTH,-6.7);c.lineTo(corner,-6.7);
      const theta=Math.asin(6.7/ARC);
      c.arc(RIM,0,ARC,PI+theta,PI-theta,true);c.lineTo(LENGTH,6.7);c.closePath();
      c.fillStyle=night?"rgba(111,188,208,.12)":"rgba(255,237,207,.22)";c.fill();
      c.strokeStyle=night?"#96faf1":practice?"#333544":ink;
      c.stroke();
      c.fillStyle=practice?"rgba(115,65,20,.20)":ink;
      c.fillRect(ft,-lane,5.79,lane*2);
      if(!practice){
        c.fillStyle=paint;c.fillRect(ft,-lane,5.79,0.59);c.fillRect(ft,lane-0.59,5.79,0.59);
        c.fillStyle="rgba(255,255,255,.045)";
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
        type(team.word,0,0,1.24,paper,11);c.restore();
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
      circle(0,0,2.26,ink);circle(0,0,2.14,paper);circle(0,0,2.04,paint);
      c.lineWidth=0.055;c.strokeStyle=ink;circle(0,0,1.83);
      mark2d(c,0,0,1.58,ink,paint);
      c.save();c.rotate(-0.105);c.transform(1,0,-0.17,1,0,0);
      c.fillStyle=ink;c.fillRect(-2.27,-0.58,4.54,1.25);
      type(team.word,0,0.05,1.04,paper,4.04);
      c.restore();
      for(const s of [-1,1]){
        c.save();if(s===-1)c.rotate(PI);
        c.globalAlpha=0.79;
        type("CL",2.86,5.92,0.49,night?paper:ink,0.86);
        type("27",3.37,5.92,0.49,paint,0.55);
        type("ARENA",4.15,5.92,0.42,night?paper:ink,1.14);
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
    // Long, broken reflections follow the boards in the finish.
    for(let i=0;i<42;i++){
      const x=rand()*32-16;
      for(const side of [-1,1]){
        const z=side*(1.9+rand()*5);
        c.save();c.translate(x,z);c.scale(0.15+rand()*0.32,3+rand()*1.8);
        const g=c.createRadialGradient(0,0,0,0,0,1);
        g.addColorStop(0,`rgba(255,255,245,${0.02+rand()*0.13})`);g.addColorStop(1,"rgba(255,255,255,0)");
        c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
      }
    }
  }),8);
}

export function buildFloor(root,team,style,quality){
  const mat=new T.MeshPhongMaterial({map:floorMap(team,style,quality),specular:0x292724,shininess:36});
  const obj=mesh(root,new T.PlaneGeometry(36,18),mat);
  obj.rotation.x=-PI/2;obj.receiveShadow=true;
  if(quality===2){
    const mirror=new Reflector(new T.PlaneGeometry(35.95,17.98),{
      textureWidth:720,textureHeight:416,multisample:0,clipBias:0.002,
      shader:{...Reflector.ReflectorShader,fragmentShader:`
        uniform sampler2D tDiffuse;
        varying vec4 vUv;
        void main(){
          vec2 p=vUv.xy/vUv.w;
          vec2 d=vec2(0.0016,0.0035);
          vec3 outColor=texture2D(tDiffuse,p).rgb*0.28;
          for(int i=1;i<=3;i++){
            vec2 v=vec2(d.x * sin(float(i)*1.7),d.y*float(i));
            outColor+=(texture2D(tDiffuse,p+v).rgb+texture2D(tDiffuse,p-v).rgb)*0.12;
          }
          gl_FragColor=vec4(outColor,0.17);
          #include <colorspace_fragment>
        }`}
    });
    mirror.rotation.x=-PI/2;mirror.position.y=0.006;
    mirror.material.transparent=true;mirror.material.depthWrite=false;
    mirror.renderOrder=-1;root.add(mirror);
  }
  return obj;
}
