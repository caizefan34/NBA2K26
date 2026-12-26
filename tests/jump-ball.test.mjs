import test from "node:test";
import assert from "node:assert/strict";
import {Match,DT} from "../src/simulation.js";
import {launch,jumpPose,apex,tap,catchAt} from "../src/jump-ball.js";
import {MatchTape} from "../src/tape.js";
import {travelFacing,steer,resetPose,locomotion} from "../src/motion.js";

const near=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,`${a} vs ${b}`);
const cfg={players:2,period:60,liveBench:true,jumpBall:true,seed:8};
test("A legal tap starts the game clock, reception starts the shot clock, playback preserves the toss",()=>{
 const m=new Match(cfg),tape=new MatchTape(m),before=[];
 assert.equal(m.phase,"jump");
 for(const p of m.all)if(p.index!==4)assert.ok(Math.hypot(p.x,p.z)>1.829);
 let high=0,peak=0;
 for(let i=1;i<=Math.round(catchAt*60);i++){
   tape.advance(m,[{shoot:i===Math.round(launch*60)},{shoot:i===39}]);
   if(m.ball.y>high){high=m.ball.y;peak=i}
   if(i<=tap*60)near(m.time,60);
   if(i<tap*60)assert.equal(m.tip.winner,-1);
   near(m.clock,24);before[i]=[m.ball.x,m.ball.y,m.phase];
 }
 near(peak*DT,apex);assert.equal(m.firstPossession,0);
 near(m.tip.pressed[0],launch);near(m.time,60-(catchAt-tap));
 assert.equal(m.phase,"live");assert.equal(m.owner,m.teams[0][0]);
 m.step();near(m.clock,24-DT);
 for(const i of [70,48,36,100,82,117]){
   const f=tape.read(i);
   assert.deepEqual([f.ball.x,f.ball.y,f.phase],before[i]);
   near(f.tip.start,0);
 }
});
test("The opening winner also starts Q4, opposite side inbounds Q2 and Q3, overtime starts with a new toss",()=>{
 for(const t of [0,1]){
   const m=new Match(cfg);
   for(let i=1;i<=118;i++)m.step([0,1].map(j=>({shoot:i===(j===t?58:41)})));
   assert.equal(m.firstPossession,t);
   for(const side of [1-t,1-t,t]){
     m.endPeriod();m.nextPeriod();assert.equal(m.poss,side);assert.equal(m.phase,"inbound");
     assert.equal(m.owner.team,side);near(m.time,60);near(m.clock,24);
     for(let i=0;m.phase==="inbound"&&i<200;i++)m.step();
     assert.equal(m.phase,"live");assert.equal(m.owner.team,side);near(m.time,60);near(m.clock,24);
   }
   m.endPeriod();m.nextPeriod();
   assert.equal(m.phase,"jump");assert.equal(m.tip.winner,-1);assert.equal(m.firstPossession,t);
   assert.ok(!m.owner);assert.equal(m.period,5);
 }
});
test("Direct starts, short formats and practices remain available, pre-held shooting never counts as a tap",()=>{
 for(const patch of [{n:3},{to:11},{practice:true},{jumpBall:false}]){
   const m=new Match({...cfg,...patch});assert.equal(m.phase,"live");assert.ok(m.owner);
 }
 const m=new Match(cfg);
 for(let i=0;i<84;i++)m.step([{shoot:true},{}]);
 assert.deepEqual(m.tip.pressed,[null,null]);
});
test("Manual jump timing cannot move an airborne body in a single tick",()=>{
 for(const tick of [29,53,58,62,69,78]){
   const m=new Match(cfg),center=m.teams[0][4];
   let prev=0;
   for(let i=1;i<122;i++){
     m.step([{shoot:i===tick},{}]);
     const q=jumpPose(m,center);
     const h=q.up-q.sink;
     assert.ok(Math.abs(h-prev)<.108,`tick ${tick} at ${i} ${h-prev}`);prev=h;
   }
 }
});
test("A sprint turns through the hips, a shuffle stays square and the head keeps seeing a trailing pass",()=>{
 const m=new Match({seed:7}),p=m.teams[1][1];
 p.angle=p.facing=Math.PI;p.vx=0;p.vz=5;p.defending=true;resetPose(p);
 for(let i=0;i<68;i++){
   const bearing=i%2?Math.PI-.014:-Math.PI+.014;
   p.facing=travelFacing(p,bearing);assert.ok(Math.abs(p.facing)<.26);
   const old=p.angle;steer(p,DT);p.z+=p.vz*DT;
   locomotion(p,null,{x:p.x,z:p.z-3},DT);
   assert.ok(Math.abs(p.angle-old)<.137);
 }
 assert.ok(Math.cos(p.angle)>.95);assert.ok(p.pose.defense<.16);
 assert.ok(Math.abs(p.pose.watch)>.86);
 p.vz=1.6;near(travelFacing(p,Math.PI/2),Math.PI/2);
});
