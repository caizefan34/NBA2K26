import assert from "node:assert/strict";
import test from "node:test";
import {Match,DT} from "../src/simulation.js";
import {Replay,sample,snap} from "../src/replay.js";
import {MatchTape,videoTime} from "../src/tape.js";
import {callTime,exchange,canChange,onBench} from "../src/rotation.js";
import {randomStream} from "../src/clubs.js";
const control=(tick,i=0)=>{
 const t=(tick+45*i)%298;
 return {x:(i?-1:1)*Math.sin(t*.037),z:Math.cos(t*.02),sprint:t<53,pass:t===56,screen:t===9,shoot:t>=96&&t<=143,move:t===38,direct:t===76?2:0};
};
test("Match tape reconstructs the same play at arbitrary ticks and fractional poses across four quarters",()=>{
 const m=new Match({seed:471478,players:0,period:60}),t=new MatchTape(m),live=[snap(m)],samples=new Map([[0,live[0]]]);
 let swaps=0,prev=0;
 while(m.phase!=="final"&&t.length<31000){
   const i=t.length;
   if(i===77||i===1260){m.cfg.players=i===77?2:0;t.commit(m);samples.set(i-1,snap(m))}
   t.advance(m,m.cfg.players?[control(i),control(i,1)]:[{},{}]);m.drain();
   if(i>271&&swaps<4&&i-prev>325&&canChange(m)){
     const team=m.poss;
     callTime(m,team);
     assert.equal(exchange(m,team,1,onBench(m,team)[0].uid),"done");
     t.commit(m);swaps++;prev=i;
   }
   if(i%41===0||[1,76,77,78,149,150,151,1259,1260,1261].includes(i)||prev===i||prev+1===i||m.phase==="final"){
     samples.set(i,snap(m));
   }
 }
 assert.equal(m.phase,"final");assert.ok(t.periods.length>=4);assert.equal(swaps,4);
 assert.equal(t.scores.length,m.history.length);assert.ok(t.scores.length>6);
 const check=snap(m),seed=m.random.state(),choose=randomStream(1246);
 const keys=[...samples.keys()].map(i=>({i,n:choose()})).sort((a,b)=>a.n-b.n);
 for(const {i} of keys){
   const f=t.sample(i);
   assert.deepEqual(f,samples.get(i),String(i));
   if(samples.has(i+1))assert.deepEqual(t.sample(i+.5),sample([f,samples.get(i+1)],.5));
 }
 for(const [id,s] of t.scores.entries()){
   const f=t.sample(s.at);assert.deepEqual(f.score,s.event.score);
   assert.equal(f.phase,"scored");assert.ok(t.scoreStart(id)<s.at);
 }
 const r=new Replay(t,true,true);
 assert.equal(r.at,r.end-30/DT);assert.equal(r.speed,1);
 r.jump("begin");assert.equal(r.at,0);
 r.jump("chapter",2);assert.equal(r.frame.label,"Q3");
 r.jump("goal",1);assert.equal(r.at,t.scoreStart(1));
 r.jump("next");assert.equal(r.at,t.scoreStart(2));
 r.jump("previous");assert.equal(r.at,t.scoreStart(1));
 r.jump("end");assert.equal(r.frame.phase,"final");r.jump("back10");assert.equal(r.at,r.end-600);
 r.jump("tail");r.toggle();r.changeSpeed();r.step(1);assert.equal(r.at,r.end-1800+90);
 assert.equal(m.random.state(),seed);assert.deepEqual(snap(m),check);
 assert.ok(t.keys.length<t.length/140);
 assert.equal(videoTime(89.999),"1:29");assert.equal(videoTime(720.1),"12:00");
});
test("Seeking across a challenge keeps rack values, last pose and exact ball motion",()=>{
 const m=new Match({seed:22,challenge:true}),t=new MatchTape(m),saved=[];
 while(m.phase!=="final"&&t.length<6000){
   t.advance(m,[{shoot:(t.length%110)<43},{}]);m.drain();
   if(t.length%68===2)saved.push([t.length-1,snap(m)]);
 }
 for(const [at,f] of saved.reverse())assert.deepEqual(t.sample(at),f);
 assert.deepEqual(t.sample(t.length-1),snap(m));assert.ok(m.shots.length>15);
});