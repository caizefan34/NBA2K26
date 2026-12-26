import {test} from "node:test";
import assert from "node:assert/strict";
import {Match,RIM,DT,LENGTH,WIDTH} from "../src/simulation.js";
import {penalty,whistle,recordFoul,extraTime} from "../src/whistle.js";
import {exchange,stoppage,onBench} from "../src/rotation.js";
import {MatchTape} from "../src/tape.js";
import {snap} from "../src/replay.js";
import {instruct} from "../src/strategy.js";

const play=(opts={})=>new Match({players:0,n:5,period:720,liveBench:true,seed:93,...opts});
const until=(m,condition,limit=500)=>{
  for(let i=0;i<limit&&!condition();i++)m.step();
  assert.ok(condition(),"did not reach expected state from "+m.phase);
};
const contact=(m,charge=false)=>{
  m.whistle={attacker:m.owner,defender:m.teams[1-m.poss][1],reason:"阻挡犯规",charge};
  whistle(m);
};
test("Team fouls use four in regulation, three in OT and one to give late in either period",()=>{
 for(const overtime of [false,true])for(const late of [false,true]){
   const m=play(),quota=late?1:overtime?3:4;
   m.period=overtime?5:1;
   m.time=late?119.72:overtime?240:680;
   const d=m.teams[1][2];
   for(let i=0;i<quota;i++){
     assert.ok(!penalty(m,1));assert.equal(recordFoul(m,m.owner,d,null),0);
   }
   assert.equal(penalty(m,1),true);assert.equal(penalty(m,0),false);
   assert.equal(recordFoul(m,m.owner,d,null),2);
   assert.equal(m.trip.total,2);assert.equal(m.fouls[1],quota+1);
 }
 const m=play();assert.equal(extraTime(m),300);
 m.fouls=[5,4];m.lateFouls=[1,2];m.phase="period";m.period=4;
 m.nextPeriod();assert.equal(m.time,300);assert.deepEqual(m.fouls,[0,0]);
 assert.deepEqual(m.lateFouls,[0,0]);assert.deepEqual(m.timeouts,[2,2]);
});
test("A player-control foul costs a possession and a personal foul without a team penalty",()=>{
 const m=play(),p=m.owner;contact(m,true);
 assert.equal(p.stats.pf,1);assert.equal(p.stats.tov,1);assert.equal(m.fouls[0],0);
 until(m,()=>m.phase==="live");assert.equal(m.poss,1);
});
test("Sideline throw-ins preserve possession, stop the clock and restore the right shot clock",()=>{
 for(const [x,clock,expected] of [[4,3,14],[8,18,18],[-2,11,24]]){
   const m=play();m.clock=clock;m.owner.x=x;m.ballPosition();const before=m.time;
   contact(m);assert.equal(m.phase,"dead");assert.equal(m.fouls[1],1);
   until(m,()=>m.phase==="inbound");assert.ok(m.inbound.side);
   until(m,()=>m.ball.type==="pass");
   assert.ok(Math.abs(m.ball.from.z)>WIDTH);assert.equal(m.clock,expected);
   until(m,()=>m.phase==="live");
   assert.equal(m.time,before);assert.equal(m.clock,expected);assert.equal(m.poss,0);
   assert.ok(m.owner);assert.equal(m.lastPass,null);
 }
});
test("Disqualified players remain in the box and cannot be scheduled back into the lineup",()=>{
 const m=play(),p=m.teams[1][1];p.stats.pf=5;
 m.award(m.owner,p,2);assert.ok(m.trip);
 m.atLine();assert.equal(p.disqualified,true);assert.equal(p.id,-1);
 assert.equal(m.teams[1].length,5);assert.equal(m.all.length,10);
 assert.equal(m.summary(1).pf,6);assert.ok(!onBench(m,1).includes(p));
 assert.equal(exchange(m,1,0,p.uid),"invalid");
 assert.equal(m.transactions.at(-1).why,"foul-out");
 m.trip=null;
 for(const r of m.teams[1])r.stats.pf=6;
 stoppage(m);assert.equal(m.teams[1].length,5);
 assert.equal(new Set(m.all.map(p=>p.uid)).size,10);
});
test("An endline inbound keeps players moving, uses a legal spot and stops the late clock until touch",()=>{
 for(const late of [true,false]){
   const m=play();
   until(m,()=>m.phase==="scored"&&!m.trip&&!m.ball.free,9000);
   const side=m.poss,score=m.score[side],initial=m.time=late?47:367;
   const first=m.all.map(p=>({x:p.x,z:p.z}));
   until(m,()=>m.phase==="inbound");
   assert.ok(m.all.some((p,i)=>Math.hypot(p.x-first[i].x,p.z-first[i].z)>.43));
   const sender=m.inbound.from;assert.equal(m.poss,1-side);
   until(m,()=>m.ball.type==="pass");
   assert.equal(m.ball.from.id,sender);
   assert.ok(Math.abs(m.ball.from.x)>LENGTH);
   assert.ok(Math.abs(m.ball.from.z)>1.76);
   until(m,()=>m.phase==="live");
   assert.equal(m.owner.team,1-side);assert.equal(m.score[side],score);
   assert.equal(m.clock,24);
   if(late)assert.equal(m.time,initial);else assert.ok(m.time<initial-1);
   m.step();assert.ok(m.time<initial);
 }
});
test("Tactical decisions, changes of control and dead-ball restarts seek exactly in either direction",()=>{
 const m=play({period:60}),tape=new MatchTape(m),saved=[];
 for(let i=0;i<5700;i++){
   if(i===6||i===2200){
     instruct(m,0,"offense",i===6?"drive":"pick");instruct(m,1,"defense","drop");tape.commit(m);
   }
   if(i===18||i===587||i===1722||i===2005){m.cfg.players=m.cfg.players?0:1;tape.commit(m)}
   if(i===55){contact(m);tape.commit(m)}
   tape.advance(m,[{z:Math.sin(i*DT),screen:i===33,pass:i===151,shoot:i>=241&&i<280},{}]);
   if(i%113===0||m.phase==="inbound"&&i%29===0)saved.push([i+1,snap(m)]);
   m.drain();
 }
 assert.ok(saved.some(([,f])=>f.phase==="inbound"));
 for(const [at,f] of saved.reverse())assert.deepEqual(tape.read(at),f,"seek "+at);
});