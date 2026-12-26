import * as T from "three";
import {PI,TAU,box,tube,vec,flat,standard,mesh,canvas,texture,billboard,displayFont} from "./graphics.js";
import {drawMark} from "./crest.js";
import {type} from "./lettering.js";
import {VENUES} from "./venues.js";
import {gameTime} from "./timeboard.js";

const white="#f5f8ff",dark="#080f20";
export const mediaColor=(team)=>team.id==="GSW"?"#113889":team.id==="BOS"?"#005b40":team.id==="NYK"?"#063478":
  team.id==="LAL"?"#421378":team.id==="LAC"?"#082351":team.color;
export function fanBoard(team,color,kind){
  const v=VENUES[team.id],name=v.nickname;
  return texture(canvas(1280,128,(c,w,h)=>{
    const base=[color,dark,white,"#090c15"][kind];
    const ink=kind===2?dark:white;
    c.fillStyle=base;c.fillRect(0,0,w,h);
    if(kind===0||kind===3){
      const g=c.createLinearGradient(0,0,w,0);
      g.addColorStop(0,team.trim+"59");g.addColorStop(.5,base);g.addColorStop(1,team.trim+"59");
      c.fillStyle=g;c.fillRect(0,0,w,h);
      c.save();c.transform(1,0,-.3,1,0,0);
      for(let j=0;j<5;j++)for(const x of [-1,1]){
        c.fillStyle=j%2?"#00000012":"#ffffff0f";c.fillRect(x>0?j*47:1320-j*47,0,36,h);
      }c.restore();
    }
    const title=[name,v.name.toUpperCase(),team.market,v.signature&&v.signature.length>3?v.signature:name][kind];
    const width=Math.min(title.length*(kind===3?72:81),kind===1?1120:886);
    type(c,title,w/2,64,width,kind===1?65:76,kind===3&&team.trim!=="#151922"?team.trim:ink,
      ["italic","bold","block","block"][kind],"",11);
    if(kind!==1)for(const x of [1,-1]){
      const mx=w/2+x*(width/2+112);
      c.save();c.shadowColor="#0007";c.shadowBlur=6;
      drawMark(c,team.id,mx,64,114,103);c.restore();
    }
    c.fillStyle="#06092257";
    for(let i=0;i<128;i+=4)c.fillRect(0,i,w,1);
  }));
}
// The fascia and sideline LEDs share four textures. Redraw just two of the
// canvases on a change in game state. Rewinding a play restores the same cards.
export function boardCue(m){
  const home=m.cfg.homeSide??0;
  if(m.led>0&&(m.scoredBy??m.lastScore?.team)===home){
    if(m.scoredDunk??m.lastScore?.dunk)return "SLAM";
    const points=m.scoredPoints??m.lastScore?.points;
    if(points===3)return "THREE";
    if(points===2)return "BUCKETS";
  }
  if(m.phase==="live"&&m.poss!==home&&m.clock<=7&&m.clock>0&&(!m.timed||m.time>m.clock))return "DEFENSE";
  return "";
}
export function ribbonController(signs,team){
  const tex=[signs[0],signs[2]];
  const original=tex.map(t=>canvas(t.image.width,t.image.height,c=>c.drawImage(t.image,0,0)));
  const highlight=team.id==="CHI"?"#ffffff":team.trim;
  let active="";
  return m=>{
    const cue=boardCue(m);
    if(cue===active)return;
    active=cue;
    for(const [i,t] of tex.entries()){
      const c=t.image.getContext("2d"),w=t.image.width,h=t.image.height;
      c.drawImage(original[i],0,0);
      if(cue){
        c.save();c.fillStyle=i?mediaColor(team):"#050814";c.fillRect(0,0,w,h);
        for(let s of [-1,1]){
          c.save();c.translate(w/2,h/2);c.scale(s,1);c.transform(1,0,-.26,1,0,0);
          for(let j=0;j<5;j++){
            c.fillStyle=j%2?highlight:team.color;c.fillRect(451+42*j,-70,26,140);
          }
          c.restore();
          drawMark(c,team.id,w/2+s*371,64,117,103);
        }
        type(c,cue,640,65,Math.min(cue.length*99,573),85,i?white:highlight,"italic","",11);
        c.fillStyle="#06092255";for(let y=0;y<h;y+=4)c.fillRect(0,y,w,1);
        c.restore();
      }
      t.needsUpdate=true;
    }
  };
}
export function pennant(team,center){
  const v=VENUES[team.id];
  return texture(canvas(320,640,(c,w,h)=>{
    c.beginPath();c.moveTo(0,0);c.lineTo(w,0);c.lineTo(w,h-92);
    c.lineTo(w/2,h);c.lineTo(0,h-92);c.closePath();c.clip();
    c.fillStyle=center?"#eeeae2":mediaColor(team);c.fillRect(0,0,w,h);
    const ink=center?dark:white;
    c.fillStyle=ink;c.fillRect(0,26,w,8);c.fillRect(0,43,w,3);
    type(c,center?v.nickname:team.market,160,112,260,43,ink,"block","",13);
    drawMark(c,team.id,160,306,258,263);
    type(c,team.id,160,486,135,54,ink,"block","",6);
    c.beginPath();c.moveTo(0,531);c.lineTo(w/2,615);c.lineTo(w,531);
    c.strokeStyle=c.fillStyle;c.lineWidth=6;c.stroke();
    const folds=c.createLinearGradient(0,0,w,0);
    for(let i=0;i<13;i++)folds.addColorStop(i/12,i%3===1?"#050b2580":"#070b2324");
    c.fillStyle=folds;c.fillRect(0,0,w,h);
  }));
}
export function stanchionMark(team){
  return texture(canvas(384,512,(c,w,h)=>{
    const v=VENUES[team.id];
    c.fillStyle=team.color;c.fillRect(0,0,w,h);
    c.fillStyle=mediaColor(team);c.fillRect(12,0,w-24,h);
    c.fillStyle=team.trim;c.fillRect(0,36,w,9);c.fillRect(0,h-36,w,9);
    c.save();c.shadowColor="#000a";c.shadowBlur=9;
    drawMark(c,team.id,w*.5,211,291,250);c.restore();
    type(c,v.nickname,w*.5,389,w-52,55,white,"block","",6);
    type(c,v.name,w*.5,442,w-79,20,white,"regular","",4);
  }));
}
function jumbotron(root,team,screen,fans,colors){
  const body=new T.Group();root.add(body);
  const {metal,trim,accent}=colors;
  const halo=team.id==="LAC";
  const circular=["NYK","SAS","PHI","DAL","CHI","POR","MIA"].includes(team.id);
  const large=["GSW","CLE","ATL","LAL","TOR","HOU"].includes(team.id);
  const y=halo?11.15:11.07;
  const w=halo?13.45:circular?5.5:large?6.3:4.46;
  const d=halo?7.58:circular?5.5:large?4.23:3.78;
  const h=halo?3.61:large?4.1:3.48;
  for(const x of [-1,1])for(const z of [-1,1]){
    const dx=(w-.86)*x,dz=(d-.86)*z;
    tube(body,metal,.063,vec(dx,y+h*.5,dz),vec(dx,16.1,dz));
    tube(body,metal,.034,vec(dx,y+h*.5,dz),vec(dx*1.24,16.1,dz*1.17));
  }
  function wrap(map,a,b,at,height,count,solid,inward=false){
    const geo=new T.CylinderGeometry(1,1,height,112,1,true,PI*.5);
    const uv=geo.getAttribute("uv");
    for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*count*(inward?-1:1));
    if(map)map.wrapS=T.RepeatWrapping;
    const mat=map?flat(white,{map,side:inward?T.BackSide:T.FrontSide}):solid;
    const obj=mesh(body,geo,mat,0,at,0);obj.scale.set(a,1,b);return obj;
  }
  if(halo||circular){
    wrap(screen,w,d,y,h,halo?6:4);
    if(halo)wrap(screen,w-.23,d-.23,y,h,6,null,true);
    for(const s of [-1,1]){
      const edge=y+s*h*.5;
      wrap(null,w+.05,d+.05,edge,.09,1,accent);
      wrap(fans[s<0?0:1],w+.12,d+.12,edge+s*.32,.46,halo?9:6);
      wrap(null,w+.12,d+.12,edge+s*.58,.096,1,trim);
      const cap=mesh(body,new T.RingGeometry(halo?.962:0,1,112),metal,0,edge+s*.58,0);
      cap.scale.set(w+.12,d+.12,1);cap.rotation.x=-s*PI/2;
    }
    if(halo){
      for(const s of [-1,1])wrap(fans[0],w-.26,d-.26,y+s*(h*.5+.32),.58,9,null,true);
    }
  }else{
    box(body,metal,w*2,h+.28,d*2,0,y,0);
    for(const s of [-1,1]){
      for(const lateral of [false,true]){
        const z=lateral?w:d,span=(lateral?d:w)*2-.15,angle=lateral?PI*s*.5:s===1?0:PI;
        const xref=lateral?s*(z+.025):0,zref=lateral?0:s*(z+.025);
        billboard(body,screen,span,h,xref,y,zref,angle);
        billboard(body,fans[1],span,.69,xref,y+h*.5+.47,zref,angle);
        billboard(body,fans[0],span,.45,xref,y-h*.5-.352,zref,angle);
      }
      box(body,metal,w*2,.8,2*d,0,y+s*(h*.5+.396),0);
      box(body,accent,2*w+.055,.079,2*d+.055,0,y+s*(h*.5+.04),0);
      box(body,trim,2*w+.133,.087,2*d+.133,0,y+s*(h*.5+.834),0);
      box(body,metal,2*w+.07,.062,2*d+.07,0,y+s*(h*.5+.904),0);
    }
    wrap(fans[3],w*.64,d*.7,y-h*.5-1.157,.64,4);
    const bottom=y-h*.5-1.53;
    mesh(body,new T.CylinderGeometry(1,1,.16,48),metal,0,bottom,0).scale.set(w*.65,1,d*.71);
    const hardware=standard("#212938");
    for(let k=0;k<12;k++){
      const a=TAU*k/12;
      tube(body,hardware,.041,vec(w*.51*Math.cos(a),bottom,-d*.58*Math.sin(a)),
        vec(w*.93*Math.cos(a),bottom+.46,-d*.93*Math.sin(a)));
    }
    const trimRing=mesh(body,new T.TorusGeometry(1,.015,5,80),trim,0,bottom-.081,0);
    trimRing.rotation.x=-PI/2;trimRing.scale.set(w*.601,d*.66,1);
  }
  if(!halo){
    const underside=texture(canvas(768,768,(c,w,h)=>{
      c.fillStyle="#111624";c.fillRect(0,0,w,h);
      for(let i=0;i<58;i++){
        c.fillStyle="#151c2b";c.fillRect(0,14*i,w,6);
      }
      drawMark(c,team.id,w*.5,h*.5,578,578);
    }));
    const badge=mesh(body,new T.CircleGeometry(d*(circular?.89:.6),80),flat("#e2e2ea",{map:underside}),0,
      y-h*.5-(circular?.597:1.631),0);
    badge.rotation.x=PI/2;
  }
  return body;
}
export function scoreDisplays(root,team,fans,quality){
  const v=VENUES[team.id];
  const surface=canvas(1024,384,()=>{}),screen=texture(surface,4),metal=standard("#0d0f16");
  const hung=jumbotron(root,team,screen,fans,{metal,trim:flat(team.trim),accent:flat("#d0deec")});
  for(const sign of [-1,1]){
    const mount=new T.Group();
    mount.position.set(sign*20.25,4.54,-11.66);mount.rotation.y=-sign*PI/4;
    root.add(mount);
    box(mount,metal,6.48,2.48,.32,0,0,-.16);
    billboard(mount,screen,6.27,2.32,0,0,.016);
  }
  const c=surface.getContext("2d");
  let prev="";
  return (m,camera)=>{
    // A virtual camera above the hung board should see the whole playing
    // surface. Keep the hardware in courtside and free-orbit views.
    hung.visible=camera.position.y<7.17;
    const time=m.timed?gameTime(m.time):m.label,stamp=[m.label,time,...m.score].join("/");
    if(stamp===prev)return;prev=stamp;
    c.fillStyle="#060912";c.fillRect(0,0,1024,384);c.textAlign="center";c.textBaseline="middle";
    for(let t=0;t<2;t++){
      const x=t?842:182,club=m.cfg.clubs[t];
      c.fillStyle=mediaColor(club);c.fillRect(x-180,0,360,384);
      c.fillStyle="#0006";c.fillRect(x-180,0,360,384);
      c.fillStyle=club.trim;c.fillRect(x-180,362,360,22);
      drawMark(c,club.id,x-86,83,129,118);
      c.fillStyle=white;c.font=displayFont(67,true);c.fillText(club.id,x+59,86,143);
      c.font=displayFont(188);c.fillText(m.score[t],x,243,309);
    }
    type(c,v.name.toUpperCase(),512,67,252,38,"#f2efea","block");
    c.fillStyle="#ffce4a";c.font=displayFont(110);c.fillText(time,512,187,247);
    c.fillStyle=white;c.font=displayFont(55);c.fillText(m.timed?m.label:"PLAY",512,307,230);
    c.fillStyle="#11162438";for(let i=0;i<384;i+=5)c.fillRect(0,i,1024,1);
    screen.needsUpdate=true;
  };
}
