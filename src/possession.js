import {clamp} from "./clubs.js";
import {WIDTH,LENGTH} from "./court.js";
import {courtRules} from "./whistle.js";
import {laneRisk} from "./sets.js";

const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
export function threatened(m,p,q){
 if(!courtRules(m)||m.inbound||m.phase!=="live"||dist(p,q)<3.89)return false;
 // Accuracy is a function of the lane, length and traffic at each end.
 // A clean pass between stationary teammates cannot randomly miss.
 const d=dist(p,q),lane=laneRisk(m,p,q),contest=m.coverage(p);
 const close=m.coverage(q),moving=Math.hypot(q.vx,q.vz);
 const long=clamp((d-6.2)/5.88);
 const rush=clamp((contest-.36)*1.8)+.46*clamp(moving/5);
 if(long<.13&&lane<.36&&rush<.88)return false;
 const skill=(p.creation??(p.role===0?85:76))*.68+(q.control??77)*.32;
 const risk=(.026*long+.019*lane+.02*close+.019*rush)*clamp(1+(77-skill)*.022,.39,1.45);
 return m.random()<risk*(m.human(p)?.49:1);
}
export function bobble(m,b){
 const q=b.to;
 const u=q.x-b.launch.x,v=q.z-b.launch.z,r=Math.hypot(u,v)||1;
 const speed=clamp(r*.92,4.34,8.52);
 // A bad catch continues in the direction of the actual pass. The ball
 // stays playable until someone controls it or it hits outside the floor.
 b.type="loose";b.t=0;b.rebound=false;b.vy=-1.16;
 b.vx=u*speed/r+q.vx*.28;b.vz=v*speed/r+q.vz*.28;
 b.lostBy=b.from.uid;b.to=null;b.from.fumble=.21;
 q.fumble=.36;m.lastPass=null;m.pickPlay=null;
 m.push("bobble",{team:q.team,player:q.name});
}
export function outOfPlay(m,b){
 if(!b.lostBy)return false;
 const x=Math.abs(b.x),z=Math.abs(b.z);
 const end=x>=LENGTH;
 if(!end&&z<WIDTH)return false;
 if(b.y>.135&&x<LENGTH+1.08&&z<WIDTH+.92)return false;
 const team=1-m.poss;
 const spot=end?{x:Math.sign(b.x)*(LENGTH+.38),z:clamp(b.z,-6.77,6.77)}:
    {x:clamp(b.x,-LENGTH+.67,LENGTH-.67),z:Math.sign(b.z)*(WIDTH+.34)};
 m.turnOver("传球出界");
 m.sideOut={team,spot,clock:24,front:(team?-1:1)*spot.x>=0,end};
 b.type="dead";b.vx=b.vy=b.vz=0;
 return true;
}
export function createdShot(m,p,finish){
 const pass=m.lastPass;
 if(pass?.to!==p)return false;
 if(!courtRules(m))return m.elapsed-pass.when<(m.cfg.liveBench?3.27:4.8);
 const age=m.elapsed-pass.when;
 return !pass.selfMade&&age<(finish?2.31:2.05)&&(pass.carried||0)<(finish?3.62:2.17);
}
