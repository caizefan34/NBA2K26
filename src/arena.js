import * as T from "three";
import {PI,TAU,mesh,box,tube,vec,loft,quat,standard,flat,billboard,displayFont,texture,canvas,mark2d} from "./graphics.js";
import {buildFloor} from "./floor.js";
import {randomStream} from "./clubs.js";
import {RIM,HEIGHT,clock} from "./simulation.js";

const blue="#0c1424";
function sign(text,bg,fg,sub=""){
  return texture(canvas(1024,128,(c,w,h)=>{
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    c.textAlign="center";c.textBaseline="middle";
    c.font=displayFont(88,true);c.fillStyle=fg;c.fillText(text,sub?351:512,69,sub?586:953);
    if(sub){c.fillStyle=fg;c.font=displayFont(62);c.fillText(sub,821,67,380)}
    c.fillStyle="rgba(0,0,0,.12)";
    for(let i=0;i<h;i+=4)c.fillRect(0,i,w,1);
  }));
}
function buildHoop(root,side,team,quality){
  const group=new T.Group();root.add(group);
  group.position.set(side*RIM,0,0);group.rotation.y=side<0?PI/2:-PI/2;
  const color=standard(team.color),white=standard("#fcfdff"),dark=standard("#121d30"),
    metal=standard("#a5b2cb",{metalness:0.2}),red=standard("#fc4620",{emissive:"#85200c"});
  const glass=standard("#bcecff",{transparent:true,opacity:0.19,roughness:0.19,depthWrite:false,side:T.DoubleSide});
  const m=(mat,w,h,d,x,y,z,s=false)=>box(group,mat,w,h,d,x,y,z,s);
  m(dark,1.35,0.34,1.57,0,0.18,-3.08,true);
  m(color,1.07,1.6,1.18,0,1.17,-2.85,true);
  m(dark,0.87,1.42,0.72,0,2.18,-2.93,true);
  m(dark,0.49,0.23,2.39,0,3.19,-1.72,true);
  for(const x of [-0.27,0.27]){
    tube(group,metal,0.076,vec(x,1.68,-2.69),vec(x,3.19,-1.11));
    tube(group,metal,0.053,vec(x,2.93,-2.7),vec(x,3.57,-0.48));
  }
  m(white,0.64,0.2,0.18,0,3.15,-0.52);
  m(glass,1.84,1.1,0.047,0,3.45,-0.41);
  for(const s of [-1,1]){
    m(white,0.044,1.11,0.065,s*0.92,3.45,-0.41);
    m(white,1.88,0.047,0.075,0,3.45+s*0.55,-0.41);
    m(white,0.044,0.45,0.014,s*0.30,3.29,-0.376);
    m(white,0.63,0.044,0.017,0,3.29+s*0.225,-0.376);
  }
  m(color,1.87,0.099,0.109,0,2.91,-0.41);
  m(red,0.13,0.09,0.21,0,3.02,-0.291);
  const hoop=mesh(group,new T.TorusGeometry(0.23,0.0185,9,44),red,0,HEIGHT,0,true);
  hoop.rotation.x=PI/2;
  const net=new T.Group();group.add(net);net.position.y=HEIGHT;
  const pts=[];
  for(let i=0;i<12;i++)for(let j=0;j<5;j++){
    const r=[0.226,0.209,0.173,0.145,0.142,0.163];
    for(const sign of [-1,1]){
      let a=(i+(j%2)*0.5)/12*TAU;
      pts.push(Math.sin(a)*r[j],-j*0.089,Math.cos(a)*r[j]);
      a+=sign*PI/12;pts.push(Math.sin(a)*r[j+1],-(j+1)*0.089,Math.cos(a)*r[j+1]);
    }
  }
  const ng=new T.BufferGeometry();
  ng.setAttribute("position",new T.Float32BufferAttribute(pts,3));
  net.add(new T.LineSegments(ng,new T.LineBasicMaterial({color:0xfffbee,transparent:true,opacity:0.86})));
  m(dark,0.69,0.61,0.16,0,4.35,-0.5);
  const board=canvas(192,176,()=>{}),tex=texture(board);
  billboard(group,tex,0.67,0.6,0,4.35,-0.415);
  const stanchion=texture(canvas(256,336,(c,w,h)=>{
    c.fillStyle=team.color;c.fillRect(0,0,w,h);
    mark2d(c,128,129,85,"#fff",team.color);
    c.fillStyle="#fff";c.textAlign="center";c.font=displayFont(64);c.fillText("CL 27",128,296,221);
  }));
  billboard(group,stanchion,1.01,1.33,0,1.18,-2.25,0,true);
  let last="";
  return (m)=>{
    const t=m.net[side>0?0:1];
    net.scale.y=1+Math.sin(PI*t/0.55)*0.37;net.rotation.x=Math.sin(t*18)*t*0.41;
    const count=m.cfg.practice||m.phase==="free"?"--":String(Math.ceil(m.clock));
    const game=m.timed||m.cfg.challenge?clock(m.time):m.cfg.practice?"GYM":m.score.join("-");
    if(last===count+game)return;
    last=count+game;
    const c=board.getContext("2d");
    c.fillStyle="#080b10";c.fillRect(0,0,192,176);c.textAlign="center";
    c.fillStyle="#f9cb59";c.font=displayFont(53);c.fillText(game,96,58,180);
    c.fillStyle="#ff361c";c.font=displayFont(100);c.fillText(count,96,161,182);
    tex.needsUpdate=true;
  };
}

function videoBoard(root){
  const surface=canvas(896,320,()=>{}),screen=texture(surface,4),dark=standard("#0d0f16");
  for(const sign of [-1,1]){
    const mount=new T.Group();
    mount.position.set(sign*20.25,4.54,-11.66);mount.rotation.y=-sign*PI/4;
    root.add(mount);
    box(mount,dark,6.48,2.48,.32,0,0,-.16);
    billboard(mount,screen,6.27,2.26,0,0,.016);
  }
  const c=surface.getContext("2d");
  let prev="";
  return m=>{
    const time=m.timed?clock(m.time):m.label,stamp=[m.label,time,...m.score].join("/");
    if(stamp===prev)return;prev=stamp;
    c.fillStyle="#0a0d15";c.fillRect(0,0,896,320);c.textAlign="center";c.textBaseline="middle";
    for(let t=0;t<2;t++){
      const x=t?729:167,team=m.cfg.clubs[t];
      c.fillStyle=team.color;c.fillRect(x-163,0,326,320);
      c.fillStyle="#0006";c.fillRect(x-163,0,326,320);
      c.fillStyle=team.trim;c.fillRect(x-163,296,326,24);
      c.fillStyle="white";c.font=displayFont(64,true);c.fillText(team.id,x,61,280);
      c.font=displayFont(158);c.fillText(m.score[t],x,186,284);
    }
    c.fillStyle="#ff6334";c.font=displayFont(54,true);c.fillText("CL 27",448,61,194);
    c.fillStyle="#ffd059";c.font=displayFont(77);c.fillText(time,448,166,192);
    c.fillStyle="#f0f3fb";c.font=displayFont(44);c.fillText(m.timed?m.label:"PLAY",448,258,193);
    c.fillStyle="#1318252b";for(let i=0;i<320;i+=5)c.fillRect(0,i,896,1);
    screen.needsUpdate=true;
  };
}
function stands(root,team,style,quality){
  const rand=randomStream(532);
  const night=style==="night", gym=style==="gym";
  const bright=night?"#00cfb6":team.color;
  const backing=standard("#182236"), seats=standard("#1b2741"),dark=standard("#0c1120"),
    grey=standard("#667286"),glow=flat("#e1f7ff"),strip=flat(bright);
  const wall=flat(night?"#071224":"#0a101e");
  const lit=flat(night?"#81fbee":"#d9eeff");
  box(root,dark,49,0.44,36,0,-0.235,0);
  const signs=[
    sign("COURTLINE",bright,"#ffffff","27"),
    sign("ALL   GAS     /    ALL   GAME",blue,"#ecefed"),
    sign(team.word,"#ebedf1",blue,team.id),
    sign("C O U R T L I N E     /    2 7","#151c28","#ffc86c"),
  ];
  const placard=sign("HOME    COURT",bright,"#fff",team.id);
  const rosterSign=sign("BASKETBALL    CLUB","#10182a","#eee5d8",team.word);
  const panels=[];
  const crowd=[];
  const maxRows=quality===0?7:12;
  const seatColors=["#192739","#202d44","#232e44","#dadde4","#28354b","#3a4e6c","#f4f1e7",bright,"#121926","#9f7261","#4c5360","#3c4a5d"];
  const skin=["#c48867","#e2b086","#8c5a43","#6b4432","#ab7156"];
  const locations=[[0,0,-9.45,0,36],[-18.35,0,0,PI/2,19],[18.35,0,0,-PI/2,19]];
  const updateBoard=gym?null:videoBoard(root);
  let rear;
  if(gym)locations.push([0,0,9.45,PI,36]);
  for(const x of [-1,1]){
    if(gym){
      for(const z of [-1,1])box(root,backing,.92,15,.92,x*18.34,6.87,z*9.67);
      continue;
    }
    const corner=box(root,dark,8.2,7.8,1.3,x*21,3.64,-12.5);corner.rotation.y=-x*PI/4;
    const top=box(root,backing,8.15,6.75,.79,x*21,10.75,-12.5);top.rotation.y=-x*PI/4;
    billboard(root,signs[0],6.29,.86,x*20.42,6.79,-11.92,-x*PI/4);
    for(let i=0;i<3;i++){
      const rail=box(root,strip,7.1,0.072,0.098,x*20.42,.22+i*2.91,-11.92);rail.rotation.y=-x*PI/4;
    }
  }
  for(const [cx,cy,cz,ry,width] of locations){
    const g=new T.Group();g.position.set(cx,cy,cz);g.rotation.y=ry;root.add(g);
    if(cz>0)rear=g;
    box(g,wall,width+1.1,19,0.3,0,8,-(gym?1.12:15));
    if(gym){
      box(g,backing,width,6,0.3,0,2.9,-0.45);
      for(let i=0;i<width/2-1;i++){
        const x=-width/2+1.6+i*2;
        box(g,seats,1.93,2.21,0.19,x,1.16,-0.25);
        box(g,lit,1.81,1.9,0.1,x,6.95,-0.48);
        box(g,backing,1.97,0.055,0.13,x,6.98,-0.41);
      }
      billboard(g,sign("TRAINING    CENTER",blue,"#f4f0e7",team.id),14,1.74,0,4,-0.2);
      box(g,strip,width,0.07,0.09,0,2.67,-0.21);
      continue;
    }
    for(let row=0;row<maxRows;row++){
      const upper=row>=7;
      const y=0.25+row*0.49+(upper?1.1:0),z=-1.42-row*0.91-(upper?0.9:0);
      const span=width-1+row*1.68;
      box(g,row%2?backing:dark,span,0.54,1,0,y-0.27,z);
      for(let i=0;i<span/0.64-1;i++){
        const x=-span/2+i*0.64+0.58;
        if(Math.abs((x+1.2)%7)<0.61 || rand()<0.044)continue;
        const seat=new T.Vector3(x,y,z).applyAxisAngle(vec(0,1,0),ry).add(g.position);
        crowd.push({seat,ry,top:seatColors[Math.floor(rand()*seatColors.length)],face:skin[Math.floor(rand()*skin.length)],
          height:0.85+rand()*0.27,phase:rand()*TAU,fan:rand()<0.24});
      }
    }
    if(maxRows>7){
      box(g,dark,width+11,1.15,1.1,0,4.19,-7.54);
      for(let x=0;x<Math.floor((width+10)/7);x++){
        const label=billboard(g,signs[(x+1)%4],7,0.81,-(width+10)/2+3.5+x*7,4.18,-6.978);
        panels.push(label);
      }
      box(g,strip,width+11,0.065,0.08,0,4.7,-6.97);
    }
    box(g,wall,width+19,2,1,0,8.69,-13.5);
    for(let i=0;i<12;i++)box(g,glow,2.72,0.144,0.45,(i-5.5)*4.2,8.97,-12.93);
    box(g,lit,width+18,0.072,0.15,0,8.25,-12.93);
    if(ry===0){
      for(const side of [-1,1]){
        for(let j=0;j<11;j++){
          const x=side*(5.32+j*0.8);
          box(g,seats,0.66,0.14,0.61,x,0.48,0.16);
          box(g,backing,0.6,0.72,0.145,x,0.78,-0.1);
          if(j%4!==3){
            crowd.push({seat:vec(x,0.04,-9.25),ry:0,top:side<0?bright:"#ecf2f6",
              face:skin[j%skin.length],height:1.07,phase:rand()*TAU,fan:true});
          }
        }
      }
      box(g,dark,9.42,1.01,0.86,0,0.5,0.79);
      billboard(g,placard,9.34,0.94,0,0.54,1.235);
      for(let i=-3;i<=3;i++){
        box(g,grey,0.45,0.27,0.07,i*1.11,1.14,0.57);
      }
      for(const side of [-1,1]){
        for(let j=0;j<2;j++){
          const x=side*(7.4+j*5.67);
          box(g,dark,5.6,0.65,0.28,x,0.325,1.08);
          const board=billboard(g,signs[(j+(side<0?1:0))%4],5.56,0.61,x,0.338,1.233);
          panels.push(board);
        }
      }
    }else{
      box(g,dark,width-0.1,0.96,0.46,0,0.48,0.23);
      billboard(g,rosterSign,9,0.89,-4.56,0.5,0.469);
      billboard(g,placard,9,0.89,4.56,0.5,0.469);
    }
  }
  if(!crowd.length)return (m,camera)=>{rear.visible=camera.position.z<9.0};
  const body=new T.InstancedMesh(loft([[-0.35,0.16,0.145],[-0.10,0.19,0.14],[0.20,0.202,0.16],[0.27,0.226,0.143],[0.32,0.20,0.136],[0.365,0.07,0.084]],7),standard("#fff"),crowd.length);
  const head=new T.InstancedMesh(new T.IcosahedronGeometry(0.137,quality>0?1:0),standard("#fff"),crowd.length);
  const hair=new T.InstancedMesh(new T.IcosahedronGeometry(0.141,quality>0?1:0),standard("#171924"),crowd.length);
  const arms=new T.InstancedMesh(new T.CylinderGeometry(0.074,0.059,0.57,5),standard("#fff"),2*crowd.length);
  const legs=new T.InstancedMesh(new T.CylinderGeometry(0.087,0.076,0.55,5),standard("#191f32"),2*crowd.length);
  root.add(legs);
  root.add(body,head,hair,arms);
  const dummy=new T.Object3D();
  const place=(obj,i,x,y,z,rx,ry,rz,sx,sy,sz)=>{
    dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz,"YXZ");dummy.scale.set(sx,sy,sz);
    dummy.updateMatrix();obj.setMatrixAt(i,dummy.matrix);
  };
  const animate=(time,cheer,init=false)=>{
    for(let i=0;i<crowd.length;i++){
      const {seat,top,face,phase,height,ry,fan}=crowd[i];
      if(!init&&!fan)continue;
      const v=fan?0.045*Math.sin(phase+time*2.5)+cheer*(0.28+0.11*Math.sin(phase+time*10)):0;
      const base=seat.y+height*0.84+v;
      const tilt=Math.sin(phase)*0.16;
      const brightness=(0.052+0.31*Math.max(0,1-seat.y/5.2))*(0.86+0.14*Math.sin(phase));
      if(init){
        body.setColorAt(i,new T.Color(top).multiplyScalar(brightness));
        head.setColorAt(i,new T.Color(face).multiplyScalar(brightness));
      }
      place(body,i,seat.x,base,seat.z,0.12,ry+tilt*1.8,tilt,1.01+Math.cos(phase)*0.14,height,0.91);
      place(head,i,seat.x,base+0.47*height,seat.z,0,ry,0,0.94,height*1.16,0.98);
      place(hair,i,seat.x,base+0.555*height,seat.z,-0.22,ry,0,0.89+0.13*Math.sin(phase),0.68+0.19*Math.cos(phase),0.99);
      for(let k=0;k<2;k++){
        const side=k===0?-1:1;
        const wave=fan?cheer*(0.8+0.2*Math.cos(time*9+phase)):0;
        const a=i*2+k;
        if(init){
          arms.setColorAt(a,new T.Color(i%3===0?top:face).multiplyScalar(brightness*0.78));
          place(legs,a,seat.x+0.104*side*Math.cos(ry)+Math.sin(ry)*0.171,base-0.42,seat.z+Math.cos(ry)*0.18-side*0.104*Math.sin(ry),-0.8,ry,0,1,1,1);
        }
        place(arms,a,seat.x+Math.cos(ry)*side*0.246,base-0.05+wave*0.51,seat.z-Math.sin(ry)*side*0.246,
          -0.42+wave*0.7+0.4*Math.cos(phase),ry,side*(0.11-0.41*wave),1,height,1);
      }
    }
    for(const o of [body,hair,head,arms])o.instanceMatrix.needsUpdate=true;
    for(const panel of panels)panel.material.color.setScalar(0.92+0.3*cheer);
  };
  animate(0,0,true);let last=-100;
  return (m)=>{
    updateBoard(m);
    if(m.elapsed-last<0.11&&m.elapsed>=last)return;
    last=m.elapsed;animate(m.elapsed,m.led);
  };
}

export function buildArena(scene,team,style,quality){
  const night=style==="night",gym=style==="gym";
  scene.background=new T.Color(gym?"#364354":night?"#080f20":"#0a0f19");
  scene.fog=new T.FogExp2(night?"#0b1027":"#101827",gym?0.008:0.014);
  const group=new T.Group();scene.add(group);
  const hemi=new T.HemisphereLight(night?"#c3e7ff":"#fff4ea",night?"#7967aa":"#c1c2dc",1.29);
  group.add(hemi);
  const sun=new T.DirectionalLight(night?"#ddf3ff":"#fff7ef",1.97);
  sun.position.set(-6.5,18,6);
  if(quality>0){
    sun.castShadow=true;
    sun.shadow.mapSize.setScalar(quality===2?2048:1024);
    Object.assign(sun.shadow.camera,{left:-18,right:18,top:17,bottom:-17,near:1,far:47});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias=0.014;
    sun.shadow.bias=-0.00032;sun.shadow.radius=2;
  }
  group.add(sun);
  const rim=new T.DirectionalLight(night?"#76e2ff":"#d7ebff",1.47);
  rim.position.set(2,5,-9);group.add(rim);
  if(quality>0){
    for(const side of [-1,1]){
      const light=new T.PointLight(night?"#87c9ff":"#ffe7ca",25,21,2);
      light.position.set(side*8.5,9,-6.5);group.add(light);
    }
  }
  buildFloor(group,team,style,quality);
  const crowd=stands(group,team,style,quality);
  const updateClocks=[-1,1].map(s=>buildHoop(group,s,team,quality));
  return (m,camera)=>{crowd(m,camera);for(const update of updateClocks)update(m)};
}
export function basketball(parent,hero=false){
  const map=texture(canvas(1024,512,(c,w,h)=>{
    const rand=randomStream(43);
    c.fillStyle="#de5617";c.fillRect(0,0,w,h);
    for(let i=0;i<56000;i++){
      c.fillStyle=rand()>0.5?"#fd7d29":"#b2390b";
      c.globalAlpha=0.43;c.fillRect(rand()*w,rand()*h,1.6,1.7);
    }
    c.globalAlpha=1;
    for(let i=0;i<2;i++){
      c.save();c.translate(132+i*512,256);c.rotate(-0.16);
      c.font=displayFont(46,true);c.textAlign="center";c.fillStyle="#281611";
      c.fillText("COURTLINE",0,0,192);c.font=displayFont(19);c.fillText("C L    /    2 7",0,24,100);c.restore();
    }
  }));
  const root=new T.Group();parent.add(root);
  const radius=hero?0.122:0.136;
  const ball=mesh(root,new T.SphereGeometry(radius,hero?54:28,hero?36:19),standard("#ffffff",{map,roughness:0.71}),0,0,0,true);
  const seam=standard("#23160f");
  const thickness=radius*(hero?0.016:0.024);
  const circular=new T.TorusGeometry(radius*0.998,thickness,5,54);
  mesh(root,circular,seam);
  mesh(root,circular,seam).rotation.y=PI/2;
  for(const side of [-1,1]){
    const points=[];
    for(let i=0;i<64;i++){
      const a=i/64*TAU, v=vec(Math.cos(a),side*(0.48+0.65*Math.sin(a)**2),Math.sin(a)).normalize();
      points.push(v.multiplyScalar(radius*0.998));
    }
    mesh(root,new T.TubeGeometry(new T.CatmullRomCurve3(points,true),68,thickness,5,true),seam);
  }
  return root;
}
