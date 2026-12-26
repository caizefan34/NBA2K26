import {protection,liftPhase} from "./finishing.js";
import {RIM} from "./court.js";
import {clamp,mix} from "./clubs.js";

// All motion is advanced by the match clock, including when the renderer
// skips a frame. The replay needs only the resolved pose, never the solver.
const PI=Math.PI,angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const relax=(x,to,rate,dt)=>mix(x,to,1-Math.exp(-rate*dt));
const reach=(p,x,z)=>{
 const c=Math.cos(p.angle),s=Math.sin(p.angle),k=p.height/1.95;
 return [p.x+k*(c*x+s*z),p.z+k*(c*z-s*x)];
};
function offset(p,x,z){
 const c=Math.cos(p.angle),s=Math.sin(p.angle),k=1.95/p.height;
 return [k*((x-p.x)*c-(z-p.z)*s),k*((x-p.x)*s+(z-p.z)*c)];
}
const stagger=p=>(p.sculpt+p.role)%3===0?-1:1;
const style=p=>((p.face*17+p.sculpt*11)%21-10)*.01;
const stance=(p,s,wide)=>reach(p,s*wide,s*stagger(p)*(.107+.16*style(p)));
function planted(p,s,wide){
 const [x,z]=stance(p,s,wide);
 return {x,z,yaw:p.angle+s*.117,pitch:0,height:.104,grounded:true,age:.21};
}
const launch=(f,time)=>{f.swing={fromX:f.x,fromZ:f.z,yaw:f.yaw,duration:time,t:0};f.grounded=false;f.age=0};
function setup(p){
 const wide=p.defending ? .291 : .216;
 return {
   x:p.x,z:p.z,angle:p.angle,vx:0,vz:0,speed:0,turn:0,ax:0,az:0,drive:0,wide,defense:p.defending?1:0,
   pivot:0,coil:0,hitX:0,hitZ:0,box:0,swing:0,bob:0,brace:0,stop:0,still:.3,last:-1,elapsed:.42,stride:0,load:0,cut:0,dribble:0,watch:0,pass:0,
   feet:[planted(p,-1,wide),planted(p,1,wide)]
 };
}
// Convert a world-space planted ankle into the current hip frame. While
// in contact both the anchor and the yaw stay fixed, including during a pivot.
export function ankleTarget(p,index){
 const f=p.pose.feet[index],c=Math.cos(p.angle),s=Math.sin(p.angle),k=1.95/p.height;
 const dx=(f.x-p.x)*k,dz=(f.z-p.z)*k;
 return {x:dx*c-dz*s,z:dx*s+dz*c,y:f.height,yaw:angle(f.yaw-p.angle),pitch:f.pitch,grounded:f.grounded};
}
function stepFoot(p,q,f,i,dt,lateral,forward,run,fast){
 const s=i===0?-1:1,foot=f.swing;
 f.age+=dt;
 if(!foot)return;
 foot.t+=dt;
 const u=clamp(foot.t/foot.duration),a=ease(u);
 const slide=q.defense*Math.abs(lateral),reachAhead=mix(.26,.348,fast);
 const strength=clamp(q.speed*.57);
 const [homeX,homeZ]=offset(p,foot.fromX,foot.fromZ);
 const leadX=s*q.wide+lateral*(.21-slide*.081)*strength;
 const leadZ=forward*reachAhead*strength+s*stagger(p)*mix(.121,.026,strength);
 const gain=ease(u*2.15),dist=mix(.21,.35,fast);
 const wantX=mix(homeX,s*q.wide-lateral*.182,gain);
 const wantZ=mix(homeZ,-forward*dist,gain);
 const kick=Math.sin(PI*u)*(1-u)*fast;
 // The heel folds behind the knee and opens in time for the next impact.
 const legX=mix(wantX,leadX,a)+s*.054*Math.sin(PI*u);
 const legZ=mix(wantZ,leadZ,a)-.33*kick*forward;
 const [x,z]=reach(p,legX,legZ);
 f.x=x;f.z=z;
 const relative=clamp(Math.atan2(lateral,Math.max(.25,Math.abs(forward))),-.74,.74);
 const yaw=p.angle+s*.117+relative*mix(.42,.24,q.defense);
 f.yaw=foot.yaw+angle(yaw-foot.yaw)*ease(u*1.22);
 const lift=Math.sin(PI*u);
 const rise=lift*lift*(1.35-.72*u);
 const arch=(.047+.172*run+.218*fast)*(1-.32*q.defense-.21*slide-.42*q.cut);
 f.pitch=lift*(.18+.45*run+.54*fast)*clamp(1.6-u*1.6)-.16*run*Math.sin(PI*clamp((u-.64)/.36));
 f.height=.104+rise*arch;
 if(u>=1){
   f.grounded=true;f.height=.104;f.pitch=0;f.age=0;f.swing=null;
   q.load=Math.max(q.load,.5*run+.42*fast);
 }
}
function gait(p,q,dt,v,run){
 const k=p.height/1.95,speed=q.speed/k,fast=ease((speed-2.65)/4.36);
 const c=Math.cos(p.angle),s=Math.sin(p.angle);
 const divisor=Math.max(.14,Math.hypot(q.vx,q.vz));
 const lateral=(q.vx*c-q.vz*s)/divisor,forward=(q.vx*s+q.vz*c)/divisor;
 const slide=q.defense*Math.abs(lateral);
 const stop=v<.31&&speed<.57;
 const starting=q.still>.106&&v>.41;
 q.still=stop?q.still+dt:0;
 const wide=mix(.223+.066*q.defense+.055*q.cut+.061*q.coil+.058*q.box,.128+.081*slide,ease(speed/4.9));
 q.wide=relax(q.wide,wide,12,dt);
 q.elapsed+=dt;q.load=relax(q.load,0,15,dt);
 // Cadence is the time between opposite footfalls. At running speed the
 // ground-contact phase is short enough to leave a true flight phase.
 const cadence=clamp(.443/(1+.178*speed)-.022*slide+style(p)*.14,.186,.491);
 const stanceTime=clamp((.799-.162*slide)/Math.max(.2,speed),.076,cadence*1.2);
 const swingTime=clamp(2*cadence-stanceTime,.158,.354);
 for(let i=0;i<2;i++)stepFoot(p,q,q.feet[i],i,dt,lateral,forward,run,fast);
 let priority=.001,which=-1;
 for(let i=0;i<2;i++){
   const f=q.feet[i];if(!f.grounded)continue;
   const s0=i===0?-1:1,other=q.feet[1-i];
   const [sx,sz]=stance(p,s0,q.wide);
   const miss=Math.hypot(f.x-sx,f.z-sz)/k;
   const [x,z]=offset(p,f.x,f.z);
   const yaw=Math.abs(angle(f.yaw-p.angle-s0*.117));
   const trailing=(s0*q.wide-x)*lateral-z*forward;
   const lunge=Math.hypot(x-s0*.108,z);
   const reachLimit=lunge>.469||s0*x<.026;
   // Release the lead foot, keeping the planted push-off foot until
   // extension. Reach limits still take precedence over balance cues.
   const support=q.pivot*s0<-.18&&q.coil>.31;
   if(support&&!reachLimit&&yaw<.73)continue;
   const timed=starting||(!stop&&q.elapsed>=cadence-.005&&q.last!==i&&(v>.4||miss>.175));
   const pivot=(miss>(stop?.181:.323)||yaw>.52)&&!other.swing&&q.elapsed>.068;
   if(!reachLimit&&!timed&&!pivot)continue;
   if(other.swing&&other.swing.t<other.swing.duration*.29&&!reachLimit)continue;
   const weight=2*trailing+1.6*q.pivot*s0+miss+.21*yaw+(!starting&&q.last!==i?.5:0)+(reachLimit?2:0)+1;
   if(weight>priority){priority=weight;which=i}
 }
 if(which>=0){
   const other=q.feet[1-which],first=starting||q.elapsed>.56||q.last===-1;
   const prep=first ? .163 : (stop||q.stop>.68) ? .18 : swingTime;
   if(!other.grounded){
     // A sharp restart can shorten the next support phase. Bring the
     // opposite foot down in time instead of pulling both knees up.
     const swing=other.swing;
     const left=swing.duration-swing.t;
     const flight=mix(.054,.097,fast);
     if(left>flight){
       const phase=swing.t/swing.duration;
       swing.duration=flight/Math.max(.1,1-phase);
       swing.t=phase*swing.duration;
     }
   }
   launch(q.feet[which],!other.grounded?Math.min(prep,other.swing.duration-other.swing.t+cadence):prep);
   q.last=which;q.elapsed=0;
 }
 // A rapid reversal must not stretch a grounded leg indefinitely.
 for(const [i,f] of q.feet.entries()){
   const side=i?1:-1,[x,z]=offset(p,f.x,f.z),d=Math.hypot(x-side*.108,z);
   if(!f.grounded&&side*x<.06&&f.height<.32){
     const [X,Z]=reach(p,mix(side*.06,x,ease((f.height-.142)/.178)),z);
     f.x=X;f.z=Z;
   }else if(d>.588){
     if(f.grounded)launch(f,.17);
     const [X,Z]=reach(p,side*.108+(x-side*.108)*.588/d,z*.588/d);
     f.x=X;f.z=Z;
   }
 }
 const [L,R]=q.feet;
 const dz0=R.z-L.z,dx0=R.x-L.x;
 q.swing=relax(q.swing,clamp((dx0*s+dz0*c)*1.58,-1,1),22,dt);
 q.bob=relax(q.bob,clamp((L.height+R.height-.208)*1.97)-q.load,26,dt);
 q.stride=relax(q.stride,clamp((L.height-R.height)*3,-1,1),18,dt);
}
// Stay square in a shuffle. At a run the pelvis follows the velocity,
// the shoulders open towards the pass and the eyes follow the ball.
// Preserve the chosen shoulder when a lob crosses directly behind.
export function travelFacing(p,bearing){
 const speed=Math.hypot(p.vx,p.vz);
 const run=ease((speed-(p.defending?1.95:1.52))/1.91);
 if(!run||p.pick>0||p.seal>0){p.scanSide=0;return bearing}
 const track=Math.atan2(p.vx,p.vz);
 let diff=angle(bearing-track);
 if(Math.abs(diff)>2.71&&p.scanSide&&p.scanSide*diff<0)diff+=p.scanSide*2*PI;
 if(Math.abs(diff)>.35)p.scanSide=Math.sign(diff);
 return track+mix(diff,clamp(diff*.216,-.244,.244),run);
}
// Yaw has angular velocity, a finite braking time and a short anticipation
// on shots. Never spin along the long arc when the aim crosses ±pi.
export function steer(p,dt){
 let error=angle(p.facing-p.angle);
 const urgent=p.charging||p.gather,quick=urgent||p.pass>.15;
 const run=ease((Math.hypot(p.vx,p.vz)-.36)/3.1);
 const cap=urgent?12.3:quick?9.2:mix(4.82,8.12,run);
 const omega=quick?27:mix(12,18,run);
 const momentum=p.yawSpeed||0;
 if(!quick&&Math.abs(error)>2.8&&Math.abs(momentum)>1.35&&error*momentum<0)
   error+=Math.sign(momentum)*2*PI;
 const limit=quick?228:mix(42,89,run);
 const accel=clamp(omega*omega*error-2*omega*momentum,-limit,limit);
 const speed=clamp(momentum+accel*dt,-cap,cap);
 p.yawSpeed=speed;
 p.angle+=Math.sign(speed)===Math.sign(error)&&Math.abs(speed*dt)>Math.abs(error)?error:speed*dt;
}
// A cut loads the outside leg, then pushes across the support foot and
// blends into the requested exit direction. Its speed is continuous on both
// ends even if the thumbstick reverses at full sprint.
export function cutVelocity(p,freeX,freeZ,dt){
 const c=p.cutDrive;
 if(!c||p.skill<=0||p.gather||p.charging)return null;
 const elapsed=.43-p.skill+dt,brace=ease(elapsed/.109),push=ease((elapsed-.058)/.174);
 const out=ease((elapsed-.245)/.185);
 const x=mix(mix(c.vx,.21*c.vx,brace),c.x,push);
 const z=mix(mix(c.vz,.21*c.vz,brace),c.z,push);
 return {x:mix(x,freeX,out),z:mix(z,freeZ,out)};
}
export function resetPose(p){p.pose=setup(p);p.yawSpeed=0;p.scanSide=0}
export function locomotion(p,owner,ball,dt){
 let q=p.pose;
 if(!q||Math.hypot(q.x-p.x,q.z-p.z)>1){resetPose(p);q=p.pose}
 const dx=(p.x-q.x)/dt,dz=(p.z-q.z)/dt;
 const step=Math.hypot(dx,dz),v=Math.min(step,9);
 const prevX=q.vx,prevZ=q.vz;
 q.vx=relax(q.vx,dx,26,dt);q.vz=relax(q.vz,dz,26,dt);
 q.speed=relax(q.speed,v,16,dt);
 const c=Math.cos(p.angle),s=Math.sin(p.angle);
 const accX=(q.vx-prevX)/dt,accZ=(q.vz-prevZ)/dt;
 const run=ease(q.speed/5.75);
 q.ax=relax(q.ax,clamp((accX*c-accZ*s)*.042,-1,1),10,dt);
 q.az=relax(q.az,clamp((accX*s+accZ*c)*.04,-1,1),10,dt);
 q.turn=relax(q.turn,clamp(angle(p.angle-q.angle)/dt*.112,-1,1),15,dt);
 q.drive=relax(q.drive,run,17,dt);
 q.stop=relax(q.stop,clamp((Math.hypot(prevX,prevZ)-step)*.58),12,dt);
 const sprint=ease((q.speed-2.25)/2.17)*clamp((q.vx*s+q.vz*c)/2.93);
 q.defense=relax(q.defense,p.defending&&owner!==p?1-.96*sprint:0,13,dt);
 q.brace=relax(q.brace,p.pick>0?1:0,14,dt);
 q.pass=relax(q.pass,p.pass>.161?1:0,p.pass>.161?36:13,dt);
 const change=p.cutDrive&&p.skill>0?(.43-p.skill)/.43:0;
 const load=change?Math.sin(PI*clamp(change/.56)):0;
 const offside=p.cutDrive?Math.sign(p.cutDrive.x*c-p.cutDrive.z*s):0;
 q.coil=relax(q.coil,load,29,dt);
 q.pivot=relax(q.pivot,offside*load,24,dt);
 q.hitX=relax(q.hitX,clamp((p.impactX||0)*c-(p.impactZ||0)*s,-1,1),21,dt);
 q.hitZ=relax(q.hitZ,clamp((p.impactX||0)*s+(p.impactZ||0)*c,-1,1),21,dt);
 q.box=relax(q.box,p.seal>0?1:0,17,dt);
 q.cut=relax(q.cut,p.skill>0?Math.sin(PI*clamp(1-p.skill/.43)):0,22,dt);
 q.dribble=relax(q.dribble,owner===p&&!p.charging&&!p.gather&&p.fake<=0?1:0,19,dt);
 const x=owner===p||p.follow>.14?(p.team===0?1:-1)*RIM:ball.x;
 const z=owner===p||p.follow>.14?0:ball.z;
 const watch=angle(Math.atan2(x-p.x,z-p.z)-p.angle);
 // Keep the current shoulder when the target is almost directly behind.
 const look= Math.abs(watch)>2.79&&Math.abs(q.watch)>.12?Math.sign(q.watch)*.95:clamp(watch,-1,1);
 q.watch=relax(q.watch,look,11,dt);
 gait(p,q,dt,v,run);
 q.x=p.x;q.z=p.z;q.angle=p.angle;
}
const keys=["pivot","coil","hitX","hitZ","box","drive","defense","ax","az","turn","swing","stride","bob","stop","cut","dribble","watch","pass","brace","load"];
export function capturePose(p){
 if(!p)return null;
 const q={feet:p.feet.map(({x,z,height,pitch,yaw,grounded})=>({x,z,height,pitch,yaw,grounded}))};
 for(const key of keys)q[key]=p[key];
 return q;
}
export function samplePose(a,b,t){
 if(!a||!b)return a;
 const q={feet:[]};
 for(const key of keys)q[key]=mix(a[key],b[key],t);
 for(let i=0;i<2;i++){
   const f=a.feet[i],g=b.feet[i];
   q.feet.push({x:mix(f.x,g.x,t),z:mix(f.z,g.z,t),height:mix(f.height,g.height,t),pitch:mix(f.pitch,g.pitch,t),
     yaw:f.yaw+angle(g.yaw-f.yaw)*t,grounded:f.grounded&&g.grounded});
 }
 return q;
}


// The floor interrupts a constant-acceleration arc. There is no sine-wave
// pause at the bounce. One hand-to-hand transfer contains exactly one bounce.
export function bounceLift(p){
 const t=p.bounce/PI%1;
 return 1-4*Math.min(t,1-t)**2;
}
export function ballOffset(p,b){
 const c=Math.cos(p.angle),s=Math.sin(p.angle);
 return {x:(b.x-p.x)*c-(b.z-p.z)*s,y:b.y,z:(b.x-p.x)*s+(b.z-p.z)*c};
}
export function carryBall(p,b,free=false){
 const c=Math.cos(p.angle),s=Math.sin(p.angle),k=p.height/1.95;
 const run=p.pose?.drive||0,lift=bounceLift(p);
 const floor=.126,reach=(.39+.052*run)*k;
 let x=p.hand*reach,y=floor+lift*k*(.925-.151*run),z=.25+run*(.129+.1*(1-lift));
 if(p.skill>0){
   const t=clamp(1-p.skill/.43);
   const a=p.transfer||{x:-x,y,z};
   const across=ease((t-.044)/.872);
   const low=Math.sin(PI*t);
   x=mix(a.x,x,across);
   if(p.dribbleMove==="behind"){
     x+=.201*Math.sin(2*PI*t)*-p.hand;
     z=mix(a.z,z,t)-low*(.71+.153*run);
   }else if(p.dribbleMove==="retreat"){
     z=mix(a.z,z,t)+low*.255;
   }else z=mix(a.z,z,t)+low*(.22-.099*run);
   y=floor+lift*mix(a.y-floor,k*(.925-.151*run),ease(t*3))*(1-.29*low);
 }
 if(p.charging||p.gather||p.fake>0){
   const collect=p.gather,throwing=p.charging||collect;
   const a=collect?clamp(collect.timer/collect.duration):p.charging?clamp(p.charge/p.window.optimal):.63*Math.sin(PI*clamp(p.fake/.27));
   const time=collect?collect.timer:p.charging?p.charge:Math.min(.27-p.fake,p.fake);
   const gather=ease(time/(throwing ? .154 : .106));
   const origin=throwing&&p.pocket?p.pocket:{x,y,z};
   const soft=collect?.move==="floater",sweep=protection(collect,a);
   const top=collect?.dunk?3.244:p.height+(free?.265:soft?.584:collect?.56:.475);
   const finish=collect?(p.finishSide||1):1;
   const lifted=liftPhase(collect,a);
   const raise=collect?.dunk?mix(ease(a),1-(1-lifted)**2,.58):
      collect?ease(.17*a+.83*lifted):ease(a);
   const height=mix(1.123*k,top,raise)
      +.113*Math.abs(sweep)-.112*Math.sin(PI*a);
   const extension=(collect?.dunk ? .45 : .358)+.099*Math.sin(PI*a);
   // Bring the ball outside the leading knee, then lift into the release
   // pocket. Two hands centre the ball above the shoulders.
   const reachX=collect?(p.twoHand?.087*Math.sin(PI*a):finish*((collect.dunk?.083:.172)+.096*Math.sin(PI*a)))
     :.052+.076*Math.sin(PI*a);
   x=mix(origin.x,reachX-.454*sweep*finish,gather);
   y=mix(origin.y,height,gather);
   z=mix(origin.z,extension,gather);
 }
 b.x=p.x+c*x+s*z;b.z=p.z+c*z-s*x;b.y=Math.max(floor,y);
 if(p.pickup){
   const a=p.pickup,u=clamp(b.t/a.duration),g=ease(u/.55),out=ease((u-.52)/.48);
   const reach=.312+.07*(1-u);
   b.x=mix(mix(a.x,p.x+s*reach,g),b.x,out);
   b.y=mix(mix(a.y,1.303*k,g),b.y,out);
   b.z=mix(mix(a.z,p.z+c*reach,g),b.z,out);
 }
}
