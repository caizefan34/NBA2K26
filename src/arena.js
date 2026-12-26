import * as T from "three";
import {PI,TAU,mesh,box,tube,vec,loft,quat,standard,flat,billboard,displayFont,texture,canvas} from "./graphics.js";
import {leather} from "./leather.js";
import {sections} from "./rafters.js";
import {VENUES} from "./venues.js";
import {fanBoard,mediaColor,stanchionMark,pennant,scoreDisplays} from "./displays.js";
import {netting} from "./net.js";
import {architecture,courtside,seating} from "./architecture.js";
import {grandstand} from "./spectators.js";
import {buildFloor} from "./floor.js";
import {randomStream} from "./clubs.js";
import {RIM,HEIGHT,IN,FT} from "./court.js";
import {clock} from "./simulation.js";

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
  const glass=standard("#bcecff",{transparent:true,opacity:0.145,roughness:0.128,depthWrite:false,side:T.DoubleSide});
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
  m(glass,6*FT,3.5*FT,0.047,0,3.45,-.405);
  for(const s of [-1,1]){
    m(white,0.044,1.11,0.065,s*0.92,3.45,-0.41);
    m(white,1.88,0.047,0.075,0,3.45+s*0.55,-0.41);
    m(white,0.044,0.45,0.014,s*0.30,3.29,-0.376);
    m(white,0.63,0.044,0.017,0,3.29+s*0.225,-0.376);
  }
  m(color,1.87,0.099,0.109,0,2.91,-0.41);
  m(red,0.13,0.09,0.21,0,3.02,-0.291);
  const hoop=mesh(group,new T.TorusGeometry(9*IN+.012,.012,10,64),red,0,HEIGHT-.012,0,true);
  hoop.rotation.x=PI/2;
  // Articulated spring plate and support stays below the ring.
  m(red,.204,.129,.064,0,2.995,-.346);
  for(const x of [-1,1]){
    tube(group,red,.012,vec(x*.069,2.965,-.34),vec(x*.166,3.042,-.155));
    m(dark,.029,.03,.018,x*.076,2.991,-.308);
    m(dark,.048,.099,.113,x*.903,2.902,-.402);
    const edge=m(color,.061,.31,.103,x*.911,3.021,-.404);
    edge.rotation.z=-x*.027;
  }
  const updateNet=netting(group,side,red);
  const led=flat("#ff3424");
  const amber=flat("#ffb31b");
  const amberStrip=m(amber,1.794,.021,.012,0,3.917,-.373);
  const horn=[];
  for(const s of [-1,1]){
    horn.push(m(led,.022,1.058,.011,s*.885,3.45,-.374));
    horn.push(m(led,1.795,.022,.011,0,3.45+s*.514,-.374));
  }
  m(dark,0.69,0.61,0.16,0,4.35,-0.5);
  const board=canvas(192,176,()=>{}),tex=texture(board);
  billboard(group,tex,0.67,0.6,0,4.35,-0.415);
  const stanchion=stanchionMark(team);
  billboard(group,stanchion,1.01,1.33,0,1.18,-2.25,0,true);
  let last="";
  return (m)=>{
    updateNet(m);
    const buzz=!m.cfg.practice&&m.timed&&m.time<=0;
    amberStrip.visible=!m.cfg.practice&&m.clock<=0&&!buzz;
    for(const strip of horn)strip.visible=buzz;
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

function stands(root,team,style,quality){
  const rand=randomStream(532);
  const night=style==="night", gym=style==="gym";
  const bright=night?"#00ac9a":mediaColor(team);
  const backing=standard("#182236"), seats=standard(VENUES[team.id].seat),dark=standard("#0c1120"),
    grey=standard("#667286"),glow=flat("#e1f7ff"),strip=flat(bright);
  const wall=flat(night?"#071224":"#0a101e");
  const lit=flat(night?"#81fbee":"#d9eeff");
  box(root,dark,49,0.44,36,0,-0.235,0);
  const signs=[0,1,2,3].map(kind=>fanBoard(team,bright,kind));
  const placard=signs[0],rosterSign=signs[1];
  const panels=[];
  const crowd=[];
  const maxRows=quality===0?7:14;
  const seatColors=["#26364b","#606577","#232635","#f4efec","#4c668b","#c39469","#f4f1e7",bright,"#202b37","#98514b","#b5c6d7","#586375",bright,bright,team.trim,"#181818","#c1c5cb","#b8a780","#242234","#fdfbf2"];
  const skin=["#c48867","#e2b086","#8c5a43","#6b4432","#ab7156"];
  const locations=[[0,0,-9.45,0,36],[-18.35,0,0,PI/2,19],[18.35,0,0,-PI/2,19]];
  const updateBoard=gym?null:scoreDisplays(root,team,signs,quality);
  const flags=gym?[]:[pennant(team,false),pennant(team,true)];
  let rear;
  locations.push([0,0,9.45,PI,36]);
  for(const x of [-1,1]){
    if(gym){
      for(const z of [-1,1])box(root,backing,.92,15,.92,x*18.34,6.87,z*9.67);
      continue;
    }
    const corner=box(root,dark,8.2,7.8,1.3,x*21,3.64,-12.5);corner.rotation.y=-x*PI/4;
    const top=box(root,backing,8.15,6.75,.79,x*21,10.75,-12.5);top.rotation.y=-x*PI/4;
    billboard(root,signs[0],6.29,.86,x*20.42,6.79,-11.92,-x*PI/4);
    const rotation=-x*PI/4;
    box(root,grey,7.2,.084,.084,x*20.42,12.54,-11.92).rotation.y=rotation;
    for(const i of [-1,0,1]){
      const offset=i*2.29;
      const flag=billboard(root,flags[+!i],1.92,i?3.94:4.5,
        x*20.42+offset*Math.cos(rotation),i?10.56:10.28,-11.92-offset*Math.sin(rotation),rotation,false,true);
      flag.material.color.setScalar(.78);
    }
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
    const furniture=seating(g,VENUES[team.id].seat,quality);
    const fanWall=team.id==="LAC"&&cx>0;
    const rows=fanWall?quality===0?12:20:maxRows;
    for(let row=0;row<rows;row++){
      const upper=!fanWall&&row>=7;
      const y=0.25+row*(fanWall?.592:.49)+(upper?1.1:0),z=-1.42-row*(fanWall?.704:.91)-(upper?.9:0);
      const span=width-1+row*(fanWall?1.06:1.68);
      box(g,row%2?seats:dark,span,fanWall?.61:.54,fanWall?.72:1,0,y-(fanWall?.30:.27),z);
      if(!fanWall)furniture.aisle(y,z,span,upper);
      for(let i=0;i<span/0.64-1;i++){
        const x=-span/2+i*0.64+0.58;
        const aisle=(x+1.2)/7;
        if(Math.abs(aisle-Math.round(aisle))<.062)continue;
        furniture.chair(x,y,z);
        if(rand()<(fanWall?.011:.045))continue;
        const seat=new T.Vector3(x,y,z).applyAxisAngle(vec(0,1,0),ry).add(g.position);
        crowd.push({seat,ry,rear:cz>0,top:fanWall&&rand()>.19?(rand()<.12?"#bd1430":"#e4ecff"):seatColors[Math.floor(rand()*seatColors.length)],face:skin[Math.floor(rand()*skin.length)],
          height:0.881+rand()*.26,phase:rand()*TAU,fan:fanWall||rand()<.41});
      }
    }
    if(!fanWall&&maxRows>7){
      box(g,dark,width+11,1.15,1.1,0,4.19,-7.54);
      for(let x=0;x<Math.floor((width+10)/7);x++){
        const label=billboard(g,signs[(x+1)%4],7,0.81,-(width+10)/2+3.5+x*7,4.18,-6.978);
        panels.push(label);
      }
      box(g,strip,width+11,0.065,0.08,0,4.7,-6.97);
    }
    if(fanWall){
      box(g,backing,width+23,2.16,.4,0,13.27,-14.84);
      for(let i=-2;i<=2;i++)billboard(g,sign(i===0?"THE  WALL":i%2?"L A   C L I P P E R S":"INTUIT  DOME",blue,"#eaf1ff"),7.21,1.13,i*7.25,13.62,-14.48);
    }else{
      box(g,wall,width+19,2,1,0,8.69,-13.5);
      sections(g,8.58,width,cz<0?0:cx>0?6:cz>0?10:16,team);
      for(let i=0;i<12;i++)box(g,glow,1.76,.084,.24,(i-5.5)*4.2,8.97,-12.93);
      box(g,lit,width+18,0.072,0.15,0,8.25,-12.93);
    }
    if(ry===0){
      for(const side of [-1,1]){
        for(let j=0;j<11;j++){
          const x=side*(5.32+j*0.8);
          box(g,seats,0.66,0.14,0.61,x,0.48,0.16);
          box(g,backing,0.6,0.72,0.145,x,0.78,-0.1);
          if(j%4!==3){
            crowd.push({seat:vec(x,0.04,-9.25),ry:0,top:rand()<.25?"#141d29":side<0?bright:"#d0d5e9",
              face:skin[j%skin.length],height:1.11,phase:rand()*TAU,fan:true,reserve:true,visitor:side>0});
          }
        }
      }
      box(g,dark,9.42,1.01,0.86,0,0.5,0.79);
      billboard(g,placard,9.34,0.94,0,0.54,1.235);

      for(const side of [-1,1]){
        for(let j=0;j<2;j++){
          const x=side*(7.4+j*5.67);
          box(g,dark,5.6,0.65,0.28,x,0.325,1.08);
          const board=billboard(g,signs[(j+(side<0?1:0))%4],5.56,0.61,x,0.338,1.233);
          panels.push(board);
        }
      }
    }else if(ry===PI){
      // Front row on the camera side. A low break in the boards leaves room
      // for the sideline slogan instead of covering it with a black slab.
      box(g,dark,width-.18,.29,.219,0,.145,.219);
      for(const s of [-1,1]){
        for(let j=0;j<21;j++){
          const u=s*(.57+j*.717+.3*Math.floor(j/6));
          furniture.chair(u,.015,-.135,true);
          if(rand()>.09)crowd.push({seat:vec(-u,.022,9.59),ry:PI,rear:true,top:seatColors[Math.floor(rand()*seatColors.length)],
            face:skin[j%5],height:.92+rand()*.13,phase:rand()*TAU,fan:rand()<.48});
        }
        box(g,dark,5.9,.46,.19,s*12.41,.355,.363);
        billboard(g,signs[1],5.84,.411,s*12.41,.359,.467);
      }
    }else{
      box(g,dark,width-0.1,0.96,0.46,0,0.48,0.23);
      billboard(g,rosterSign,9,0.89,-4.56,0.5,0.469);
      billboard(g,placard,9,0.89,4.56,0.5,0.469);
    }
    furniture.finish();
  }
  if(!crowd.length)return (m,camera)=>{rear.visible=camera.position.z<9.0};
  courtside(root,crowd,team,quality);
  const updateRoof=architecture(root,team,night,quality);
  // Keep the first few rows in the floor spill, then let the house lights
  // set the exposure of the bowl independently of the playing surface.
  const house=night?.78:({LAL:.43,BKN:.49,NYK:.65,MIN:.7,SAS:.66,BOS:1.07,CHI:.94}[team.id]??1);
  const updateFans=grandstand(root,crowd,quality,house);
  return (m,camera)=>{
    rear.visible=camera.position.z<8.87||m.tour||camera.position.y>7.34&&camera.position.z>11.9&&camera.position.z<18.2;
    updateRoof(camera);updateBoard(m,camera);updateFans(m,rear.visible);
    for(const panel of panels)panel.material.color.setScalar(.98+.27*m.led);
  };
}

export function buildArena(scene,team,style,quality){
  const night=style==="night",gym=style==="gym";
  scene.background=new T.Color(gym?"#364354":night?"#080f20":"#0a0f19");
  scene.fog=new T.FogExp2(night?"#0b1027":"#101827",gym?0.008:0.014);
  const group=new T.Group();scene.add(group);
  const hemi=new T.HemisphereLight(night?"#c3e7ff":"#fff4ea",night?"#7967aa":"#bdc4db",1.04);
  group.add(hemi);
  const sun=new T.DirectionalLight(night?"#ddf3ff":"#fff7ef",2.25);
  sun.position.set(-6.5,18,6);
  if(quality>0){
    sun.castShadow=true;
    sun.shadow.mapSize.setScalar(quality===2?3072:1536);
    Object.assign(sun.shadow.camera,{left:-18,right:18,top:17,bottom:-17,near:1,far:47});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias=.009;
    sun.shadow.bias=-.00021;sun.shadow.radius=2;
  }
  group.add(sun);
  const rim=new T.DirectionalLight(night?"#76e2ff":"#d7ebff",1.57);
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
  const root=new T.Group();parent.add(root);
  const radius=hero?.122:.126;
  mesh(root,new T.SphereGeometry(radius,hero?64:40,hero?44:28),standard("#ffffff",leather()),0,0,0,true);
  return root;
}
