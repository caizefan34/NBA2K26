import {jumpPose,release as tossRelease} from "./jump-ball.js";
import {ankleTarget,bounceLift} from "./motion.js";
import {expression} from "./expression.js";
import {facePass,ease as smooth} from "./handling.js";
import {HEIGHT,RIM,ATTACK} from "./simulation.js";
import {officials,positionOfficial,refereeKit,tailoring,uniformLeg,whistlePosture,whistleSleeve,belt} from "./officials.js";
import {surfaces} from "./surface.js";
import {makeShoes,sneakers} from "./footwear.js";
import {kitColors} from "./club-kit.js";
import {singlet,jersey} from "./jersey.js";
import {markings} from "./markings.js";
import {UpperBody} from "./arms.js";
import {createHead,drawHead,complexion as skins} from "./heads.js";
import * as T from "three";
import {protection,liftPhase} from "./finishing.js";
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
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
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

function leg(parts,g,p,hip,foot,kick,side,colors,air,hi,yaw=side*.121){
  const knee=joint(hip,foot,vec(side*.153+.46*Math.sin(yaw),0,1),.448,.438);
  if(p.official)uniformLeg(parts,colors.uniform,hip,knee,foot);
  else{
    colors.legs.pose(parts.base,side,hip,knee,foot);
    colors.shorts.leg(side,hip,knee);
  }
  sneakers(parts,g,p,foot,kick,side,colors,air,hi,yaw);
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
  const cuff=(side===(p.sleeve===1?-1:1)&&p.sleeve!==2)||p.sleeve===3;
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
    const surface=surfaces(hi),ink=markings();
    this.closet=new Map();
    this.build=(p,scene)=>{
      const maps=surface(p);
      if(p.official)return {head:createHead(p,false,maps),upper:new UpperBody(scene,p,skins[p.skin],INK,false,maps),
        accent:ONYX,trim:ONYX,shoe:ONYX,mat:refereeKit(p),uniform};
      const team=m.cfg.clubs[p.team];
      const home=p.team===(m.cfg.homeSide||0);
      const dress=kitColors(team,home,m.cfg.clubs[m.cfg.homeSide||0]);
      const {kit,accent,trim}=dress;
      const shoe=[accent,trim,kit,IVORY,INK][p.shoe];
      const mat=jersey(p,team,dress,hi);
      return {head:createHead(p,hi,maps),shorts:new Shorts(scene,kit,accent,trim,hi,team),legs:new Legs(scene,p,skins[p.skin],trim,maps),upper:new UpperBody(scene,p,skins[p.skin],kit,hi,maps,ink),skin:skins[p.skin],kit,accent,trim,shoe,mat};
    };
    this.appearance=actors.map(p=>this.equip(p));
  }
  equip(p){
    const key=p.official?"ref"+p.id:p.uid;
    if(!this.closet.has(key)){
      const group=new T.Group();this.parts.root.add(group);
      const clothes=this.build(p,group);
      this.closet.set(key,{...clothes,group,key});
    }
    return this.closet.get(key);
  }
  // Warm each substitute's *actual* skinned meshes, jersey maps and GPU
  // programs during the loading screen without substituting in the match.
  // The initial court slots supply positions only. Never write into a reserve.
  warmLineup(m){
    const bench=m.squads.map(team=>team.filter(p=>p.id<0));
    const all=m.all.map(p=>{
      const r=bench[p.team][p.index];
      return r?{...r,x:p.x,z:p.z,angle:p.angle,facing:p.facing,pose:p.pose,
        id:p.id,index:p.index}:p;
    });
    return Object.assign(Object.create(m),{all,ownerId:m.owner?.id});
  }
  draw(m,hero=null){
    // Replay can cross a substitution in either direction. A kit and its
    // skeleton stay linked to the same uniform until this scene is closed.
    for(const p of m.all){
      const old=this.appearance[p.id];
      if(old?.key!==p.uid){
        if(old)old.group.visible=false;
        this.appearance[p.id]=this.equip(p);
      }
    }
    for(const p of m.all)this.appearance[p.id].group.visible=true;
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
    const feeding=m.passPose?.fromId===p.id&&m.passPose.release>0?m.passPose:null;
    p=facePass(p,receiving);
    const crossover=p.skill>0;
    const carrying=owns&&m.phase==="inbound";
    const dribble=owns&&!carrying&&!p.charging&&!p.gather&&p.fake<=0;
    const securing=carrying?smooth(m.ball.t/.18):owns&&p.pickup?1-smooth((m.ball.t/p.pickup.duration-.58)/.42):0;
    const ball=m.ball;
    const scale=p.height/1.95;
    const dx=(ball.x-p.x)/scale,dz=(ball.z-p.z)/scale;
    const body=hero||p.official?null:p.pose;
    const speed=Math.hypot(p.vx,p.vz),v=body?.drive??clamp(speed/5.45);
    // The simulation resolves contact in court coordinates. Project its
    // anchors into this body's frame, including turns into a pass.
    const feet=body?[ankleTarget(p,0),ankleTarget(p,1)]:null;
    const motion=p.stride*.791, breath=Math.sin(m.elapsed*3.12+p.id*1.52);
    const slideX=(p.vx*Math.cos(p.angle)-p.vz*Math.sin(p.angle))/Math.max(speed,0.01);
    const slideZ=(p.vx*Math.sin(p.angle)+p.vz*Math.cos(p.angle))/Math.max(speed,0.01);
    const defend=p.defending&&!owns;
    const guard=body?.defense??(defend?1:0);
    const stop=body?.stop||0,cut=body?.cut||0;
    const brace=body?.coil||0,pivot=body?.pivot||0,box=body?.box||0;
    const bumpX=body?.hitX||0,bumpZ=body?.hitZ||0;
    const contactLoad=Math.hypot(bumpX,bumpZ);
    const plant=clamp((1-v)*(.6+.4*guard));
    const handler=m.owner||m.all[m.ownerId];
    const distance=handler?Math.hypot(handler.x-p.x,handler.z-p.z):15;
    const close=guard*smooth((3.1-distance)/1.77);
    const watch=defend&&handler?.charging?clamp(handler.charge/(handler.window?.optimal||.65)):0;
    const contest=close*smooth((watch-.28)*1.91);
    const idler=Math.sin(m.elapsed*1.84+p.id*2.14);
    const stagger=((p.sculpt+(p.role??p.index))%3===0?-1:1);
    const wingspan=1+(p.frame-1)*.48;
    const idle=clamp(1-v*2);
    const sideStep=guard*Math.abs(slideX)*v;
    const shooting=p.charging?clamp(p.charge/(p.window?.optimal||0.65)):0;
    const gather=p.gather?clamp(p.gather.timer/p.gather.duration):0;
    const drive=!!p.gather?.dunk || (p.follow>0 && p.dunk);
    const layup=!!(p.gather&&!p.gather.dunk)||(p.follow>0&&p.layup);
    const fin=p.finishSide||1,power=drive&&p.twoHand;
    const follow=clamp(p.follow/(drive?0.59:0.49));
    const jumpUp=smooth((shooting-.368)/.632);
    const fall=follow?clamp((1-follow)/.697):1;
    const leftFloor=follow?1-fall*fall:0;
    // Load the plant leg first. A ballistic rise and fall meet with
    // matching slopes at the apex; the outside knee protects the ball.
    const stepAcross=protection(p.gather,gather);
    const soft=p.finishMove==="floater";
    const finishLift=gather?1-(1-liftPhase(p.gather,gather))**2:0;
    const loadStep=.069*Math.sin(PI*clamp(gather/(p.gather?.takeoff||.32)))+.048*Math.abs(stepAcross);
    const stepUp=layup?Math.max(finishLift,leftFloor)*(soft?.858:1):0;
    const blockT=p.jump>0?1-clamp(p.jump/.6):0;
    const blocking=blockT?Math.max(0,1-((blockT-.519)/.415)**2):0;
    const shotLift=drive||layup?0:Math.max(jumpUp,leftFloor*smooth(((p.raise??1)-.368)/.632));
    const high=drive?Math.max(finishLift,leftFloor):0;
    const tip=jumpPose(m,p);
    const air=Math.max((tip?.up||0)/scale,shotLift*(m.phase==="free"?.068:.371),finishLift*.451,high*(3.244/scale-2.181),blocking*.511,stepUp*.483);
    const release=follow?mix(p.raise??1,1,smooth((1-follow)*5.1)):0;
    const set=Math.max(shooting,gather,smooth(follow*1.6)*release);
    const handle=body?.dribble??(dribble?1:0);
    const pressure=.022+.043*handle+.015*guard+close*.076;
    const swing=body?.swing??Math.sin(motion);
    const stride=body?.stride||0,brake=body?.load||0;
    const sway=idle*idler*.019+.041*stride+.017*(body?.turn||0);
    const down=(.032*plant+.047*v+pressure+.009*breath+.018*brake+.106*stop)*(1-Math.max(set,blocking)*.91)
      +.147*Math.sin(PI*shooting)+.118*cut+.039*sideStep+.081*(body?.brace||0)
      +(.057*brace+.075*box+.058*contactLoad)*(1-set);
    const landing=.115*(follow>0?Math.sin(PI*clamp((1-follow-.61)/.39)):0)
       +.087*Math.sin(PI*clamp((blockT-.83)/.17))+.062*Math.sin(PI*clamp(blockT/.124));
    const bob=body?.bob??-Math.cos(motion*2);
    const hipX=swing*.021*v+sway+(.019*bumpX-.058*pivot)*(1-set);
    const hipZ=-(close*.078+pressure*.35+.094*stop+.046*box-.031*bumpZ)*(1-set);
    let base=.972-down-landing-loadStep-(tip?.sink||0)+air+.049*v*bob+.005*breath;
    // Lower the pelvis to keep a stretched support leg within the lengths
    // of the femur and tibia. Airborne players can tuck both legs freely.
    if(feet&&air<.024)for(const [i,f] of feet.entries()){
      const dx=f.x-hipX-(i===0?-.108:.108),dz=f.z-hipZ;
      const limit=f.y+Math.sqrt(Math.max(.33,.877**2-dx*dx-dz*dz))+.014;
      base=Math.min(base,Math.max(.663,limit)+air);
    }
    const hip=vec(hipX,base,hipZ);
    const lean=(.075+v*.222+plant*.078+close*.24+pressure*.74+.125*(body?.az||0)
       +.192*stop+.073*cut+.096*brace+.081*box+.168*bumpZ)*(1-set)+.013*breath-.051*contest;
    const twist=.226*handle*(p.hand*(crossover?Math.cos(PI*p.skill/.43):1))
       +stagger*(.169+idler*.086)*idle*(1-handle)+swing*v*.269+.174*(body?.turn||0)
       +.174*(body?.watch||0)*v*(1-handle)+.214*(body?.pass||0)+.158*pivot+.094*bumpX-.374*fin*stepAcross;
    const handsAcross=crossover?p.hand*Math.cos(PI*p.skill/.43):p.hand;
    const leanSide=-slideX*v*.11-.052*high-.074*sway-.174*(body?.ax||0)-.079*cut*handsAcross+(.098*pivot-.171*bumpX)*(1-set)+.148*fin*stepAcross;
    const torsoRot=quat(lean+.067*high,twist*(1-set)-.075*set+fin*(.182*stepUp+(power?0:.114)*high),leanSide-fin*.067*stepUp);
    const center=vec(dx*Math.cos(p.angle)-dz*Math.sin(p.angle),ball.y/scale,dx*Math.sin(p.angle)+dz*Math.cos(p.angle));
    const local=(x,y,z)=>vec(x,y,z).applyQuaternion(torsoRot).add(hip);
    b.origin(p.x,0,p.z,p.angle,scale);
    if(tip?.reach)torsoRot.slerp(quat(.083,-.113,.088),tip.reach);
    if(hero?.pose)hero.pose({hip,torsoRot,p,local});
    const exertion=clamp((p.fatigue||0)*1.12+.48*(1-(p.energy??1))+(p.seconds||0)*.0036);
    mat.userData.fabric?.set(swing*v*.82+(body?.turn||0)*.79,(body?.ax||0)+leanSide*.58,
       (body?.az||0)+stop*.58+.32*v,exertion);
    if(colors.head.mat.userData.gloss)colors.head.mat.userData.gloss.value=exertion;
    b.add(g.torso,hip,vec(1+p.build,1,1+p.build*0.54),"#fff",torsoRot,mat);
    if(p.official)belt(b,colors.uniform,hip);else colors.shorts.waist(b.base,hip);
    colors.upper.warmth.value=exertion;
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
    const gaze=body?clamp(body.turn*.294*(1-watchBall)+body.watch*watchBall,-.92,.92)
      :clamp(turn(p.facing-p.angle)*(1-watchBall)+gazeTo*watchBall,-.92,.92);
    const pitch=-.021+pitchTo*watchBall-.095*set-.095*blocking-.136*high-.15*contest+.029*idler;
    const headRot=quat(pitch,gaze,swing*v*.049+leanSide*.27);
    if(tip?.reach)headRot.slerp(quat(-.49,-.09,-.034),tip.reach);
    if(hero?.head)headRot.copy(hero.head);
    const load=clamp(Math.max(set,blocking,contest,.43*close,v*.64));
    const mood=expression(p,m.elapsed,load);
    const look=hero?{x:Math.sin(m.elapsed*.78)*.39,y:.09}:
      {x:clamp((gazeTo-gaze)*2,-1,1),y:clamp(2*(pitch-pitchTo),-1,1)};
    drawHead(b,colors.head,p,head,headRot,hi,torsoRot,mood,look);
    for(const side of [-1,1]){
      const phase=motion+(side===-1?PI:0);
      const which=side===-1?0:1;
      const planted=feet?.[which];
      const step=planted?swing*side:-Math.sin(phase),raised=Math.max(0,-Math.cos(phase));
      const top=pos(hip,side*.108,-.014,0);
      let foot,ankle,yaw;
      if(planted){
        const f=planted,weight=smooth(air/.133);
        const flex=side<0?.62:.34;
        foot=vec(f.x,f.y,f.z);
        foot.x=mix(f.x,side*.148,weight);
        foot.z=mix(f.z,.083*side-.183*air,weight);
        foot.y=mix(f.y,.104+air+flex*.114*weight,weight)+air*(1-weight);
        ankle=mix(f.pitch,flex,weight);
        yaw=mix(f.yaw,side*.124,weight);
        if(high>0){
          const knee=side===fin&&!power;
          foot=blend(foot,vec(side*.193,air+.212+(knee?.221:0),knee?.237:power?-.344:-.402),high);
        }
        if(stepUp>0){
          foot=blend(foot,vec(side*.153,air+(side===fin?.409:.156),side===fin?.292:-.239),stepUp);
        }
      }else{
        const stride=step*(.393+.032*step*step)*clamp(v*1.72);
        const wide=.153+plant*.103+close*.059;
        const spread=(.141+.06*close+.045*idler)*idle*stagger;
        foot=vec(side*wide+slideX*stride,.103+raised*raised*.314*v,slideZ*stride+side*spread);
        if(hero?.feet)foot=hero.feet[which].clone();
        ankle=raised*v*.68;
        yaw=side*.121;
      }
      // The ankle follows the sole's rocking contact from heel to toe.
      const pitch=ankle+air*.21;
      foot.y=Math.max(foot.y,.101*Math.cos(pitch)+(pitch<0?-.094:.19)*Math.sin(pitch));
      this.soles[p.id][which].set(foot.x+Math.sin(yaw)*.05,foot.y,foot.z+Math.cos(yaw)*.05).applyMatrix4(b.base);
      leg(b,g,p,top,foot,ankle,side,colors,air,hi,yaw);
      const shoulder=local(side*0.222*(1+p.build),0.514,0.008);
      let hand=pos(shoulder,side*(.063+v*.035),-.53+v*.269+.148*Math.max(0,-step)*v,.141-step*v*.493);
      if(!owns){
        // Off-ball motion combines a target hand and a defensive stance.
        const open=clamp((.47+.54*idler)*(1-.84*v)+.55*Math.sin(PI*clamp(p.cut/1.15))*(1-.83*v));
        hand.add(vec(side*open*.113,open*.254,open*.171));
      }
      const armLift=Math.max(shotLift,finishLift,blocking,side===1?tip?.reach||0:0);
      if(guard>0){
        const strong=side===stagger?1:0;
        const armSide=side*(.27+.15*close-.14*v+.036*idler)*wingspan;
        const pressure=strong?close*.271:close*.053;
        const palmY=-.401+.056*breath+pressure+.1*strong+.062*side*idler;
        let target=pos(shoulder,armSide,palmY,.161+.206*close-step*v*.279);
        const reach=strong?contest:smooth(contest)*.36;
        target=blend(target,pos(shoulder,side*.078,.61,.32),reach);
        hand=blend(hand,target,guard);
      }
      const lift=bounceLift(p),transfer=clamp(1-p.skill/.43);
      const touch=crossover?(side===p.hand?smooth((transfer-.32)/.37):1-smooth((transfer-.31)/.37)):(p.hand===side?1:0);
      if(dribble){
        const shield=pos(shoulder,side*(.156+.128*cut-.092*v),
          -.319+.046*breath+.105*cut+(.139-.173*step)*v,
          .369-.163*cut-(.224+.413*step)*v);
        // The free arm counterbalances the stride. Bring it out in front
        // again to protect the ball on a change of hand.
        shield.lerp(pos(shoulder,side*.254,-.254,.26),cut*.81);
        if(p.dribbleMove==="behind")shield.lerp(pos(shoulder,side*.22,-.376,-.081),cut);
        const palm=vec(center.x+side*.035,.604+(center.y+.12-.604)*smooth(lift*1.25),center.z);
        palm.y=Math.max(palm.y,.61-.105*cut);
        hand=blend(hand,blend(shield,palm,touch),Math.max(.41,handle));
      }
      if(securing>0)hand=blend(hand,pos(center,side*.105,-.051,-.045),securing);
      if(box>.001){
        const arm=pos(shoulder,side*.488,-.193+.047*idler,-.152);
        hand=blend(hand,arm,box*(1-blocking));
      }
      if(body?.brace)hand=blend(hand,local(-side*.03,.174+side*.036,.264),body.brace);
      if(p.steal>0&&side===1){
        const swipe=Math.sin(PI*clamp(1-p.steal/.36));
        hand=blend(hand,pos(shoulder,.128-.21*swipe,-.36,.63),swipe);
      }
      if(body?.pass){
        const push=pos(shoulder,-side*.138,-.04,.64);
        hand=blend(hand,push,body.pass);
      }
      if(receiving){
        const meet=vec(side*.144,receiving.handsY/scale+.046,receiving.reach+.093);
        hand=blend(hand,meet,receiving.catchStep);
      }
      if(p.fake>0)hand=blend(hand,pos(center,side*.115,-.048,-.072),smooth(Math.sin(PI*clamp(p.fake/.27))*1.7));
      if(set>0){
        const ballUp=vec(side*0.1,base+0.404+set*0.851,0.44-0.14*set);
        const finishHand=vec(side*.115,base+.41+.8*release,.42);
        const shootHand=follow>0?finishHand:ballUp;
        if(owns&&p.charging){
          shootHand.y=m.ball.y/scale-0.04;shootHand.z=0.336;shootHand.x=0.059+side*0.12;
        }
        if(drive&&side!==fin&&!power)shootHand.copy(pos(shoulder,side*.381,-.34+.104*high,-.102-.222*high));
        else if(drive)shootHand.set(side*(power?.096:.066),base+1.206,.417);
        hand=blend(hand,shootHand,follow>0?smooth(follow*2.7):smooth(set*4));
      }
      if(follow>0&&!drive&&!layup){
        const elbow=side===1?local(.18,1.17,.37):local(-.285,.78,.449);
        hand=blend(hand,elbow,smooth(follow*2.46)*smooth((1-follow)*(side>0?9:4.8)));
      }
      if(stepUp>0){
        hand=blend(hand,side===fin?local(side*.166,1.087,.49):local(side*.551,.32,.16),stepUp);
      }
      if(blocking>0){
        if(ball.type==="loose"&&center.lengthSq()<14){
          const tall=pos(shoulder,side*.064,.617,.282);
          const extend=blend(tall,pos(center,side*.116,-.084,-.057),smooth((3.22-center.y)/.66));
          hand=blend(hand,extend,smooth(blocking*1.82));
        }else{
          const tall=side===stagger;
          hand=blend(hand,pos(shoulder,side*(tall?.057:.245),tall?.711:.519,.21),smooth(blocking*1.65));
        }
      }
      if(p.celebrate>0&&p.follow<=0&&side===1&&!p.dunk){
        const salute=smooth((.88-p.celebrate)*4.6)*smooth(p.celebrate*5);
        hand=blend(hand,pos(shoulder,.065,.669,.12),salute);
      }
      if(p.official)hand=whistlePosture(p,side,shoulder,step,v);
      if(hero?.hands)hand=hero.hands[side===-1?0:1].clone();
      let contact;
      if(feeding){
        const weight=feeding.release*(side===p.hand?1:smooth(feeding.push*1.71));
        const pocket=vec(side*.105,1.24,.39);
        const target=blend(pocket,center,1-smooth((center.distanceTo(pocket)-.18)/.78));
        contact=grip(target,.122/scale,vec(side*.83,.013,-.65),vec(.266*side,.84,.65));
        const toss=local(side*.142,.398,.61);
        contact.wrist.lerp(toss,1-feeding.release);
        contact.wrist.lerp(blend(shoulder,hand,.79),1-weight);
      }else if(securing>.05){
        contact=grip(center,.123/scale,vec(side*.91,.07,-.42),vec(.32*side,.835,.59));
        contact.wrist.lerp(blend(shoulder,hand,.788),1-securing);
      }else if(drive&&follow>0&&(power||side===fin)){
        // Roll the finishing wrist over the rim and peel the palm away.
        const pull=smooth((1-follow)*3.3),weight=smooth(follow*2.62);
        const wrist=blend(blend(shoulder,hand,.771),local(side*(power?.117:.098),1.087-.118*pull,.36+.129*pull),weight);
        contact={wrist,normal:vec(-side*.051,-.6-.237*pull,.644-.84*pull).normalize(),dir:vec(side*.009,.69-1.59*pull,.85).normalize()};
      }else if(receiving&&receiving.catchStep>.4&&!p.gather&&!p.charging){
        const near=vec(side*.035,1.36,.548);
        const target=blend(near,center,smooth((.635-center.distanceTo(near))/.492));
        contact=grip(target,.124/scale,vec(side*.81,-.15,-.62),vec(0,.88,.433));
        contact.wrist.lerp(blend(shoulder,hand,.738),1-smooth((receiving.catchStep-.4)/.48));
      }else if(layup&&follow>0&&side===fin){
        const wrist=blend(blend(shoulder,hand,.811),local(side*.157,1.017,.388),smooth(follow*3.4));
        contact={wrist,normal:vec(-side*.3,.72,.63).normalize(),dir:vec(side*.047,.69,-.72).normalize()};
      }else if(!hero&&follow>0&&!drive&&side===1){
        // Cock and release the right wrist while the guide hand drops away.
        const snap=smooth((1-follow)*4);
        const wrist=blend(blend(shoulder,hand,.755),local(.146,.378+.766*release,.296),smooth(follow*3));
        contact={wrist,normal:vec(0,-.74,-.64).normalize(),dir:vec(.06,.19-.88*snap,.91).normalize()};
      }else if(!hero&&dribble&&touch>.05){
        // Follow the ball only through the push and the catch. The hand
        // stays clear of the floor during the free part of each bounce.
        const wrist=vec(center.x+side*.043,Math.max(center.y+.141,.693-.121*cut),center.z-.079);
        wrist.lerp(blend(shoulder,hand,.775),1-touch);
        contact={wrist,normal:vec(-side*(.34+.36*cut),-1,.006).normalize(),
          dir:vec(-side*(.16+.32*cut),-.59+.47*lift,.714).normalize()};
      }else if(hero?.ball&&side===-1){
        contact=grip(hero.ball,.122/scale,vec(-.90,-.34,.24),vec(.37,-.76,.61));
      }else if(owns&&(p.charging||p.gather)&&!(side!==fin&&((drive&&!power)||stepUp>.15))){
        const raised=smooth(Math.max(shooting,gather)*1.4);
        contact=layup&&side===fin?
          grip(center,.125/scale,vec(side*.25,-.79,-.55),vec(side*.09,1,-.64)):drive?
          grip(center,.126/scale,vec(side*(power?.95:.21),-.06,power?-.4:-1),vec(side*.02,.92,.09)):side===-1?
          grip(center,.126/scale,vec(-.92,-.26,-.22),vec(.05,-.52+raised*1.42,.76)):
          grip(center,.126/scale,vec(.83,-.37-raised*.16,-.39),vec(.02,-.41+raised*1.3,.86));
      }
      if(p.official&&p.toss!=null){
        const f=smooth((p.toss-tossRelease)/.18),fade=smooth((p.toss-.83)/.42);
        const rest=hand.clone(),target=vec(.11*side,1.84,.53);
        hand=blend(target,vec(.17*side,2.044,.439),f);
        hand=blend(hand,rest,fade);
        if(f<1){
          contact=grip(center,.123/scale,vec(side*.79,-.56,-.234),vec(side*.12,.55,.84));
          contact.wrist.lerp(pos(shoulder,.039*side,.54,.352),f);
        }
      }else if(tip?.reach){
        const near=side===1;
        const target=near?local(.08,1.195-.29*tip.swipe,.255-.395*tip.swipe):local(-.53,.153,-.092);
        hand=blend(hand,target,tip.reach);
        if(near&&m.tip.winner!==1-p.team&&m.ball.type==="toss"){
          const d=target.distanceTo(center);
          const pull=smooth((.58-d)/.37)*tip.reach;
          if(pull>.01){
            contact=grip(center,.122/scale,vec(.45,-.66,.51),vec(-.35,.97,.26));
            contact.wrist.lerp(blend(shoulder,hand,.78),1-pull);
          }
        }
      }else if(tip?.receive&&m.phase==="jump"){
        const target=local(side*.132,.435,.425);
        hand=blend(hand,target,tip.receive);
      }
      if(contact&&owns&&(p.charging||p.gather)&&!receiving){
        const fold=smooth((p.gather?.timer??p.charge)/.136);
        const pull=side===p.hand?pos(center,side*.029,.126,-.073):pos(shoulder,-side*.086,-.346,.373);
        contact.wrist.lerp(pull,1-fold);
      }
      arm(b,p,shoulder,hand,side,colors,armLift,contact);
    }
  }
}
