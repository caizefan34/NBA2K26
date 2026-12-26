import {LENGTH,WIDTH,FOUL} from "./court.js";
import {clamp,mix} from "./clubs.js";
import {stoppage} from "./rotation.js";
import {courtRules} from "./whistle.js";
import {advancePass,ease} from "./handling.js";

const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const dirOf=t=>t?-1:1;
const best=(list,score)=>list.reduce((a,p)=>!a||score(p)>score(a)?p:a,null);
export function runningClock(m){
  if(m.phase==="jump")return m.time>0&&m.tip.winner>=0;
  if(!courtRules(m)||m.time<=0||m.trip)return false;
  if(m.phase==="inbound")return !!m.inbound.run;
  return m.phase==="scored"&&!m.ball.free&&m.time>(m.period>=m.cfg.periods?120:60);
}

// Keep the two lineups on the floor. A big recovers the make under the net
// while the guard shows for the ball and both wings start up the sidelines.
function restartRoles(m,side){
  const team=side?.team??(side?m.poss:1-m.poss),dir=dirOf(team);
  const offense=m.teams[team],ball=m.ball;
  const x=side?clamp(ball.x,-FOUL,FOUL):-dir*(LENGTH+.38);
  const spot=side?.spot||{x,z:(ball.z<0?-1:1)*(side?WIDTH+.34:2.37)};
  const from=best(offense,p=>p.uid===m.lock?.uid?-100:side?-dist(p,spot)-(p.id===side.id?9:0):
        -dist(p,ball)+p.height*2.5+(p.index===0?-1.7:0));
  if(!side)spot.z=from.z<0?-2.37:2.37;
  const to=best(offense.filter(p=>p!==from),p=>
    (p.id===side?.id?8:0)+(p.index===0?2.5:p.index===1?1:0)-dist(p,spot)*.16);
  return {spot,team,from:from.id,to:to.id,dir};
}

export function runBack(m,dt){
  const n=m.recovery??=restartRoles(m,null);
  const out=m.all[n.to],ball=m.ball;
  for(const p of m.all){
    p.defending=p.team!==n.team;
    const take=p.id===n.from;
    const point=take?{x:ball.x+n.dir*.16,z:Math.sign(n.spot.z)*.61}:transition(m,n,p,out);
    // Let the shooter land and recover before turning to sprint back.
    const rate=take?.82:p.follow>.18||p.celebrate>.65?.14:p===out?.91:.79;
    m.to(p,point,rate,take||p===out);
    m.integrate(p);
  }
  m.separate();
}
export function startInbound(m){
  const side=m.sideOut,run=runningClock(m);
  m.sideOut=null;
  stoppage(m);
  const {team,spot,dir,from:sender,to:target}=m.recovery||restartRoles(m,side);
  m.recovery=null;
  const ball=m.ball,from=m.all[sender],to=m.all[target];
  m.phase="inbound";m.poss=team;m.posTime=0;m.owner=null;m.delay=0;
  m.route=null;m.lastPass=null;m.pickPlay=null;m.whistle=null;
  m.clock=side?.clock??24;m.backcourt=8;m.crossed=!!side?.front;
  m.inbound={team,side:!!side,end:!!side?.end,run,spot,from:from.id,to:to.id,dir,t:0,hold:0,origin:null,ready:0};
  m.units[team]=to;m.units[1-team]=m.teams[1-team][0];
  for(const p of m.all){
    p.charging=false;p.charge=0;p.gather=null;p.pick=0;p.roll=0;p.fumble=0;
    p.steal=0;p.cutDrive=null;p.pickup=null;p.mark=null;p.defending=p.team!==team;
  }
  if(side)ball.type="dead";
  m.push("inbound",{team,side:!!side,player:from.name,receiver:to.name});
}

function outlet(n){
  const {side,spot,dir}=n;
  if(n.end)return {x:spot.x*.72,z:spot.z*.68};
  if(side)return {x:clamp(spot.x-dir*(n.dir*spot.x<1.97?-1.51:1.67),-11,11),z:Math.sign(spot.z)*3.67};
  return {x:-dir*9.12,z:Math.sign(spot.z)*3.15};
}
function transition(m,n,p,to){
  const dir=n.dir,off=p.team===n.team;
  if(p===to)return outlet(n);
  if(n.side){
    if(!off&&p.index===to.index){
      const spot=outlet(n);return {x:spot.x+dir*1.71,z:spot.z*.83};
    }
    return {x:clamp(p.x+dir*.32,-12,12),z:clamp(p.z,-6,6)};
  }
  if(!off&&p.index===to.index)return {x:dir*(m.plans[p.team].defense==="press"?-6.92:-2.86),z:to.z*.76};
  const spread=[-1.4,-5.8,5.8,-3.25,3.21][p.index];
  return {x:dir*(off?1.79+p.index:5+p.index*1.32),z:spread*(off?1:.69)};
}

export function inboundTick(m,input,dt){
  const n=m.inbound,from=m.all[n.from];
  n.t+=dt;
  const side=n.side;
  const ball=m.ball,flight=ball.type==="pass";
  const user=m.poss<m.cfg.players&&!m.lock?.sidelined;
  if(!flight&&user&&(m.lock?input?.pass:input?.direct)){
    const target=m.lock?m.teams[0][m.lock.slot]:m.teams[m.poss][input.direct-1];
    if(target&&target!==from){n.to=target.id;m.units[m.poss]=target}
  }
  const to=m.all[n.to];
  if(!flight&&!n.origin){
    if(!side){
      ball.t+=dt;ball.spin+=dt*5;
      m.physics(ball);
    }
    if((side||dist(from,ball)<1.02&&ball.y<1.76)||n.t>1.79){
      n.origin={x:ball.x,y:ball.y,z:ball.z};
      ball.from=ball.to=null;ball.type="held";ball.t=0;
      m.owner=from;
    }
  }
  if(n.origin)n.hold+=dt;
  for(const p of m.all){
    if(p===from){
      const avoid=!side&&n.origin&&Math.abs(p.z)<1.45;
      const lane=avoid?{x:-n.dir*(LENGTH-.77),z:n.spot.z}:n.spot;
      const point=flight?{x:n.spot.x*(side&&!n.end?1:.86),z:n.spot.z*(side&&!n.end?.73:1)}:n.origin?lane:ball;
      m.to(p,point,flight?.67:.96,true);
      p.facing=Math.atan2(to.x-p.x,to.z-p.z);
    }else{
      m.to(p,transition(m,n,p,to),p===to?.92:side?.51:.82,true);
    }
    m.integrate(p);
  }
  m.separate();
  if(flight){
    ball.t+=dt;ball.spin+=dt*8;
    if(advancePass(ball)>=1){
      m.phase="live";m.inbound=null;
      m.control(to);
      m.lastPass=null;
      m.crossed=m.crossed||to.x*n.dir>.39;
      m.push("catch",{team:m.poss,player:to.name});
    }
    return;
  }
  if(!n.origin)return;
  // The passer gathers the bounce without dribbling out of bounds.
  const u=ease(n.hold/(side?.54:.207)),a=from.angle;
  ball.t+=dt;
  ball.x=mix(n.origin.x,from.x+.39*Math.sin(a),u);
  ball.y=mix(n.origin.y,from.height*.66,u);
  ball.z=mix(n.origin.z,from.z+.39*Math.cos(a),u);
  if(dist(n.spot,from)<.19&&u>=1)n.ready+=dt;
  const wait=user&&input?.pass ? .035 : .175;
  if(n.ready>=wait||n.t>3.57){
    m.passTo(from,to);
    m.ball.inbound=true;
  }
}
