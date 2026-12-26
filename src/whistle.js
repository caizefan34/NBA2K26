import {RIM,RESTRICTED} from "./court.js";
import {clamp} from "./clubs.js";

// Real-length periods use the 2-minute exception and the separate OT quota.
// Scale the closing window on the 1, 2 and 5 minute exhibition clocks.
export const overtime=m=>m.period>m.cfg.periods;
export const extraTime=m=>m.cfg.period===720?300:clamp(m.cfg.period*.5,20,120);
const closing=m=>m.time<=(overtime(m)?extraTime(m)*.4:m.cfg.period/6)+1e-7;
export const penalty=(m,t)=>m.fouls[t]>=(overtime(m)?3:4)||closing(m)&&m.lateFouls[t]>=1;
export const courtRules=m=>!!(m.cfg.liveBench&&m.timed&&m.cfg.n===5);

export function recordFoul(m,p,d,shots,reason="投篮犯规"){
  const attempts=shots??(penalty(m,d.team)?2:0);
  d.stats.pf++;m.fouls[d.team]++;
  if(closing(m))m.lateFouls[d.team]++;
  if(attempts)m.trip={who:p.id,total:attempts,turn:0,wait:0};
  m.push("foul",{team:d.team,player:d.name,fouled:p.name,attempts,reason,
      count:d.stats.pf,bonus:!shots&&attempts>0,teamFouls:m.fouls[d.team]});
  return attempts;
}

// Resolve at the end of the step, after every player has had a chance to
// act. A shot or pass already in flight is adjudicated by its own rules.
export function illegalContact(m,p,q,speed){
  if(!courtRules(m)||m.phase!=="live"||m.whistle||!m.owner||m.elapsed<(m.contactAt||0))return;
  const attacker=p===m.owner?p:q===m.owner?q:null;
  if(!attacker||attacker.gather||attacker.charging||attacker.pickup||attacker.protect>0)return;
  const defender=p===attacker?q:p;
  if(defender.team===attacker.team||defender.jump>0||speed<1.66)return;
  m.contactAt=m.elapsed+.73;
  const dir=attacker.team?-1:1;
  const planted=Math.hypot(defender.vx,defender.vz)<1.18;
  const outside=Math.hypot(defender.x-dir*RIM,defender.z)>RESTRICTED;
  const square=(defender.x-attacker.x)*dir>.48;
  const drive=speed>3.17&&attacker.vx*dir>2.2;
  const odds=(drive?.068:.025)+(defender.steal>0?.105:0);
  if(m.random()>=odds)return;
  m.whistle={attacker,defender,charge:drive&&planted&&outside&&square,reason:"阻挡犯规"};
}

export function whistle(m){
  const call=m.whistle;m.whistle=null;
  if(!call||m.phase!=="live"||m.owner!==call.attacker||m.owner.gather||m.owner.charging)return;
  const {attacker:p,defender:d,charge,reason}=call;
  if(charge){
    // A player-control foul counts against the player but not the team quota.
    p.stats.pf++;
    m.turnOver("带球撞人");
    return;
  }
  const shots=recordFoul(m,p,d,null,reason);
  if(!shots){
    const front=p.x*(p.team?-1:1)>=0;
    m.sideOut={id:p.id,clock:front?Math.max(m.clock,14):24,front};
  }
  m.phase="dead";m.delay=1.02;
}
