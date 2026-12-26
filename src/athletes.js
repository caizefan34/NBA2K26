import {expression} from "./expression.js";
import {facePass,ease as smooth} from "./handling.js";
import {HEIGHT,RIM,ATTACK} from "./simulation.js";
import {officials,positionOfficial,refereeKit,tailoring,uniformLeg,whistlePosture,whistleSleeve,belt} from "./officials.js";
import {surfaces} from "./surface.js";
import {makeShoes,sneakers} from "./footwear.js";
import {kitColors} from "./club-kit.js";
import {singlet,jersey} from "./jersey.js";
import {UpperBody} from "./arms.js";
import {createHead,drawHead,complexion as skins} from "./heads.js";
import * as T from "three";
import {Legs} from "./legs.js";
import {Shorts} from "./uniform.js";
import {PI,vec,quat,standard} from "./graphics.js";
import {clamp,mix} from "./clubs.js";

const IVORY="#fffdf3", INK="#141b28", ONYX="#15151c";
const up=vec(0,1,0), identity=quat();
const scaleVec=(s)=>typeof s==="number"?vec(s,s,s):s;
const pos=(a,x,y,z)=>a.clone().add(vec(x,y,z));
const blend=(a,b,k)=>vec().lerpVectors(a,b,k);
const dir=(a,b)=>vec().subVectors(b,a).normalize();

const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));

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
      batch=new T.InstancedMesh(shape,mat||shape.surface||this.common,max);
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
  return {torso:singlet(hi),...makeShoes(hi)};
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
  const knee=joint(hip,foot,vec(side*.218,0,1),.448,.438);
  if(p.official)uniformLeg(parts,colors.uniform,hip,knee,foot);
  else{
    colors.legs.pose(parts.base,side,hip,knee,foot);
    colors.shorts.leg(side,hip,knee);
  }
  sneakers(parts,g,p,foot,kick,side,colors,air,hi);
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
  if(p.official)whistleSleeve(parts,colors.uniform,shoulder,elbow);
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
    this.staff=officials(m,hi);
    const actors=[...m.all,...this.staff];
    const uniform=this.staff.length?tailoring():null;
    this.soles=actors.map(()=>[vec(),vec()]);
    const surface=surfaces(hi);
    this.appearance=actors.map(p=>{
      const maps=surface(p);
      if(p.official)return {head:createHead(p,false,maps),upper:new UpperBody(scene,p,skins[p.skin],INK,false,maps),
        accent:ONYX,trim:ONYX,shoe:ONYX,mat:refereeKit(p),uniform};
      const team=m.cfg.clubs[p.team];
      const home=p.team===(m.cfg.homeSide||0);
      const dress=kitColors(team,home,m.cfg.clubs[m.cfg.homeSide||0]);
      const {kit,accent,trim}=dress;
      const shoe=[accent,trim,kit,IVORY,INK][p.shoe];
      const mat=jersey(p,team,dress,hi);
      return {head:createHead(p,hi,maps),shorts:new Shorts(scene,kit,accent,trim,hi,team),legs:new Legs(scene,p,skins[p.skin],trim,maps),upper:new UpperBody(scene,p,skins[p.skin],kit,hi,maps),skin:skins[p.skin],kit,accent,trim,shoe,mat};
    });
  }
  draw(m,hero=null){
    this.parts.start();
    for(const p of m.all)this.pose(p,m,hero);
    for(const p of this.staff){positionOfficial(p,m);this.pose(p,m,null)}
    this.parts.flush();
  }
  pose(p,m,hero){
    const b=this.parts, g=this.geo, colors=this.appearance[p.id],hi=this.hi;
    const {mat}=colors;
    const owns=m.owner===p || m.ownerId===p.id;
    const receiving=m.passPose?.toId===p.id?m.passPose:null;
    p=facePass(p,receiving);
    const crossover=p.skill>0;
    const liveHand=p.skill>.215?-p.hand:p.hand;
    const dribble=owns&&!p.charging&&!p.gather&&p.fake<=0;
    const ball=m.ball;
    const scale=p.height/1.95;
    const dx=(ball.x-p.x)/scale,dz=(ball.z-p.z)/scale;
    const speed=Math.hypot(p.vx,p.vz),v=clamp(speed/5.45);
    // The support foot travels backwards relative to the moving hip. Short
    // defensive slides have a lower recovery and a wider support polygon.
    const motion=p.stride*.791, breath=Math.sin(m.elapsed*3.12+p.id*1.52);
    const slideX=(p.vx*Math.cos(p.angle)-p.vz*Math.sin(p.angle))/Math.max(speed,0.01);
    const slideZ=(p.vx*Math.sin(p.angle)+p.vz*Math.cos(p.angle))/Math.max(speed,0.01);
    const defend=p.defending&&!owns;
    const plant=clamp((1-v)*(defend?1:0.6));
    const handler=m.owner||m.all[m.ownerId];
    const distance=handler?Math.hypot(handler.x-p.x,handler.z-p.z):15;
    const close=defend?smooth((3.1-distance)/1.77):0;
    const watch=defend&&handler?.charging?clamp(handler.charge/(handler.window?.optimal||.65)):0;
    const contest=close*smooth((watch-.28)*1.91);
    const idler=Math.sin(m.elapsed*1.84+p.id*2.14);
    const stagger=((p.sculpt+p.index)%3===0?-1:1);
    const wingspan=1+(p.frame-1)*.48;
    const idle=clamp(1-v*2);
    const sideStep=defend?Math.abs(slideX)*v:0;
    const shooting=p.charging?clamp(p.charge/(p.window?.optimal||0.65)):0;
    const gather=p.gather?clamp(p.gather.timer/p.gather.duration):0;
    const drive=!!p.gather?.dunk || (p.follow>0 && p.dunk);
    const layup=!!(p.gather&&!p.gather.dunk)||(p.follow>0&&p.layup);
    const follow=clamp(p.follow/(drive?0.59:0.49));
    const stepUp=layup?Math.max(smooth(gather),smooth(follow)):0;
    const blocking=p.jump>0?Math.sin(PI*clamp(p.jump/0.6)):0;
    const shotLift=shooting?smooth((shooting-.382)/.597):smooth(Math.min(1,follow*1.15));
    const finishLift=gather?smooth((gather-0.12)/0.88):0;
    const high=drive?Math.max(finishLift,smooth(follow)):0;
    const air=Math.max(shotLift*(m.phase==="free"?.146:.38),finishLift*.47,high*(3.265/scale-2.126),blocking*.52,stepUp*.49);
    const set=Math.max(shooting,gather,smooth(follow*1.6));
    const pressure=defend?.029+close*.092:owns?.06:.022;
    const sway=idle*idler*.025;
    const down=(.04*plant+.082*v+pressure+.016*breath)*(1-Math.max(set,blocking)*.91)
      +.151*Math.sin(PI*shooting)+.108*(p.skill>0?1:0)+.036*sideStep;
    const landing=follow>0?.081*Math.sin(PI*clamp(follow*2.61)):0;
    const base=.973-down-landing+air-.029*v*Math.cos(motion*2)+.005*breath;
    const hip=vec(Math.sin(motion)*.029*v+sway,base,-(close*.092+pressure*.37)*(1-set));
    const lean=(.087+v*.235+plant*.08+close*.246+pressure*.82)*(1-set)+.021*breath-.057*contest;
    const twist=(owns?.23*p.hand:stagger*(.205+idler*.11)*idle)+Math.sin(motion)*v*.292
      +(p.pass>0?.22:0);
    const torsoRot=quat(lean+.07*high,twist*(1-set)-.075*set,-slideX*v*.12-.053*high-.075*sway);
    const center=vec(dx*Math.cos(p.angle)-dz*Math.sin(p.angle),ball.y/scale,dx*Math.sin(p.angle)+dz*Math.cos(p.angle));
    const local=(x,y,z)=>vec(x,y,z).applyQuaternion(torsoRot).add(hip);
    b.origin(p.x,0,p.z,p.angle,scale);
    if(hero?.pose)hero.pose({hip,torsoRot,p,local});
    b.add(g.torso,hip,vec(1+p.build,1,1+p.build*0.54),"#fff",torsoRot,mat);
    if(p.official)belt(b,colors.uniform,hip);else colors.shorts.waist(b.base,hip);
    colors.upper.body(b.base,hip,torsoRot);
    const head=local(0,0.788,0.033);
    // The head leads turns. A cutter checks the ball over his shoulder and
    // looks up to follow the arc instead of staring straight down his lane.
    const lookingAtRim=owns||p.follow>.15;
    const lookX=lookingAtRim?ATTACK(p.team)*RIM-p.x:ball.x-p.x;
    const lookZ=lookingAtRim?-p.z:ball.z-p.z;
    const gazeTo=turn(Math.atan2(lookX,lookZ)-p.angle);
    const rimY=lookingAtRim?HEIGHT:ball.y;
    const pitchTo=clamp(Math.atan2(head.y*scale-rimY,Math.max(1,Math.hypot(lookX,lookZ))),-.7,.42);
    const watchBall=p.official?.76:lookingAtRim?.56+.39*set:ball.type==="shot"?.88:.68;
    const gaze=clamp(turn(p.facing-p.angle)*(1-watchBall)+gazeTo*watchBall,-.92,.92);
    const pitch=-.021+pitchTo*watchBall-.095*set-.095*blocking-.136*high-.15*contest+.029*idler;
    const headRot=quat(pitch,gaze,Math.sin(motion)*v*0.06);
    if(hero?.head)headRot.copy(hero.head);
    const load=clamp(Math.max(set,blocking,contest,.43*close,v*.64));
    const mood=expression(p,m.elapsed,load);
    const look=hero?{x:Math.sin(m.elapsed*.78)*.39,y:.09}:
      {x:clamp((gazeTo-gaze)*2,-1,1),y:clamp(2*(pitch-pitchTo),-1,1)};
    drawHead(b,colors.head,p,head,headRot,hi,torsoRot,mood,look);
    for(const side of [-1,1]){
      const phase=motion+(side===-1?PI:0);
      const step=-Math.sin(phase),raised=Math.max(0,-Math.cos(phase));
      const stride=step*(.393+.032*step*step)*clamp(v*1.72);
      const wide=mix(.153+plant*.103+close*.059,.133,Math.max(set,blocking));
      const x=side*(wide+.058*sideStep)+slideX*stride*(1-sideStep*.4);
      const y=.103+raised*raised*(defend?.157:.314)*v+air*.95
        +set*Math.max(0,-side)*.039;
      const spread=(.141+.06*close+.045*idler)*idle*stagger;
      const z=slideZ*stride+side*mix(spread,.104,set)+air*(-.21+.28*side);
      const top=pos(hip,side*0.108,-0.014,0);
      let foot=vec(x,y,z);
      if(high>0){
        foot=blend(foot,vec(side*0.193,air+0.27+(side<0?0.22:0),side<0?0.28:-0.42),high);
      }
      if(stepUp>0){
        // At a finger roll the right knee travels up with the shooting arm.
        foot=blend(foot,vec(side*.153,air+(side>0?.409:.156),side>0?.292:-.239),stepUp);
      }
      if(hero?.feet)foot=hero.feet[side===-1?0:1].clone();
      const ankle=raised*v*.68+set*.21+high*.11;
      // Keep the toe above the floor during the last part of heel lift.
      foot.y=Math.max(foot.y,.099*Math.cos(ankle)+.18*Math.sin(ankle));
      this.soles[p.id][side<0?0:1].set(foot.x,foot.y,foot.z+.05).applyMatrix4(b.base);
      leg(b,g,p,top,foot,ankle,side,colors,air,hi);
      const shoulder=local(side*0.222*(1+p.build),0.514,0.008);
      let hand=pos(shoulder,side*(.063+v*.035),-.53+v*.269+.148*Math.max(0,-step)*v,.141-step*v*.493);
      if(!defend&&!owns){
        // Some cutters offer a target while the weak-side players stay loose.
        const open=clamp((.47+.54*idler)*(1-.84*v)+(p.cut>0?.48:0));
        hand.add(vec(side*open*.113,open*.254,open*.171));
      }
      const armLift=Math.max(shotLift,finishLift,blocking);
      if(defend){
        const strong=side===stagger?1:0;
        const armSide=side*(.27+.15*close-.14*v+.04*idler)*wingspan;
        const pressure=strong?close*.271:close*.053;
        const palmY=-.401+.11*breath+pressure+.1*strong+.065*side*idler;
        hand=pos(shoulder,armSide,palmY,.161+.206*close-step*v*.279);
        // A closeout is a reach, not an extra block in the simulation.
        const reach=strong?contest:smooth(contest)*.36;
        hand=blend(hand,pos(shoulder,side*.078,.61,.32),reach);
      }
      if(dribble&&liveHand===side){
        const handHeight=.62+(.563-(p.skill>0?.246:0))*Math.abs(Math.cos(p.bounce));
        hand=vec(center.x,handHeight,center.z);
      }else if(owns&&!p.charging&&!p.gather){
        hand=pos(shoulder,side*.156,-.319+.068*breath,.399);
      }
      if(p.pick>0)hand=local(-side*.03,.174+side*.036,.264);
      if(p.steal>0 && side===1)hand=pos(shoulder,0.064,-0.34,0.63);
      if(p.pass>0){
        const extend=smooth(p.pass/.22);
        const push=pos(shoulder,-side*.138,-.04,.64);
        hand=blend(hand,push,extend);
      }
      if(receiving){
        const meet=vec(side*.144,receiving.handsY/scale+.046,receiving.reach+.093);
        hand=blend(hand,meet,receiving.catchStep);
      }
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
      if(follow>0&&!drive&&!layup){
        const elbow=side===1?local(.18,1.17,.37):local(-.285,.78,.449);
        hand=blend(hand,elbow,smooth(follow*2.46));
      }
      if(stepUp>0){
        hand=blend(hand,side>0?local(.166,1.087,.49):local(-.551,.32,.16),stepUp);
      }
      if(blocking>0){
        const tall=side===stagger;
        hand=blend(hand,pos(shoulder,side*(tall?.057:.245),tall?.711:.519,.21),smooth(blocking*1.65));
      }
      if(p.celebrate>0 && p.follow<=0 && side===1)hand=pos(shoulder,0.065,0.669,0.12);
      if(p.official)hand=whistlePosture(p,side,shoulder,step,v);
      if(hero?.hands)hand=hero.hands[side===-1?0:1].clone();
      let contact;
      if(receiving&&receiving.catchStep>.4&&!p.gather&&!p.charging){
        const near=vec(side*.035,1.36,.548);
        const target=blend(near,center,smooth((.635-center.distanceTo(near))/.492));
        contact=grip(target,.124/scale,vec(side*.81,-.15,-.62),vec(0,.88,.433));
        contact.wrist.lerp(blend(shoulder,hand,.738),1-smooth((receiving.catchStep-.4)/.48));
      }else if(layup&&follow>0&&side===1){
        const wrist=blend(blend(shoulder,hand,.811),local(.145,1.017,.388),smooth(follow*3.4));
        contact={wrist,normal:vec(-.3,.72,.63).normalize(),dir:vec(.047,.69,-.72).normalize()};
      }else if(!hero&&follow>0&&!drive&&side===1){
        // Cock and release the right wrist while the guide hand drops away.
        const snap=smooth((1-follow)*4);
        const wrist=blend(blend(shoulder,hand,.755),local(.146,1.144,.296),smooth(follow*3));
        contact={wrist,normal:vec(0,-.74,-.64).normalize(),dir:vec(.06,.19-.88*snap,.91).normalize()};
      }else if(!hero&&dribble&&liveHand===side){
        const sweep=Math.abs(Math.cos(p.bounce));
        const wrist=hand.clone();wrist.y=Math.max(m.ball.y/scale,.49);
        wrist.add(vec(side*.038,.126+.021*sweep,-.069));
        contact={wrist,normal:vec(-side*(crossover?.71:.35),-1,.006).normalize(),dir:vec(-side*(crossover?.48:.16),-.59+.47*sweep,.714).normalize()};
      }else if(hero?.ball&&side===-1){
        contact=grip(hero.ball,.122/scale,vec(-.90,-.34,.24),vec(.37,-.76,.61));
      }else if(owns&&(p.charging||p.gather)&&!(side===-1&&(drive||stepUp>.15))){
        const raised=smooth(Math.max(shooting,gather)*1.4);
        contact=layup&&side>0?
          grip(center,.125/scale,vec(.25,-.79,-.55),vec(.09,1,-.64)):drive?
          grip(center,.126/scale,vec(.21,-.06,-1),vec(.02,.92,.09)):side===-1?
          grip(center,.126/scale,vec(-.92,-.26,-.22),vec(.05,-.52+raised*1.42,.76)):
          grip(center,.126/scale,vec(.83,-.37-raised*.16,-.39),vec(.02,-.41+raised*1.3,.86));
      }
      arm(b,p,shoulder,hand,side,colors,armLift,contact);
    }
  }
}
