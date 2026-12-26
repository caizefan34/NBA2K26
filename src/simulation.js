import {CLUBS,clamp,mix,lineup,randomStream} from './clubs.js';

import {signPlayer,syncLock,beforeLock,userOffBall,setPick,creditPick} from "./player-lock.js";
import {takeSteps,gatherStep} from "./finishing.js";
import {extraTime,recordFoul,whistle,illegalContact,courtRules} from "./whistle.js";
import {tipEnabled,jumpSetup,jumpTick,periodThrow} from "./jump-ball.js";
import {startInbound,inboundTick,runningClock,runBack} from "./inbound.js";
import {pursueBoard,elevation,reboundValue} from "./boards.js";
import {beginPass,advancePass} from "./handling.js";
import {plansFor,recordPlay} from "./bench-book.js";
import {outOfPlay,threatened,bobble,createdShot} from "./possession.js";
import {onDish} from "./sets.js";
import {matchUp} from "./matchups.js";
import {plans,readPlay,offBall,guardTarget,runSet} from "./strategy.js";
import {RIM,HEIGHT,ARC,LENGTH,WIDTH,outsideThree,FOUL} from "./court.js";
export {RIM,HEIGHT,ARC,LENGTH,WIDTH};
import {travelFacing,steer,cutVelocity,locomotion,resetPose,bounceLift,ballOffset,carryBall} from "./motion.js";
import {rotations,courtTime,stoppage,restTeam,remaining,foulOuts} from "./rotation.js";
export const DT=1/60;
export const ATTACK=t=>t===0?1:-1;
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const basket=t=>({x:ATTACK(t)*RIM,z:0});
export const range=p=>Math.hypot(p.x-ATTACK(p.team)*RIM,p.z);
export const deep=p=>outsideThree(p.x-ATTACK(p.team)*RIM,p.z);
const zero=()=>({x:0,z:0});
export const stats=()=>({pts:0,ast:0,reb:0,stl:0,blk:0,fgm:0,fga:0,tpm:0,tpa:0,tov:0,dunk:0,ftm:0,fta:0,pf:0});
const dt=DT;
export const RACKS=[
  [11.32,-6.99,"左侧底角"],[7.28,-5.26,"左翼"],[5.11,0,"弧顶"],
  [7.28,5.26,"右翼"],[11.32,6.99,"右侧底角"]
];
export const RACK_SIZE=5,SHOTS=RACKS.length*RACK_SIZE,CONTEST_TIME=75;
const normalized=(x,z)=>{const d=Math.hypot(x,z)||1;return {x:x/d,z:z/d}};
export const clock=s=> Math.floor(Math.max(0,Math.ceil(s))/60)+":"+String(Math.max(0,Math.ceil(s))%60).padStart(2,"0");
const first=(list,rank)=>{
  let best=null, val=-Infinity;
  for(const item of list){const v=rank(item);if(v>val){best=item;val=v}}
  return best;
};
const pressed=(input,last,k)=>!!input[k]&&!last[k];
const timerKeys=["steal","block","skill","pass","stun","follow","pick","roll","jump","land","cool","cut","fake","celebrate","fumble","protect"];
const ballTemplate=()=>({type:"held",x:0,y:1,z:0,spin:0,t:0,vx:0,vy:0,vz:0});

function makePlayer(data, team, index, id){
  const p={...data,team,index,id,stats:stats(),x:0,z:0,vx:0,vz:0,angle:0,facing:0,
    stride:0,bounce:0,hand:1,energy:1,fatigue:0,seconds:0,plus:0,played:id>=0,charge:0,charging:false,run:false,
    target:zero(),gather:null,drift:0,mark:null,defending:false};
  for(const k of timerKeys)p[k]=0;
  return p;
}
export function shotWindow(p,pressure=0,difficulty=1){
  const dist=range(p);
  const ability=dist<3?p.finish:deep(p)?p.shoot:p.mid??p.shoot;
  const fatigue=1-p.energy;
  const optimal=0.61 + clamp((dist-3)*0.015,-0.04,0.09) + fatigue*0.075 - (ability-80)*0.0018;
  const tolerance=clamp(0.096+(ability-80)*0.0011-0.038*pressure-0.023*fatigue
     -Math.max(0,dist-7.4)*0.012+(1-difficulty)*0.019,0.034,0.16);
  return {optimal,tolerance};
}

export class Match {
  constructor(options={}) {
    this.cfg={clubs:CLUBS.slice(0,2),n:5,period:60,periods:4,to:0,difficulty:1,practice:false,
      players:1,seed:Date.now(),...options};
    const c=this.cfg;
    if(c.challenge)Object.assign(c,{practice:true,n:1,players:1,to:0,period:CONTEST_TIME});
    this.random=randomStream(c.seed);
    this.level=clamp(c.difficulty,0,2);
    if(c.rosterSheets){
      if(c.practice||c.rosterSheets.length!==2||c.rosterSheets.some(list=>list.length<c.n||new Set(list.map(p=>p.uid)).size!==list.length))
        throw Error("实名对局名单不完整或有重复球员");
    }
    this.teams=c.clubs.map((club,t)=>{
      if(t===1&&c.practice)return [];
      return (c.rosterSheets?c.rosterSheets[t].slice(0,c.n):lineup(club,c.n)).map((info,i)=>makePlayer(info,t,i,t*c.n+i));
    });
    this.all=this.teams.flat();
    rotations(this,makePlayer);signPlayer(this);
    this.plans=plans();this.benchBook=plansFor();this.route=null;
    this.score=[0,0];this.fouls=[0,0];this.lateFouls=[0,0];this.trip=null;this.period=1;this.time=c.period;
    this.elapsed=0;this.phase="live";this.delay=0;this.poss=0;
    this.units=[this.teams[0][0],this.teams[1][0]];
    this.lastInput=[{},{}];this.events=[];this.history=[];this.splits=[];this.shots=[];
    this.ball=ballTemplate();
    this.led=0;this.net=[0,0];this.run=[0,0];this.lastScore=null;
    this.reset(0,true);
    if(tipEnabled(this))jumpSetup(this);
  }

  clearActions(p){
    for(const k of timerKeys)p[k]=0;
    p.cutDrive=null;p.impactX=p.impactZ=p.seal=0;
    p.window=null;p.stride=0;p.pocket=null;p.transfer=null;p.finishSide=1;p.twoHand=false;p.finishMove=null;
    p.raise=1;p.charge=0;p.charging=false;p.gather=null;p.pickup=null;p.dribbleMove=null;
    resetPose(p);
  }
  push(type,data={}){this.events.push({type,at:this.elapsed,...data})}
  drain(){const list=this.events;this.events=[];return list}
  other(p){return this.teams[1-p.team]}
  human(p){return this.lock?p.uid===this.lock.uid:p.team<this.cfg.players && this.units[p.team]===p}
  get shotLimit(){return this.cfg.n===5 ? 24 : 16}
  get timed(){return !this.cfg.practice && !this.cfg.to}
  get outcome(){return this.score[0]>this.score[1]?0:1}
  get rack(){return Math.min(RACKS.length-1,Math.floor(this.currentShot/RACK_SIZE))}
  get currentShot(){return Math.min(SHOTS-1,this.shots.length-(this.ball.type==="held"?0:1))}
  get label(){return this.cfg.challenge?"三分挑战":this.cfg.practice?"热身":this.cfg.to?`${this.cfg.to} 分制`:this.period>this.cfg.periods?`OT ${this.period-this.cfg.periods}`:`Q${this.period}`}
  summary(t){
    const totals=stats();
    for(const p of this.squads[t])for(const k of Object.keys(totals))totals[k]+=p.stats[k];
    return totals;
  }

  reset(team,opening=false) {
    if(this.cfg.challenge&&(this.shots.length>=SHOTS||this.time<=0)){this.end();return}
    if(this.cfg.practice)team=0;
    stoppage(this);
    const dir=ATTACK(team), n=this.cfg.n, half=opening || n===1 || this.cfg.practice;
    const lineupX=half?4.4:-9.9;
    this.phase="live";this.trip=null;this.delay=0;this.poss=team;
    this.whistle=null;this.recovery=null;this.inbound=null;this.sideOut=null;this.contactAt=0;
    this.clock=this.shotLimit;this.backcourt=8;this.crossed=half;
    this.posTime=0;this.lastPass=null;this.pickPlay=null;this.tip=null;
    for (const p of this.all) {
      const i=p.index, atk=p.team===team;
      const spawn=[ [lineupX,0],[half?7.7:-5.2,-5.65],[half?7.8:-3.8,5.65],[half?11.6:0,-2.2],[half?10.6:1.7,2.25] ][i];
      if(n===3 && i===2 && half){spawn[0]=10;spawn[1]=3.3}
      p.x=dir*(atk ? spawn[0] : half ? (i===0?6.7:mix(spawn[0],RIM,0.33)) : [0.5,2.4,2.2,5.6,6.8][i]);
      p.z=spawn[1]*(atk?1:0.74);
      p.vx=p.vz=0;p.angle=dir*(atk?1:-1)*Math.PI/2;p.facing=p.angle;p.hand=(i%2===0?-1:1)*dir;
      if(this.cfg.challenge){
        [p.x,p.z]=RACKS[Math.floor(this.shots.length/RACK_SIZE)];
        p.facing=p.angle=Math.atan2(RIM-p.x,-p.z);
      }
      p.charging=false;p.charge=0;p.gather=null;p.defending=!atk;
      p.energy=Math.min(remaining(p),p.energy+(this.rotations?.068:.15));p.run=false;p.mark=null;
      this.clearActions(p);
    }
    this.ball=ballTemplate();
    this.control(this.teams[team][0],true);
    this.ballPosition();
    this.aiDelay=0.6+this.random()*0.7;
    this.units[team]=this.owner;
    if(!this.cfg.practice)this.units[1-team]=this.teams[1-team][0];
    if(this.lock)syncLock(this);
  }
  control(p,fresh=false){
    const changed=this.poss!==p.team;
    const b=this.ball;
    // Rebounds and steals keep the ball at the catch point. Pull it into
    // the chest while the player comes down instead of teleporting it.
    if(!fresh&&(b.type==="loose"||changed)){
      p.pickup={x:b.x,y:b.y,z:b.z,duration:b.y>1.92?.334:.268};
      p.bounce=Math.PI;
      b.from=b.to=null;
    }else p.pickup=null;
    this.owner=p;
    this.ball.type="held";this.ball.t=0;
    this.units[p.team]=p;
    if(changed||fresh){
      this.route=null;
      this.poss=p.team;this.posTime=0;this.lastPass=null;this.pickPlay=null;
      this.clock=this.shotLimit;this.backcourt=8;this.crossed=p.x*ATTACK(p.team)>=0;
      if(changed&&this.teams[1-p.team].length)this.switchDefender(1-p.team,true);
    }
    p.protect=0.34;p.charging=false;p.charge=0;
    this.aiDelay=0.38+this.random()*0.57;
    this.aiBias=this.random();
    this.ballPosition();
  }
  nearest(p,team,skip=null) {return first(this.teams[team],d=>d===skip?-Infinity:-distance(p,d))}
  coverage(p){
    if(!p)return 0;
    let highest=0;
    const hoop=basket(p.team),direction=normalized(hoop.x-p.x,-p.z);
    for(const d of this.other(p)){
      const dist=distance(d,p);
      const facing=((d.x-p.x)*direction.x+(d.z-p.z)*direction.z)/(dist||1);
      const effort=(d.block>0 ? 1.32 : d.defending ? 1.02 : 0.8)*(d.stun>0?0.2:1);
      highest=Math.max(highest,clamp((2.65-dist)/2.14) * clamp(0.75+0.42*facing,0.28,1) *
        effort*(0.94+(d.def-76)*0.009));
    }
    return clamp(highest);
  }
  switchDefender(t,auto=false){
    const target=this.owner||this.ball;
    const old=this.units[t];
    let choice=this.nearest(target,t);
    if(!auto && choice===old && this.teams[t].length>1)
      choice=this.nearest(target,t,old);
    if(choice)this.units[t]=choice;
  }
  passTarget(p,x=0,z=0,playerIndex=-1){
    const mates=this.teams[p.team].filter(m=>m!==p);
    const direct=mates.find(q=>q.index===playerIndex);
    if(direct)return direct;
    const aim=Math.hypot(x,z)>0.24;
    return first(mates,m=>{
      const d=distance(p,m)||1;
      const along=(x*(m.x-p.x)+z*(m.z-p.z))/d;
      const open=1-this.coverage(m);
      const attack=(range(p)-range(m))/10;
      return (aim?along*3.2:attack+open*1.45) - d*0.018 + open*0.25 + (m.roll>0?0.6:0);
    });
  }
  passTo(p,q){
    if(!q||q===p||p.gather||p.fumble>0)return;
    const lob=distance(p,q)>8&&range(q)<3;
    const pass=beginPass(this,p,q,lob);
    p.charging=false;p.charge=0;p.pass=pass.wind+.239;p.pickup=null;
    p.facing=Math.atan2(q.x-p.x,q.z-p.z);
    this.ball={...ballTemplate(),spin:this.ball.spin,...pass};
    this.owner=null;
    this.units[p.team]=q;
    onDish(this,p,q);recordPlay(this,p.team,"pass");
    this.ball.rushed=threatened(this,p,q);
    this.push("pass",{team:p.team,receiver:q.name});
    if(!this.cfg.practice)this.switchDefenderForPass(q);
    p.cut=1.15;
  }
  switchDefenderForPass(q){
    const t=1-q.team, d=this.nearest(q,t);
    if(d && distance(this.units[t],q)>4.4)this.units[t]=d;
  }
  crossover(p,x,z,sprint=false) {
    if(p.skill>0||p.energy<0.12||p.cool>0||p.charging)return;
    p.transfer=ballOffset(p,this.ball);p.pickup=null;
    p.hand*=-1;p.energy=clamp(p.energy-0.12);p.skill=0.43;p.cool=0.82;p.protect=0.39;
    const dir=ATTACK(p.team);
    const side=Math.abs(z)>0.22?Math.sign(z):-p.hand*dir;
    const retreat=x*dir<-.4;
    if(this.lastPass?.to===p)this.lastPass.selfMade=true;
    p.dribbleMove=retreat?"retreat":sprint?"behind":"cross";
    p.cutDrive={vx:p.vx,vz:p.vz,x:(retreat?-5.63:sprint?4.38:3.55)*dir,z:side*(retreat?1.56:sprint?4.87:5.54)};
    const d=this.nearest(p,1-p.team);
    if(d&&distance(d,p)<1.9 && !this.human(d)){
      d.stun=0.26+(2-this.level)*0.09;
      d.vz=-side*2.15;
    }
    this.push("move",{team:p.team,style:p.dribbleMove,human:this.human(p)});
  }
  screen(p,requested=0) {
    if(this.pickPlay && this.pickPlay.end>this.elapsed)return;
    const mate=first(this.teams[p.team],q=>q===p||q.uid===this.lock?.uid?-Infinity:q.height*4-distance(q,p)*0.09);
    if(!mate)return;
    const defender=this.nearest(p,1-p.team);
    if(!defender)return;
    const side=requested||(p.z>0?-1:1);
    this.pickPlay={player:mate,leader:p,x:defender.x-ATTACK(p.team)*0.18,z:defender.z+side*0.76,
      end:this.elapsed+3.1,side};
    this.push("screen",{team:p.team,player:mate.name});
  }
  steal(d){
    if(d.cool>0||d.stun>0)return;
    d.steal=0.36;d.cool=0.94;d.energy=clamp(d.energy-0.058);
    const p=this.owner;
    if(!p || d.team===p.team || p.protect>0 || p.gather || p.charging)return;
    const dist=distance(p,d);
    const exposed=1-bounceLift(p);
    const reach=this.human(d)?.213-.043*this.level:courtRules(this)?.259:.32;
    if(dist<1.62 && this.random()<clamp(reach+((d.swipe??d.def)-(p.control??p.speed))*.007+(1.2-dist)*.18+exposed*.13,.042,.59)){
      this.stolen(d,p);
    }else{
      d.stun=this.human(d)?.38:.25;
      if(courtRules(this)&&dist<1.46&&!this.whistle&&this.random()<clamp(.278+.091*exposed+(80-d.def)*.004,.16,.46)){
        this.whistle={attacker:p,defender:d,reason:"打手犯规"};
      }
    }
  }
  stolen(d,p){
    d.stats.stl++;p.stats.tov++;recordPlay(this,p.team,"lost");p.fumble=0.48;p.charging=false;p.charge=0;
    this.control(d);this.push("steal",{team:d.team,player:d.name});
  }
  block(p) {
    if(p.cool>0 || p.jump>0 || p.stun>0)return;
    p.block=0.6;p.jump=0.6;p.cool=0.77;p.energy=clamp(p.energy-0.04);
    let q=this.owner;
    if(q&&q.team!==p.team){
      let v=normalized(q.x-p.x,q.z-p.z);
      p.vx=p.vx*0.5+v.x*1.95;p.vz=p.vz*0.5+v.z*1.95;
    }
    this.push("jump",{team:p.team});
  }
  // A personal foul freezes further possession changes until the restart.
  // A live shot at the horn settles, including earned free throws, before Q/OT changes.
  award(p,d,attempts){
    recordFoul(this,p,d,attempts);
  }
  atLine(){
    foulOuts(this);
    const trip=this.trip,p=this.all[trip.who],t=p.team,dir=ATTACK(t);
    this.phase="free";this.poss=t;this.lastPass=null;this.pickPlay=null;
    this.crossed=true;this.clock=14;this.delay=0;trip.turn++;trip.wait=0;
    this.units[t]=this.owner=p;this.units[1-t]=this.teams[1-t][0];
    this.ball=ballTemplate();
    for(const team of this.teams){
      let i=0;
      for(const q of team){
        q.charge=q.vx=q.vz=0;q.charging=q.run=false;q.gather=null;
        q.defending=q.team!==t;
        if(q===p){
          q.x=dir*(FOUL-.25);q.z=0;q.angle=q.facing=dir*Math.PI/2;
        }else{
          const spot=(q.team===t?[[10.23,-2.91],[10.23,2.91],[4.5,-2.7],[4.5,2.7]]:
            [[11.67,-2.91],[11.67,2.91],[8.9,-2.91],[8.9,2.91],[3.25,0]])[i++];
          q.x=dir*spot[0];q.z=spot[1];q.facing=q.angle=Math.atan2(dir*RIM-q.x,-q.z);
        }
        this.clearActions(q);
      }
    }
    this.ballPosition();
    this.push("line",{team:t,current:trip.turn,total:trip.total,player:p.name});
  }
  freeTick(inputs){
    const trip=this.trip,p=this.all[trip.who],t=p.team;
    const human=this.human(p),key=inputs[t]?.shoot;
    if(!this.owner){
      p.follow=Math.max(0,p.follow-dt);
      this.stepBall();return;
    }
    trip.wait+=dt;
    if(!p.charging){
      p.bounce+=dt*5.9;
      if((human&&key&&!this.lastInput[t]?.shoot)||(!human&&trip.wait>=.64)||trip.wait>5){
        p.pocket=ballOffset(p,this.ball);
        p.charging=true;p.charge=0;
        p.window={optimal:.636,tolerance:clamp(.109+((p.foulShot??p.shoot)-80)*.001+(1-this.level)*.019,.066,.151)};
        trip.auto=trip.wait>5;
      }
    }
    if(p.charging){
      const ai=!human||trip.auto;
      if(!ai&&!key&&p.charge<.1){p.charging=false;p.charge=0;return}
      if(ai?p.charge>=p.window.optimal:!key||p.charge>=p.window.optimal*1.54){
        const error=p.charge-p.window.optimal;
        const green=!ai&&Math.abs(error)<=p.window.tolerance;
        const chance=ai?clamp(p.foulShot!=null?p.foulShot*.01:.762+(p.shoot-77)*.006,.46,.967):green?1:clamp(.87-2.05*(Math.abs(error)-p.window.tolerance),.05,.94);
        const made=this.random()<chance;
        const kind=ai?"罚球":green?"完美罚球":error<0?"罚球偏早":"罚球偏晚";
        this.ballPosition();
        const source={x:this.ball.x,y:this.ball.y,z:this.ball.z};
        p.raise=clamp(p.charge/p.window.optimal);
        p.stats.fta++;p.follow=.49;p.dunk=false;p.layup=false;p.charging=false;p.charge=0;
        const attempt={x:p.x,z:p.z,id:p.id,team:t,number:p.number,uid:p.uid,made,kind,period:this.period,clock:this.time,pts:1,free:true};
        this.shots.push(attempt);this.owner=null;
        this.ball={...ballTemplate(),spin:this.ball.spin,...source,type:"shot",source,from:p,free:true,duration:.93,made,points:1,kind,
          target:{x:ATTACK(t)*RIM-(made?.01:.215)*ATTACK(t),z:0},great:green,pressure:0,attempt};
        this.push("shot",{team:t,kind,points:1,perfect:green,distance:range(p),pressure:0,human:!ai,free:true,error});
        return;
      }
      p.charge+=dt;
    }
    this.ballPosition();
  }

  beginShot(p,sprint=false,side=0){
    if(p.gather||p.charging||p.fumble>0||p.follow>0)return;
    p.pocket=ballOffset(p,this.ball);p.pickup=null;
    const g=sprint?takeSteps(p,this.coverage(p),side,this.cfg.liveBench,courtRules(this)&&!this.human(p)):null;
    p.finishMove=g?.move||null;
    if(g){
      p.finishSide=g.hand;
      p.twoHand=!!(g.dunk&&range(p)<1.56&&(p.role>=3||p.height>2.02));
      p.gather=g;p.run=false;p.protect=g.duration+.09;
      p.facing=Math.atan2(ATTACK(p.team)*RIM-p.x,-p.z);
      this.push("gather",{team:p.team,dunk:g.dunk,move:g.move});
      return;
    }
    p.charging=true;p.charge=0;
    p.window=shotWindow(p,this.coverage(p),this.human(p)?this.level:1);
    // Identical judging for every jersey, difficulty setting and local high score.
    if(this.cfg.challenge)p.window={optimal:.65+this.rack*.009,tolerance:this.currentShot%RACK_SIZE===4?.061:.085};
  }
  release(p,automatic=false,finish=null){
    if(!finish&&!p.charging)return;
    const c=this.cfg, dir=ATTACK(p.team), d=range(p), is3=deep(p);
    const ai=!this.human(p), pressure=this.coverage(p);
    const timing=finish?0:p.charge-p.window.optimal;
    if(!ai&&!finish&&p.charge<0.116&&!automatic){
      p.charging=false;p.charge=0;p.fake=0.27;
      this.push("fake",{team:p.team});return;
    }
    const great=!ai&&!finish&&Math.abs(timing)<=p.window.tolerance;
    const missBy=finish?0:Math.max(0,Math.abs(timing)-p.window.tolerance);
    const dunk=!!finish?.dunk, close=d<2.75;
    const soft=finish?.move==="floater",euro=finish?.move==="euro";
    const attr=close||soft?p.finish:is3?p.shoot:p.mid??p.shoot;
    const far=Math.max(0,d-7.65);
    const difficulty=ai?(this.level-1)*0.087:(1-this.level)*0.06;
    let chance=(is3?0.46:close?0.76:0.585)+(attr-81)*0.0066-pressure*(ai?(is3?0.168:0.218):0.30)
      +difficulty-(1-p.energy)*0.12-far*0.088;
    if(c.liveBench&&ai){
      const setFeet=Math.hypot(p.vx,p.vz)<.69;
      const assisted=this.lastPass?.to===p&&this.elapsed-this.lastPass.when<1.8;
      if(setFeet&&!finish)chance+=(assisted?.049:.029)*(1-.34*pressure);
      if(c.n===5&&is3)chance-=.049+.026*clamp(1-pressure*1.53);
      if(c.n===5&&close&&!dunk)chance-=.023+.097*clamp((pressure-.38)/.53);
      if(c.n===5&&dunk)chance-=.13*clamp((pressure-.28)/.43);
    }
    if(finish)chance+=dunk?.25:soft?-.048:euro?.061:ai?.021:.118;
    else if(!ai){
      // Timing cannot erase a defender in the shooting lane. Catch-and-shoot
      // rewards moving the ball; a clean release in space is still guaranteed.
      const contest=clamp((pressure-.24)/.62);
      const catchAndShoot=this.lastPass?.to===p&&this.elapsed-this.lastPass.when<1.55;
      chance+=great?mix(.50,.034,Math.sqrt(contest)):.097-missBy*1.86;
      if(catchAndShoot)chance+=.058;
      if(great&&pressure<.26&&far<1.5)chance=1;
    }
    const points=is3?3:2;
    const blocker=first(this.other(p),q=>{
      if(q.block<0.085 || q.block>0.565 || distance(q,p)>1.75 || (q.x-p.x)*dir< -0.45)return -Infinity;
      return q.def*0.01+q.height-distance(q,p);
    });
    const blocked=!!blocker && this.random()<clamp((this.human(blocker)?.77:c.liveBench?.307:.405)+((blocker.rimDef??blocker.def)-80)*0.007
      +(blocker.height-p.height)*0.68-(dunk?0.27:is3?0.17:0)-Math.max(0,distance(blocker,p)-1)*0.53,0.07,0.94);
    const made=c.challenge?great:!blocked && this.random()<clamp(chance,0.008,1);
    const closeGuard=this.nearest(p,1-p.team);
    const contact=finish?(ai?.313:.296):close?.193:is3?.039:.111;
    const basic=finish?.152:close?.095:is3?.019:.045;
    const foul=!!(this.timed&&c.n===5&&!blocked&&closeGuard&&pressure>.48&&distance(p,closeGuard)<1.49&&
      this.random()<(c.liveBench?contact:basic)*(closeGuard.jump>0?1.62:1)*pressure);
    const kind=blocked?"盖帽":dunk?"扣篮":euro?"欧洲步":soft?"抛投":finish?"上篮":great?"完美出手":timing<0?(missBy<0.072?"稍早":"过早"):(missBy<0.072?"稍晚":"过晚");
    const tryInfo={x:p.x,z:p.z,team:p.team,id:p.id,number:p.number,uid:p.uid,pts:points,made,kind,pressure,period:this.period,clock:this.time};
    if(c.challenge)tryInfo.value=this.shots.length%RACK_SIZE===RACK_SIZE-1?2:1;
    if(!foul||made){
      this.shots.push(tryInfo);
      recordPlay(this,p.team,"shot",p,{points,made,pressure});
      p.stats.fga++;if(is3)p.stats.tpa++;
    }
    // Release at the live wrist even when timing is early. The judging
    // window controls the result, without moving the ball a metre in one tick.
    this.ballPosition();
    const {x,y,z}=this.ball;
    p.raise=finish?1:clamp(p.charge/p.window.optimal);
    p.gather=null;p.charging=false;p.charge=0;p.follow=dunk?0.59:0.49;p.dunk=dunk;p.layup=!!finish&&!dunk;
    p.energy=clamp(p.energy-(dunk?0.11:0.049));p.vx=p.vz=0;
    const hoop=basket(p.team);
    this.owner=null;
    const angle=this.random()*2*Math.PI;
    const duration=dunk?.16:soft?.87+.05*d:clamp(.60+.073*d,.65,1.98);
    this.ball={...ballTemplate(),spin:this.ball.spin,type:"shot",from:p,t:0,x,y,z,source:{x,y,z},
      created:createdShot(this,p,finish),target:{x:hoop.x+Math.sin(angle)*(made?0.033:0.22),z:Math.cos(angle)*(made?0.033:0.22)},
      duration,made,kind,points,blocked,blocker,dunk,great,pressure,attempt:tryInfo};
    this.push("shot",{team:p.team,kind,points,pressure,distance:d,perfect:great,player:p.name,
      error:timing,optimal:p.window?.optimal,finish:!!finish,human:!ai});
    if(foul)this.award(p,closeGuard,made?1:points);
  }

  scoreShot(b){
    const p=b.from,t=p.team;
    const value=b.attempt.value??b.points;
    p.stats.pts+=value;recordPlay(this,t,"score",p,value);
    if(!this.cfg.practice)for(const active of this.all)active.plus+=active.team===t?value:-value;
    if(b.free){p.stats.ftm++;if(this.trip.turn===this.trip.total)this.trip=null}
    else p.stats.fgm++;
    if(b.points===3)p.stats.tpm++;
    if(b.dunk)p.stats.dunk++;
    const assist=b.created&&this.lastPass?.to===p&&!b.free?this.lastPass.from:null;
    if(assist)assist.stats.ast++;
    if(this.lock)creditPick(this,p);
    this.score[t]+=value;this.run[t]+=value;this.run[1-t]=0;
    this.net[t]=0.55;this.led=1;p.celebrate=0.88;
    b.type="net";b.t=0;b.vy=-3.65;b.vx=0.3*ATTACK(t);b.vz=0.32;
    this.lastScore={team:t,player:p.name,number:p.number,uid:p.uid,points:value,kind:b.kind,assist:assist?.name,
      dunk:b.dunk,great:b.great,free:!!b.free,pressure:b.pressure,time:this.time};
    this.history.push({...this.lastScore,score:[...this.score],period:this.period});
    this.push("score",this.lastScore);
    this.phase="scored";this.delay=this.cfg.challenge?.43:(this.cfg.practice||b.free?.68:courtRules(this)&&!this.trip?.74:1.16);
  }
  loose(b,blocker=null){
    b.type="loose";b.t=0;b.rebound=!blocker;
    if(blocker){
      blocker.stats.blk++;this.push("block",{team:blocker.team,player:blocker.name});
      b.vy=1.25;b.vx=-ATTACK(b.from.team)*(2+this.random()*3.6);b.vz=(this.random()-0.5)*5;
    }else{
      b.vy=1.68+this.random()*1.23;
      b.vx=-ATTACK(b.from.team)*(1.3+2.8*this.random());
      b.vz=(this.random()-0.5)*6;
      if(this.cfg.liveBench&&b.source&&!b.free){
        // Let glancing impacts leave the rim sideways. Corner shots can
        // produce weak-side rebounds, long shots can go over the front line.
        const dir=ATTACK(b.from.team),z=b.target.z/.22;
        const long=clamp((distance(b.source,b.target)-2.5)/5);
        b.vx=b.vx*(.61+.48*long)+.94*(b.target.x-dir*RIM)/.22;
        b.vz=b.vz*.72+z*(1.3+long*.93)-b.source.z*.22;
      }
      this.push("rim",{team:b.from.team,kind:b.kind});
    }
    this.lastPass=null;
  }
  physics(b){
    b.vy-=9.81*dt;b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt;
    if(b.y<0.12){
      b.y=0.12;b.vy*=-0.63;b.vx*=0.82;b.vz*=0.82;
      if(b.vy>1.1)this.push("bounce",{force:b.vy/6});
    }
    if(b.lostBy)return;
    for(const [key,bound] of [["x",LENGTH-0.4],["z",WIDTH-0.4]]){
      if(Math.abs(b[key])>bound){b[key]=clamp(b[key],-bound,bound);b["v"+key]*=-0.55}
    }
  }
  ballPosition(){
    const p=this.owner;
    if(!p)return;
    carryBall(p,this.ball,this.phase==="free");
  }
  stepBall(){
    const b=this.ball;
    b.t+=dt;b.spin+=dt*(b.type==="shot"?-12:8);
    if(b.type==="held"){this.ballPosition();return}
    if(b.type==="pass"){
      const a=advancePass(b);
      if(a>0.17 && a<0.86 && b.y<2.05){
        for(const d of this.other(b.from)){
          if(distance(d,b)<(d.steal>0?0.94:0.4) && d.stun<=0 && (d.steal>0 || this.random()<((courtRules(this)?.018:this.cfg.liveBench?.032:.05)+this.level*(courtRules(this)?.007:this.cfg.liveBench?.012:.025))*clamp(1+((d.swipe??76)-(b.from.creation??76))*.019,.42,1.67))){
            this.stolen(d,b.from);return;
          }
        }
      }
      if(a>=1){
        if(b.rushed){bobble(this,b);return}
        this.lastPass={from:b.from,to:b.to,when:this.elapsed,carried:0};
        this.control(b.to);
        this.push("catch",{team:b.to.team,player:b.to.name});
      }
    }else if(b.type==="shot"){
      const a=clamp(b.t/b.duration);
      b.x=mix(b.source.x,b.target.x,a);b.z=mix(b.source.z,b.target.z,a);
      b.y=mix(b.source.y,HEIGHT,a)+4.905*b.duration*b.duration*a*(1-a);
      if(b.blocked && b.t>=Math.min(0.13,b.duration*0.45)){
        this.loose(b,b.blocker);
        if(this.timed&&this.time<=0)this.endPeriod();
      }else if(a>=1){
        if(b.made)this.scoreShot(b);
        else {
          this.loose(b);
          if(this.trip){
            if(b.free&&this.trip.turn===this.trip.total){
              this.trip=null;this.phase="live";this.clock=14;this.posTime=0;
              if(this.time<=0)this.endPeriod();
            }else{this.phase="dead";this.delay=.74}
          }else if(this.timed&&this.time<=0)this.endPeriod();
        }
      }
    }else if(b.type==="loose"){
      this.physics(b);
      if(outOfPlay(this,b))return;
      if(this.cfg.practice && b.t>(this.cfg.challenge?.43:.62)){this.reset(0,true);return}
      if(this.cfg.challenge)return;
      if(b.y<2.8 && b.t>0.17){
        const q=first(this.all,p=>reboundValue(this,p,b));
        if(q){
          if(b.lostBy){
            if(q.team!==this.poss){b.from.stats.tov++;recordPlay(this,b.from.team,"lost")}
            else this.route=null;
            b.lostBy=null;b.rushed=false;b.assignments=null;
          }
          if(b.rebound){
            q.stats.reb++;
            if(q.team===this.poss){
              this.clock=14;
              if(this.cfg.liveBench){this.posTime=0;this.route=null;this.pickPlay=null}
            }
            this.push("rebound",{team:q.team,player:q.name,offensive:q.team===this.poss,
              timed:this.human(q)&&elevation(q)>.78});
          }
          this.control(q);
        }
      }
    }else if(b.type==="net")this.physics(b);
  }
  turnOver(reason){
    const p=this.owner||this.ball.from;
    if(p)p.stats.tov++;
    recordPlay(this,this.poss,"lost");
    this.push("turnover",{team:this.poss,reason});
    this.phase="dead";this.delay=1.05;
  }
  endPeriod(){
    if(this.phase==="period"||this.phase==="final")return;
    const prev=this.splits.at(-1)?.cumulative || [0,0];
    this.splits.push({label:this.label,pts:this.score.map((v,i)=>v-prev[i]),cumulative:[...this.score]});
    this.time=0;
    if(this.period>=this.cfg.periods&&this.score[0]!==this.score[1]){this.end();return}
    this.phase="period";this.delay=2.65;
    this.push("period",{label:this.label,tied:this.period>=this.cfg.periods});
  }
  nextPeriod(){
    if(this.phase!=="period")return;
    this.period++;this.fouls=[0,0];this.lateFouls=[0,0];
    this.time=this.period<=this.cfg.periods?this.cfg.period:extraTime(this);
    if(this.period>this.cfg.periods&&this.rotations)this.timeouts=[2,2];
    restTeam(this,this.period===3?.23:.105,.45);
    if(tipEnabled(this)){
      const first=this.firstPossession??0;
      if(this.period>this.cfg.periods){this.reset(0,true);jumpSetup(this)}
      else{
         const team=this.period===4?first:1-first;
         this.reset(team);periodThrow(this,team);
      }
    }else this.reset([0,1,1,0][this.period-1]??((this.period-1)%2),true);
    this.push("start",{period:this.period});
  }
  end(){
    this.pending=[[],[]];this.phase="final";this.push("final",{winner:this.outcome});
  }

  humanAction(p,input,prev){
    const x=input.x||0,z=input.z||0;
    const moving=Math.hypot(x,z)>0.08;
    p.defending=this.poss!==p.team;
    if((input.direct||0)>0 && input.direct!==prev.direct){
      const q=this.teams[p.team][input.direct-1];
      if(q && this.owner===p && q!==p)this.passTo(p,q);
      else if(q && p.defending)this.units[p.team]=q;
    }
    if(p===this.owner && !p.gather && p.fumble<=0){
      if(pressed(input,prev,"pass")){
        this.passTo(p,this.passTarget(p,x,z));
      }else if(pressed(input,prev,"move"))this.crossover(p,x,z,input.sprint);
      else if(pressed(input,prev,"screen"))this.screen(p,Math.abs(z)>.39?Math.sign(z):this.plans[p.team].side);
      if(p===this.owner){
        if(pressed(input,prev,"shoot"))this.beginShot(p,input.sprint || range(p)<1.4,input.sprint&&Math.abs(z)>.44?Math.sign(z):0);
        if(p.charging&&!input.shoot)this.release(p);
      }
    }else if(p.defending){
      if(pressed(input,prev,"pass"))this.switchDefender(p.team);
      if(pressed(input,prev,"move"))this.steal(p);
      if(pressed(input,prev,"shoot"))this.block(p);
    }else if(this.ball.type==="loose" && pressed(input,prev,"shoot")){
      this.block(p);
    }
    if(p.gather)return;
    if(this.ball.type==="loose"&&!moving){
      if(!this.cfg.challenge)this.to(p,this.ball,0.95,false);return;
    }
    if(p.defending && this.owner && (input.screen || (!moving && this.cfg.assist!==false)) && p.jump<=0){
      const o=this.owner,side=ATTACK(o.team);
      const goal={x:o.x+side*clamp(range(o)*0.31,0.26,1.4),z:o.z*0.9};
      if(moving){goal.x+=x*1.32;goal.z+=z*1.32}
      this.to(p,goal,input.screen?0.99:0.65,true);
    }else{
      this.move(p,x,z,input.sprint,1,p.defending||p.charging);
    }
  }
  to(p,target,strength=1,faceBall=false){
    const d=distance(p,target),v=normalized(target.x-p.x,target.z-p.z);
    const magnitude=clamp((d-0.055)*1.36)*strength;
    this.move(p,v.x*magnitude,v.z*magnitude,d>4.2 && strength>0.85,1,faceBall);
  }
  move(p,x,z,sprint,strength,faceBall) {
    const speed= Math.hypot(x,z);
    if(speed>1){x/=speed;z/=speed}
    p.run=sprint&&p.energy>0.06&&speed>0.4&&!p.charging;
    let maxSpeed=(4.85+(p.speed-78)*0.043)*(p.run?1.48:1)*(0.82+0.18*p.energy)*strength;
    if(p===this.owner)maxSpeed*=0.955;
    const charging=p.charging||p.gather;
    if(charging)maxSpeed*=0.09;
    if(p.stun>0||p.follow>0.23||p.fumble>0||p.pick>0)maxSpeed=0;
    if(p.steal>0)maxSpeed*=0.48;
    let response=p.jump>0?0.033:p.skill>0.13?0.025:p.stun>0?0.075:speed<0.2?0.27:0.16;
    if(charging||p.follow>0.29)response=0.36;
    const vx=mix(p.vx,x*maxSpeed,response),vz=mix(p.vz,z*maxSpeed,response);
    const cut=p===this.owner&&p.cutDrive&&cutVelocity(p,vx,vz,dt);
    // Bound abrupt reversals while preserving small joystick corrections.
    const ax=(cut?cut.x:vx)-p.vx,az=(cut?cut.z:vz)-p.vz;
    const cap=dt*(cut?53:charging?49:p.jump>0?14:p.run?36:30);
    const gain=Math.min(1,cap/(Math.hypot(ax,az)||1e-6));
    p.vx+=ax*gain;p.vz+=az*gain;
    if(p.fumble<=0 && p.pass<=0){
      if(p===this.owner && (charging||p.skill>0&&p.dribbleMove==="retreat"||speed<0.15||range(p)<3 || (x*ATTACK(p.team)>0 && Math.abs(z)<0.52))){
        p.facing=Math.atan2(RIM*ATTACK(p.team)-p.x,-p.z);
      }else if((faceBall||speed<0.2) && this.owner!==p && p.follow<=0.1){
        const target=this.owner||this.ball;
        p.facing=travelFacing(p,Math.atan2(target.x-p.x,target.z-p.z));
      }else if(speed>0.2&&p.follow<0.3)p.facing=travelFacing(p,Math.atan2(x,z));
    }
  }

  // Teammates fan out, cut on passes, and roll after a user-called screen.
  teammate(p){
    const o=this.owner||this.ball;
    if(this.ball.type==="pass" && this.ball.to===p){this.move(p,0,0,false,1,true);return}
    const dir=ATTACK(p.team), advancing=o.x*dir, t=this.posTime;
    const pick=this.pickPlay;
    if(pick && pick.player===p && this.elapsed<pick.end){
      if(distance(p,pick)<0.46){
        p.pick=0.12;
        if(!pick.set){pick.set=true;pick.end=Math.min(pick.end,this.elapsed+1.03)}
      }
      this.to(p,pick,1,true);return;
    }
    if(this.cfg.liveBench&&offBall(this,p))return;
    const index=p.index;
    const corners=[[4.55,0],[9.45,-6.5],[9.95,6.55],[11.6,-2.6],[10.9,2.15]];
    const target=corners[index];
    let x=target[0],z=target[1];
    if(this.cfg.n===3 && index===2){x=9.8;z=3.85}
    if(p.roll>0 || p.cut>0){
      x=11.9;z=Math.sign(p.z||1)*1.1;
    }else{
      x+=0.64*Math.sin(t*0.9+2*index);z+=0.6*Math.cos(t+index*2);
      if(advancing>4.2&&Math.abs(o.z-z)<2 && Math.abs(x-advancing)<3.6){
        x-=2;z+=z<0?2.6:-2.6;
      }
      if(index===3||index===4){
        z+=Math.sin(t*1.3+index)*1.1;
        if(range(o.team!=null?o:p)<3)x-=3;
      }
    }
    x=Math.min(x,advancing+5.6+index*1.43);
    this.to(p,{x:x*dir,z:clamp(z,-7.02,7.02)},advancing<0?0.97:0.78,true);
  }
  onDefense(p){
    const o=this.owner||(this.ball.type==="pass"?this.ball.to:this.ball);
    const q=p.mark || this.teams[1-p.team][p.index];
    const dir=ATTACK(1-p.team), hoop=basket(1-p.team);
    const isOn=q===o;
    let target,strength;
    if(isOn){
      const closeout=this.human(q)&&q.charging&&q.charge>.24;
      const space=clamp(range(q)*.29,.78,1.48)-this.level*.095+(q.skill>0?.25:0)
        -(closeout?.06+.099*this.level:0);
      const toward=normalized(hoop.x-q.x,-q.z);
      target={x:q.x+toward.x*space+q.vx*0.118,z:q.z+toward.z*space+q.vz*0.118};
      if(q.x*dir< -2)target.x=dir*Math.max(-0.35,q.x*dir+2);
      strength=closeout?1:0.86+this.level*0.06;
      const d=distance(p,q);
      if(q===this.owner && d<2 && p.stun<=0 && p.cool<=0){
        if((q.charging&&q.charge>q.window.optimal*(0.68+0.06*(2-this.level)))||
          (q.gather&&q.gather.timer>0.24)||q.fake>0){
          if(this.random() < (q.fake>0?0.038:0.032)*(0.4+0.62*this.level))this.block(p);
        }else if(d<1.37 && q.skill<=0 && q.protect<=0 && this.random()<(0.00095+0.0013*this.level)*(this.cfg.liveBench?.414:1))
          this.steal(p);
      }
    }else{
      const sag=clamp(0.21+Math.max(0,4-distance(o,hoop))*0.088,0.19,0.51);
      target={x:mix(q.x,hoop.x,sag),z:q.z*(1-sag)+o.z*0.088};
      strength=0.83+this.level*0.046;
      if(o.x*dir<0)target.x=dir*Math.max(0.35,dir*target.x);
    }
    if(this.cfg.liveBench&&this.cfg.n>1){
      target=guardTarget(this,p,q,isOn,target);
      if(this.plans[p.team].defense==="press"||this.route?.help===p.uid)strength=1;
    }
    this.to(p,target,strength,true);
  }
  assignDefense(){
    if(this.cfg.liveBench&&this.cfg.n===5&&!this.cfg.practice)return matchUp(this);
    const offense=this.teams[this.poss].slice(), defenders=this.teams[1-this.poss].slice();
    if(!defenders.length)return;
    const ball=this.owner||this.ball.to;
    if(ball && offense.includes(ball)){
      offense.splice(offense.indexOf(ball),1);offense.unshift(ball);
    }
    for(const q of offense){
      const d=first(defenders,p=>-distance(p,q)+(p.mark===q?1.18:0)+(p.index===q.index?0.41:0));
      d.mark=q;defenders.splice(defenders.indexOf(d),1);
    }
  }
  pointGuard(p){
    const d=range(p);
    if(p.charging){
      if(p.charge>=p.window.optimal)this.release(p,true);
      this.move(p,0,0,false,1,false);return;
    }
    if(p.gather)return;
    if(this.cfg.liveBench&&runSet(this,p))return;
    const urgency=Math.min(this.clock,this.timed?this.time:99);
    const dir=ATTACK(p.team);
    const guard=this.nearest(p,1-p.team);
    const pressure=this.coverage(p);
    const perimeter = deep(p) && d<8.26 && (p.shoot>79 || pressure<0.36) && this.aiBias<0.49;
    if(this.aiDelay<=0||urgency<1.1||perimeter){
      const target=this.passTarget(p);
      const better=target && (this.coverage(target)<pressure-0.16 || range(target)<d-2);
      const fast=d<2.32;
      const pullUp=d<8.22 && (pressure<0.36 || this.aiBias<0.47 || this.posTime>5.4);
      if(urgency<1.15 || fast || perimeter || (pullUp && this.posTime>1.5 && this.random()<0.6)){
        this.beginShot(p,fast && d<2.24);
      }else if(target && urgency>2.5 && this.posTime>0.95 && (better||this.random()<0.26) && this.posTime<10){
        this.passTo(p,target);return;
      }else if(guard&&distance(p,guard)<1.94 && p.cool<=0)this.crossover(p,dir,p.z>0?-1:1);
      this.aiDelay=0.36+this.random()*0.53;
      this.aiBias=this.random();
    }
    let target={x:dir*12.42,z:0.35*Math.sin(this.posTime*3)};
    if(guard && distance(p,guard)<2.55 && d>2.65){
      const side=p.z-guard.z>0?1:-1;
      target.z=clamp(p.z+side*2.4,-4,4);target.x=p.x+dir*2.34;
    }else if(d>8.6)target={x:dir*7.6,z:Math.sin(this.aiBias*7)*2.15};
    this.to(p,target,0.87+this.level*0.038,false);
  }
  bot(p){
    p.defending=p.team!==this.poss;
    if(this.ball.type==="loose"||this.ball.type==="shot"){
      if(this.cfg.liveBench&&this.cfg.n>=3){pursueBoard(this,p);return}
      const b=this.ball;
      const target=b.type==="loose"?b:b.target;
      const near=this.nearest(target,p.team);
      if(p===near || distance(p,target)<4.8){
        this.to(p,target,0.93,true);
        if(b.type==="loose"&&b.y<2.85&&b.vy<0&&distance(p,b)<1.35&&p.jump<=0)this.block(p);
      }else this.to(p,{x:mix(p.x,target.x,0.22),z:mix(p.z,target.z,0.22)},0.57,true);
    }else if(p===this.owner)this.pointGuard(p);
    else if(p.team===this.poss)this.teammate(p);
    else this.onDefense(p);
  }

  integrate(p){
    for(const key of timerKeys)if(p[key]>0)p[key]=Math.max(0,p[key]-dt);
    p.impactX=(p.impactX||0)*.829;p.impactZ=(p.impactZ||0)*.829;
    p.seal=Math.max(0,(p.seal||0)-dt);
    steer(p,dt);
    const v=Math.hypot(p.vx,p.vz);
    p.energy=clamp(p.energy+dt*(p.run&&v>2.9?-0.126:v<2?0.093:0.026),0,remaining(p));
    p.stride+=dt*v*3.3;
    if(p===this.owner&&this.lastPass?.to===p&&!p.gather&&!p.charging)
      this.lastPass.carried=(this.lastPass.carried||0)+v*dt;
    const oldBounce=p.bounce;
    if(p.pickup&&this.owner===p){
      if(this.ball.t+dt>=p.pickup.duration)p.pickup=null;
      p.bounce=Math.PI;
    }else if(p.skill>0)p.bounce=Math.PI*(1-p.skill/.43);
    else if(p.transfer){p.bounce=Math.PI;p.transfer=null;p.cutDrive=null;p.dribbleMove=null}
    else p.bounce+=dt*(6.15+v*.62);
    if(!this.inbound&&this.owner===p&&!p.charging&&!p.gather&&!p.fake&&!p.pickup&&
       (p.skill>0?p.skill<=.215&&p.skill+dt>.215:Math.cos(oldBounce)*Math.cos(p.bounce)<0))
      this.push("bounce",{force:.85+.02*v});
    if(p.charging){
      p.charge+=dt;
      if(p.charge>=p.window.optimal*1.54)this.release(p,true);
    }
    if(p.gather){
      if(gatherStep(p,dt))this.release(p,true,p.gather);
    }else{
      p.x+=p.vx*dt;p.z+=p.vz*dt;
    }
  }
  separate(){
    for(let i=0;i<this.all.length;i++){
      const p=this.all[i];
      for(let j=i+1;j<this.all.length;j++){
        const q=this.all[j];
        const min=p.gather||q.gather?0.59:p.pick>0||q.pick>0?0.98:0.81;
        let dx=q.x-p.x,dz=q.z-p.z;
        const sq=dx*dx+dz*dz;
        if(sq>=min*min)continue;
        const d=Math.sqrt(sq)||0.001, overlap=min-d;
        dx/=d;dz/=d;
        if((p.pick>0||q.pick>0) && p.team!==q.team){
          const def=p.pick>0?q:p;
          def.stun=Math.max(def.stun,0.17);
          if(this.lock)setPick(this,p.pick>0?p:q);
        }
        const speedIn=(p.vx-q.vx)*dx+(p.vz-q.vz)*dz;
        if(speedIn>.55&&p.team!==q.team){
          illegalContact(this,p,q,speedIn);
          const brace=clamp(speedIn*.18,0,1);
          const l=p.pick>0?.19:p.seal>0?.31:1;
          const r=q.pick>0?.19:q.seal>0?.31:1;
          p.impactX=-l*brace*dx;p.impactZ=-l*brace*dz;
          q.impactX=r*brace*dx;q.impactZ=r*brace*dz;
        }
        const ratio=(p.charging||p.gather||p.pick>0||p.follow>0.2)?0.04:
          (q.charging||q.gather||q.pick>0||q.follow>0.2)?0.96:p.seal>0&&q.seal<=0?.22:q.seal>0&&p.seal<=0?.78:0.5;
        p.x-=dx*overlap*ratio;p.z-=dz*overlap*ratio;
        q.x+=dx*overlap*(1-ratio);q.z+=dz*overlap*(1-ratio);
      }
    }
    for(const p of this.all){
      if(this.inbound?.from===p.id)continue;
      p.x=clamp(p.x,-LENGTH+0.29,LENGTH-0.29);
      p.z=clamp(p.z,-WIDTH+0.28,WIDTH-0.28);
    }
  }

  step(inputs=[{},{}]){
    if(this.phase==="final")return;
    this.advance(inputs);
    if(this.lock)syncLock(this);
    for(const p of this.all)locomotion(p,this.owner,this.ball,dt);
  }
  advance(inputs){
    if(this.cfg.challenge){
      this.time=Math.max(0,CONTEST_TIME-(this.elapsed+dt));
      if(this.time<1e-8){
        this.time=0;
        if(this.ball.type==="held"){this.owner.charging=false;this.end();return}
      }
      inputs=[{shoot:!!inputs[0]?.shoot},{}];
    }
    const running=runningClock(this);
    courtTime(this,dt,running);
    if(running)this.time=Math.max(0,this.time-dt);
    this.elapsed+=dt;this.led=Math.max(0,this.led-dt);
    for(let t=0;t<2;t++)this.net[t]=Math.max(0,this.net[t]-dt);
    if(this.phase==="jump"){
      jumpTick(this,inputs,dt);
      this.lastInput=inputs.map(i=>({...i}));return;
    }
    if(this.phase==="inbound"){
      if(this.time<=0){this.inbound=null;this.endPeriod();return}
      inboundTick(this,inputs[this.poss],dt);
      this.lastInput=inputs.map(i=>({...i}));return;
    }
    if(this.phase==="free"){
      this.freeTick(inputs);this.lastInput=inputs.map(i=>({...i}));return;
    }
    if(this.phase!=="live"){
      this.delay-=dt;
      if(this.phase==="scored"||this.phase==="dead"){
        if(this.ball.type==="net")this.stepBall();
        if(this.ball.type==="loose")this.physics(this.ball);
        if(courtRules(this)&&this.phase==="scored"&&!this.trip&&this.time>0)runBack(this,dt);
        else for(const p of this.all){
          p.vx*=0.82;p.vz*=0.82;
          for(const k of timerKeys)p[k]=Math.max(0,p[k]-dt);
        }
      }
      if(this.delay<=0){
        if(this.trip)this.atLine();
        else if(this.phase==="period")this.nextPeriod();
        else if(this.cfg.to&&Math.max(...this.score)>=this.cfg.to)this.end();
        else if(this.timed&&this.time<=0)this.endPeriod();
        else if(courtRules(this)&&(this.phase==="scored"||this.sideOut))startInbound(this);
        else this.reset(1-this.poss);
      }
      this.lastInput=inputs.map(i=>({...i}));
      return;
    }
    this.posTime+=dt;this.aiDelay-=dt;
    if(this.pickPlay && this.pickPlay.end<=this.elapsed){
      this.pickPlay.player.roll=1.8;this.pickPlay=null;
    }
    if(this.timed&&(!this.trip||this.ball.type!=="shot"))this.time=Math.max(0,this.time-dt);
    if(!this.cfg.practice){
      if(this.ball.type!=="shot"&&!(this.ball.type==="loose"&&this.ball.rebound)){
        this.clock=Math.max(0,this.clock-dt);
        if(this.time<=0&&this.timed){this.endPeriod();return}
        if(this.clock<=0){this.turnOver("进攻超时");return}
      }
      if(this.timed && this.time<=0 && this.ball.type!=="shot"){this.endPeriod();return}
      if(this.owner&&this.cfg.n>1){
        const tx=this.owner.x*ATTACK(this.owner.team);
        if(tx>0.42)this.crossed=true;
        if(!this.crossed){
          this.backcourt-=dt;
          if(this.backcourt<=0){this.turnOver("8 秒未过半场");return}
        }else if(tx< -0.65 && !this.owner.gather){this.turnOver("回场违例");return}
      }
    }
    if(!this.cfg.practice)this.assignDefense();
    if(this.cfg.liveBench&&this.cfg.n>=3)readPlay(this);
    if(this.lock)beforeLock(this,inputs[0]||{});
    const active=this.units.slice();
    for(const p of this.all){
      if(this.lock&&p.uid===this.lock.uid&&this.owner!==p)userOffBall(this,p,inputs[0]||{},this.lastInput[0]||{});
      else if(this.lock?p.uid===this.lock.uid:p.team<this.cfg.players&&p===active[p.team])this.humanAction(p,inputs[p.team]||{},this.lastInput[p.team]||{});
      else this.bot(p);
    }
    for(const p of this.all)this.integrate(p);
    this.separate();this.stepBall();
    if(this.whistle)whistle(this);
    this.lastInput=inputs.map(i=>({...i}));
  }
}
