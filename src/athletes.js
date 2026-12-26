import {UpperBody} from "./arms.js";
import {createHead,drawHead,complexion as skins} from "./heads.js";
import * as T from "three";
import {Legs} from "./legs.js";
import {Shorts} from "./uniform.js";
import {PI,vec,quat,loft,standard,canvas,texture,displayFont,mark2d} from "./graphics.js";
import {clamp,mix} from "./clubs.js";

const IVORY="#fffdf3", INK="#141b28", ONYX="#15151c";
const up=vec(0,1,0), identity=quat();
const scaleVec=(s)=>typeof s==="number"?vec(s,s,s):s;
const pos=(a,x,y,z)=>a.clone().add(vec(x,y,z));
const blend=(a,b,k)=>vec().lerpVectors(a,b,k);
const dir=(a,b)=>vec().subVectors(b,a).normalize();

const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};

// Each shape is drawn once per frame, even when it appears on ten different rigs.
class Parts {
  constructor(root,hi){
    this.root=root;this.hi=hi;this.groups=new Map();
    this.m=new T.Matrix4();this.base=new T.Matrix4();this.tmp=new T.Color();
    this.common=standard("#fff",{roughness:0.77});
    this.sphere=new T.SphereGeometry(1,hi?22:12,hi?14:8);
    this.bar=new T.CylinderGeometry(1,1,1,hi?24:12);
    this.cube=new T.BoxGeometry(1,1,1);
    this.oval=new T.IcosahedronGeometry(1,hi?1:0);
  }
  start(){for(const mesh of this.groups.values())mesh.count=0}
  origin(x,y,z,angle,scale=1){this.base.compose(vec(x,y,z),quat(0,angle),vec(scale,scale,scale))}
  add(shape,at,sz=1,col="#ffffff",rotation=identity,mat=null){
    const key=mat||shape;
    let batch=this.groups.get(key);
    if(!batch){
      const max=mat?1:shape===this.sphere?768:shape===this.oval?(this.hi?1800:640):shape===this.bar?480:128;
      batch=new T.InstancedMesh(shape,mat||this.common,max);
      batch.frustumCulled=false;batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
      batch.castShadow=true;batch.receiveShadow=true;batch.count=0;
      this.root.add(batch);this.groups.set(key,batch);
    }
    if(batch.count>=batch.instanceMatrix.count)throw new RangeError("Too many player mesh instances");
    this.m.compose(at,rotation,scaleVec(sz));this.m.premultiply(this.base);
    batch.setMatrixAt(batch.count,this.m);batch.setColorAt(batch.count,this.tmp.set(col));batch.count++;
  }
  ell(at,x,y,z,col,q){this.add(this.sphere,at,vec(x,y,z),col,q)}
  link(shape,a,b,width,depth,col,extra=0){
    const length=a.distanceTo(b);
    if(length<0.00001)return;
    const q=new T.Quaternion().setFromUnitVectors(up,dir(a,b));
    this.add(shape,blend(a,b,0.5),vec(width,length+extra,depth),col,q);
  }
  flush(){
    for(const mesh of this.groups.values()){
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
  }
}
function profile(hi){
  const n=hi?26:14;
  const r={};
  r.neck=loft([
    [.48,.121,.095,.014],[.546,.131,.103,.012],[.57,.117,.095,.013],[.596,.095,.082,.014],
    [.622,.084,.073,.015],[.643,.077,.069,.016],[.664,.069,.064,.018],[.69,.065,.064,.021],
    [.719,.058,.059,.022],[.744,.046,.041,.025]
  ],hi?44:18,(p,x,z,v)=>{
    p.z+=Math.max(z,0)*Math.exp(-((x*x-.33)**2)/.035)*.0045*Math.sin(v*PI);
  });
  r.torso=loft([
    [0,0.159,0.127], [0.028,0.183,0.14],[0.07,0.183,0.137],[0.145,0.174,0.132],
    [0.255,0.19,0.135],[0.356,0.219,0.146],[0.453,0.24,0.158,0.012],
    [0.497,0.237,0.145,0.009],[0.552,0.218,0.131],[0.596,0.207,0.108],
    [0.623,0.109,0.095],[0.633,0.087,0.079],[0.637,0.01,0.015],
  ],hi?48:24,(p,x,z,v,j)=>{
    if(j===8||j===9){p.x*=1-0.105*Math.abs(x)**3}
    if(j>7 && z>0)p.y-=0.077*(1-Math.abs(x))**1.7*(j===8?0.28:1);
    if(v<0.56)p.z+=Math.sin(v*33+x*4)*0.004;
  });
  r.shoe=loft([
    [-.059,.064,.145,.049],[-.046,.070,.152,.052],[-.026,.072,.152,.053],
    [-.007,.069,.149,.055],[.007,.068,.133,.049],[.021,.064,.111,.022],
    [.042,.060,.089,.001],[.065,.057,.075,-.008],[.080,.053,.065,-.014],
    [.091,.049,.054,-.018],[.087,.043,.051,-.016],[.063,.039,.041,-.01]
  ],hi?40:18,(p,x,z,v)=>{
    if(z>.6){p.y-=Math.max(p.y-.008,0)*.16;p.y+=.015*Math.max(0,z-.75)*4}
    if(z<-.4)p.y+=.007;
  });
  r.sole=loft([
    [-.102,.001,.001,.044],[-.102,.057,.129,.052],[-.095,.064,.146,.052],[-.081,.071,.153,.052],[-.067,.073,.155,.054],
    [-.054,.075,.154,.054],[-.048,.073,.153,.054],[-.046,.066,.147,.052],
  ],n,(p,x,z)=>{p.y+=.014*Math.max(0,z)**6+.005*Math.max(0,-z)**3});
  r.welt=loft([[-.056,.0752,.154,.054],[-.051,.076,.155,.054],[-.044,.074,.154,.054],[-.039,.066,.151,.052]],n,
    (p,x,z)=>{p.y+=.014*Math.max(0,z)**6+.006*Math.max(0,-z)**3});
  return r;
}
function jerseyMap(p,team,home,hi){
  const paint=home?team.color:IVORY, fg=home?IVORY:team.color;
  const edge=home?team.trim:team.color;
  const w=hi?1536:768,h=w/2;
  return texture(canvas(w,h,(c)=>{
    c.scale(w/1024,h/512);
    c.fillStyle=paint;c.fillRect(0,0,1024,512);
    c.globalAlpha=0.12;c.fillStyle=home?"#000":"#677283";
    for(let i=-6;i<15;i++){
      c.beginPath();c.moveTo(i*94,512);c.lineTo(i*94+54,512);
      c.lineTo(i*94+240,247);c.closePath();c.fill();
    }
    c.globalAlpha=1;
    for(const x of [256,768]){
      c.fillStyle=edge;c.fillRect(x-31,0,62,512);
      c.fillStyle=fg;c.fillRect(x-18,0,6,512);c.fillRect(x+12,0,6,512);
      c.fillStyle=paint;c.fillRect(x-7,0,14,512);
    }
    for(const x of [0,512,1024]){
      c.save();c.translate(x,0);c.fillStyle=edge;
      c.beginPath();c.moveTo(-117,0);c.quadraticCurveTo(-85,83,0,97);c.quadraticCurveTo(80,84,117,0);c.fill();
      c.fillStyle=paint;
      c.beginPath();c.moveTo(-101,0);c.quadraticCurveTo(-73,67,0,84);c.quadraticCurveTo(71,67,101,0);c.fill();
      c.fillStyle=fg;c.textBaseline="middle";c.textAlign="center";c.lineJoin="round";
      c.font=displayFont(x===512?56:41,true);
      c.fillText(x===512?team.word:team.id,0,159,226);
      c.font=displayFont(x===512?151:195);
      c.lineWidth=9;c.strokeStyle=home?INK:team.trim;
      c.strokeText(String(p.number).padStart(2,"0"),0,293,203);
      c.fillText(String(p.number).padStart(2,"0"),0,293,203);
      if(x===512){
        mark2d(c,104,100,17,fg,paint);
        c.fillStyle=fg;c.font=displayFont(23,true);c.fillText("CL",-97,103);
      }
      c.restore();
    }
    c.globalAlpha=0.071;c.fillStyle="#222";
    for(let y=0;y<512;y+=6)for(let x=y%12;x<1024;x+=6)c.fillRect(x,y,2,2);
  }));
}

// Two-bone IK. Bend is projected orthogonal to the shoulder-to-hand axis.
function joint(a,b,bend,l1,l2){
  const axis=dir(a,b);
  const normal=bend.clone().addScaledVector(axis,-bend.dot(axis)).normalize();
  const d=clamp(a.distanceTo(b),Math.abs(l1-l2)+0.001,l1+l2-0.001);
  const along=(l1*l1-l2*l2+d*d)/(2*d);
  return a.clone().addScaledVector(axis,along).addScaledVector(normal,Math.sqrt(Math.max(0,l1*l1-along*along)));
}

function leg(parts,g,p,hip,foot,kick,side,colors,air,hi){
  const {accent,trim,shoe}=colors;
  const knee=joint(hip,foot,vec(side*0.18,0,1),0.448,0.438);
  colors.legs.pose(parts.base,side,hip,knee,foot);
  colors.shorts.leg(side,hip,knee);
  const rot=quat(kick+air*0.28,side*0.09,side*0.027);
  const shoePos=(x,y,z)=>vec(x,y,z).applyQuaternion(rot).add(foot);
  const darkShoe=new T.Color(shoe).getHSL({}).l<.42;
  const tongue=darkShoe?INK:accent===IVORY?IVORY:trim;
  const lace=darkShoe||tongue!==IVORY?IVORY:trim;
  parts.add(g.shoe,foot,1,shoe,rot);
  parts.add(g.sole,foot,1,p.index%2===1?INK:"#e1e1d9",rot);
  parts.add(g.welt,foot,1,trim,rot);
  parts.ell(shoePos(side*.064,-.011,.04),.009,.018,.064,accent,rot.clone().multiply(quat(.31)));
  parts.ell(shoePos(0,.053,.063),.043,.014,.082,tongue,rot.clone().multiply(quat(.49)));
  const lines=hi?5:3;
  for(let i=0;i<lines;i++){
    const t=i/(lines-1),tilt=(i%2?1:-1)*.005;
    const y=.091-.05*t,z=.037+.084*t;
    parts.link(parts.bar,shoePos(-.038,y+tilt,z),shoePos(.038,y-tilt,z+.004),.0038,.0038,lace);
    if(hi){
      for(const k of [-1,1])parts.ell(shoePos(.036*k,y-.005-k*tilt,z+.002),.006,.006,.007,trim,rot);
    }
  }
  if(hi)parts.add(parts.cube,shoePos(0,.083,-.085),vec(.034,.074,.012),trim,rot);
}

// Place the palm tangent to a spherical ball, then solve elbow to wrist.
function grip(ball,radius,radial,tangent){
  const normal=radial.normalize().negate();
  const dir=tangent.addScaledVector(normal,-tangent.dot(normal)).normalize();
  const wrist=ball.clone().addScaledVector(normal,-radius-.014).addScaledVector(dir,-.103);
  return {normal,dir,wrist};
}
function arm(parts,p,shoulder,hand,side,colors,upward,contact){
  const distance=shoulder.distanceTo(hand);
  if(distance>0.766)hand=blend(shoulder,hand,0.766/distance);
  if(contact){
    const length=shoulder.distanceTo(contact.wrist);
    if(length>.659)contact.wrist=blend(shoulder,contact.wrist,.659/length);
  }
  const elbow=joint(shoulder,contact?.wrist||hand,vec(side*(.68+upward*.4),-.83,-.87+upward*1.6),
    .336,contact?.327:.385);
  colors.upper.arm(side,shoulder,elbow,hand,contact);
  const cuff=(side===1&&p.sleeve!==2)||p.sleeve===3;
  if(cuff){
    const to=contact?.wrist||hand;
    parts.link(parts.bar,blend(elbow,to,contact?.77:.623),blend(elbow,to,contact?.92:.738),
      .044,.044,side===1?IVORY:colors.accent);
  }
}
export class Athletes{
  constructor(scene,m,hi=false){
    this.parts=new Parts(scene,hi);this.geo=profile(hi);this.hi=hi;
    this.appearance=m.all.map(p=>{
      const team=m.cfg.clubs[p.team];
      const home=p.team===0;
      const kit=home?team.color:IVORY,accent=home?IVORY:team.color;
      const trim=home?team.trim:team.color;
      const shoe=[accent,trim,kit,IVORY,INK][p.shoe];
      const mat=standard("#ffffff",{map:jerseyMap(p,team,home,hi),roughness:0.83});
      return {neck:new T.Color(skins[p.skin]).multiplyScalar(.74),head:createHead(p,hi),shorts:new Shorts(scene,kit,accent,trim,hi),legs:new Legs(scene,p,skins[p.skin],trim),upper:new UpperBody(scene,p,skins[p.skin],kit,hi),skin:skins[p.skin],kit,accent,trim,shoe,mat};
    });
  }
  draw(m,hero=null){
    this.parts.start();
    for(const p of m.all)this.pose(p,m,hero);
    this.parts.flush();
  }
  pose(p,m,hero){
    const b=this.parts, g=this.geo, colors=this.appearance[p.id],hi=this.hi;
    const {mat}=colors;
    const owns=m.owner===p || m.ownerId===p.id;
    const scale=p.height/1.95;
    const speed=Math.hypot(p.vx,p.vz),v=clamp(speed/5.45);
    const motion=p.stride, breath=Math.sin(m.elapsed*3.12+p.id*1.52);
    const slideX=(p.vx*Math.cos(p.angle)-p.vz*Math.sin(p.angle))/Math.max(speed,0.01);
    const slideZ=(p.vx*Math.sin(p.angle)+p.vz*Math.cos(p.angle))/Math.max(speed,0.01);
    const defend=p.defending&&!owns;
    const plant=clamp((1-v)*(defend?1:0.6));
    const shooting=p.charging?clamp(p.charge/(p.window?.optimal||0.65)):0;
    const gather=p.gather?clamp(p.gather.timer/p.gather.duration):0;
    const drive=!!p.gather?.dunk || (p.follow>0 && p.dunk);
    const follow=clamp(p.follow/(drive?0.59:0.49));
    const blocking=p.jump>0?Math.sin(PI*clamp(p.jump/0.6)):0;
    const shotLift=shooting?smooth((shooting-0.31)/0.65):smooth(follow);
    const finishLift=gather?smooth((gather-0.12)/0.88):0;
    const high=drive?Math.max(finishLift,smooth(follow)):0;
    const air=Math.max(shotLift*(m.phase==="free"?.146:.38),finishLift*.47,high*(3.265/scale-2.126),blocking*.52);
    const set=Math.max(shooting,gather,smooth(follow*1.6));
    const down=0.06*plant+0.09*v+0.08*(defend?1:0)+0.17*Math.sin(PI*shooting)+0.09*(p.skill>0?1:0);
    const base=0.965-down+air+0.033*v*Math.cos(motion*2)+0.006*breath;
    const hip=vec(Math.sin(motion)*0.024*v,base,0);
    const lean=(0.087+v*0.21+plant*0.101)*(1-set)+0.048*breath*0.15;
    const twist=(owns?0.135*p.hand:0.0)+Math.sin(motion)*v*0.23+((p.pass>0)?0.22:0);
    const torsoRot=quat(lean+0.07*high,twist*(1-set),-slideX*v*0.12-0.053*high);
    const local=(x,y,z)=>vec(x,y,z).applyQuaternion(torsoRot).add(hip);
    b.origin(p.x,0,p.z,p.angle,scale);
    if(hero?.pose)hero.pose({hip,torsoRot,p,local});
    b.add(g.torso,hip,vec(1+p.build,1,1+p.build*0.54),"#fff",torsoRot,mat);
    colors.shorts.waist(b.base,hip);
    colors.upper.body(b.base,hip,torsoRot);
    b.add(g.neck,hip,vec(1+p.build*.37,1,1+p.build*.32),colors.neck,torsoRot);
    const head=local(0,0.788,0.033);
    let gaze=clamp(Math.atan2(Math.sin(p.facing-p.angle),Math.cos(p.facing-p.angle)),-0.5,0.5);
    const pitch=-0.012-0.28*set-0.16*blocking-0.29*high;
    const headRot=quat(pitch,gaze,Math.sin(motion)*v*0.06);
    if(hero?.head)headRot.copy(hero.head);
    drawHead(b,colors.head,p,head,headRot,hi);
    for(const side of [-1,1]){
      const phase=motion+(side===-1?PI:0);
      const step=Math.sin(phase),raised=Math.max(0,-Math.cos(phase));
      const stride=step*0.403*v;
      const x=side*(0.135+plant*0.104)+slideX*stride;
      const y=0.103+raised*raised*0.31*v+air*0.91;
      const z=slideZ*stride+side*0.064*(1-v)-0.058*air;
      const top=pos(hip,side*0.108,-0.014,0);
      let foot=vec(x,y,z);
      if(high>0){
        foot=blend(foot,vec(side*0.193,air+0.27+(side<0?0.22:0),side<0?0.28:-0.42),high);
      }
      if(hero?.feet)foot=hero.feet[side===-1?0:1].clone();
      leg(b,g,p,top,foot,raised*v*0.68,side,colors,air,hi);
      const shoulder=local(side*0.222*(1+p.build),0.514,0.008);


      let hand=pos(shoulder,side*(0.068+v*0.038),-0.57+v*0.29,0.124-step*v*0.443);
      const armLift=Math.max(shotLift,finishLift,blocking);
      if(defend){
        hand=pos(shoulder,side*(0.43-0.19*v),-0.185+0.09*breath,0.24-step*v*0.32);
      }
      if(owns&&p.hand===side&&!p.charging&&!p.gather&&p.fake<=0){
        const ball=m.ball;
        const dx=(ball.x-p.x)/scale,dz=(ball.z-p.z)/scale;
        const handHeight=0.735+0.427*Math.abs(Math.cos(p.bounce));
        hand=vec(dx*Math.cos(p.angle)-dz*Math.sin(p.angle),handHeight,dx*Math.sin(p.angle)+dz*Math.cos(p.angle));
      }else if(owns&&!p.charging&&!p.gather){
        hand=pos(shoulder,side*0.205,-0.31,0.362);
      }
      if(p.pick>0)hand=local(-side*0.04,0.18,0.189);
      if(p.steal>0 && side===1)hand=pos(shoulder,0.064,-0.34,0.63);
      if(p.pass>0)hand=pos(shoulder,-side*0.125,-0.048,0.644);
      if(p.fake>0)hand=local(side*0.124,0.52,0.419);
      if(set>0){
        const ballUp=vec(side*0.1,base+0.404+set*0.851,0.44-0.14*set);
        const finishHand=vec(side*0.115,base+1.21,0.42);
        const shootHand=follow>0?finishHand:ballUp;
        if(owns&&p.charging){
          shootHand.y=m.ball.y/scale-0.04;shootHand.z=0.336;shootHand.x=0.059+side*0.12;
        }
        if(drive&&side===-1)shootHand.copy(pos(shoulder,-0.41,-0.24,-0.33));
        else if(drive)shootHand.set(0.04,base+1.234,0.405);
        hand=blend(hand,shootHand,follow>0?smooth(follow*2.7):smooth(set*4));
      }
      if(blocking>0)hand=blend(hand,pos(shoulder,side*0.063,0.68,0.27),smooth(blocking*1.65));
      if(p.celebrate>0 && p.follow<=0 && side===1)hand=pos(shoulder,0.065,0.669,0.12);
      if(hero?.hands)hand=hero.hands[side===-1?0:1].clone();
      let contact;
      if(hero?.ball&&side===-1){
        contact=grip(hero.ball,.122/scale,vec(-.90,-.34,.24),vec(.37,-.76,.61));
      }else if(owns&&(p.charging||p.gather)&&!(side===-1&&drive)){
        const dx=(m.ball.x-p.x)/scale,dz=(m.ball.z-p.z)/scale;
        const center=vec(dx*Math.cos(p.angle)-dz*Math.sin(p.angle),m.ball.y/scale,dx*Math.sin(p.angle)+dz*Math.cos(p.angle));
        const raised=smooth(Math.max(shooting,gather)*1.4);
        contact=drive?
          grip(center,.136/scale,vec(.21,-.06,-1),vec(.02,.92,.09)):side===-1?
          grip(center,.136/scale,vec(-.92,-.26,-.22),vec(.05,-.52+raised*1.42,.76)):
          grip(center,.136/scale,vec(.83,-.37-raised*.16,-.39),vec(.02,-.41+raised*1.3,.86));
      }
      arm(b,p,shoulder,hand,side,colors,armLift,contact);
    }
  }
}
