import test from "node:test";
import assert from "node:assert/strict";
import {Match} from "../src/simulation.js";
import {instruct,readPlay} from "../src/strategy.js";
import {families,adapt,chosenDefense} from "../src/bench-book.js";
globalThis.window={};
const {routes}=await import("../src/guide.js");
import {onBench,exchange} from "../src/rotation.js";
import {MatchTape} from "../src/tape.js";
import {snap} from "../src/replay.js";

const game=()=>new Match({players:0,period:60,liveBench:true,seed:23});
function action(kind,coverage){
 const m=game(),events=[],states=[],decisions=[],arrows=new Set();
 instruct(m,0,"offense",kind);instruct(m,1,"defense",coverage);
 for(let i=0;i<830&&m.poss===0;i++){
    m.step();
    const s=m.route;
    if(s?.managed){
      if(states.at(-1)!==s.stage)states.push(s.stage);
      if(decisions.at(-1)!==s.decision)decisions.push(s.decision);
      assert.equal(new Set(s.roles).size,5);assert.equal(s.routes.length,5);
      assert.ok(s.routes.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.z)&&Math.abs(v.z)<7.63));
      const defense=m.teams[1].map(p=>p.mark?.uid).filter(Boolean);
      if(m.phase==="live")assert.equal(new Set(defense).size,5);
      for(const {from,to,kind} of routes(m)){
        arrows.add(kind);assert.ok(m.teams[0].includes(from));
        if(kind==="pass")assert.ok(m.teams[0].includes(to));
      }
    }
    if(m.ball.handOff)assert.ok(m.ball.duration<.21);
    for(const e of m.drain())events.push(e.type==="create"?e.kind:e.type);
    if(m.ball.type==="shot")break;
 }
 return {m,events,states,decisions,arrows};
}
test("The five sets execute different on-ball and off-ball actions with distinct counters",()=>{
 const a=action("pick","switch"),b=action("pick","drop"),c=action("arc","chase"),d=action("arc","drop");
 assert.ok(a.states.includes("ballScreen")&&a.states.includes("roll"));
 assert.ok(a.events.includes("switch"));assert.ok(!b.events.includes("switch"));
 assert.ok(a.arrows.has("screen")&&a.arrows.has("ball"));
 assert.ok(b.decisions.includes("对手沉退 · 急停三分"));
 assert.ok(c.decisions.includes("封上路 · 反跑")&&c.arrows.has("pass"));
 assert.ok(d.decisions.includes("射手兜出")&&d.events.includes("focus"));
 const e=action("horns","switch");
 assert.ok(e.events.includes("hub")&&e.events.includes("handoff")&&e.states.includes("curl"));
 assert.ok(action("rim","switch").states.includes("split"));
 assert.ok(action("drive","drop").events.includes("kick"));
});
test("Defensive adjustments respond to the actual attempts and do not override coaching",()=>{
 const m=game();
 m.benchBook[0].history=Array.from({length:6},()=>({three:true,make:1,who:"pg",kind:"arc"}));
 adapt(m,1);assert.equal(chosenDefense(m,1),"chase");
 instruct(m,1,"defense","switch");
 m.elapsed+=99;adapt(m,1);assert.equal(chosenDefense(m,1),"switch");
 assert.ok(!instruct(new Match({n:3,liveBench:true}),0,"offense","horns"));
});
test("A new lineup discards stale destinations. A human can ignore a passing or shooting cue",()=>{
 const m=new Match({seed:9,liveBench:true}),owner=m.owner;
 instruct(m,0,"offense","arc");instruct(m,0,"side",-1);
 for(let i=0;i<260;i++)m.step();
 const recipient=m.teams[0].find(p=>p.uid===m.route.target);
 assert.equal(m.owner,owner);assert.equal(m.shots.length,0);
 assert.equal(m.route.side,-1);assert.ok(recipient);
 const sub=onBench(m,0)[0];
 assert.equal(exchange(m,0,recipient.index,sub.uid),"done");assert.deepEqual(routes(m),[]);
 m.assignDefense();readPlay(m);assert.ok(m.route.version===m.lineupVersion);
 assert.notEqual(m.route.target,recipient.uid);
 for(const a of routes(m)){assert.notEqual(a.from,recipient);assert.notEqual(a.to,recipient)}
});
test("Both tactical reports add up after substitutions, adjustments and replay seeks",()=>{
 const m=new Match({players:0,period:60,liveBench:true,jumpBall:true,seed:457});
 const tape=new MatchTape(m),n=1200;
 const key=new Map();
 while(m.phase!=="final"&&m.elapsed<680){
    tape.advance(m);m.drain();
    if(tape.length%n===0)key.set(tape.length-1,snap(m));
 }
 assert.equal(m.phase,"final");
 assert.ok(m.transactions.length);
 for(const [frame,state] of [...key].reverse())assert.deepEqual(tape.read(frame),state);
 for(const t of [0,1]){
   const lines=m.benchBook[t].lines,all=m.summary(t);
   for(const [key,v] of Object.entries({fga:all.fga,score:m.score[t],fgm:all.fgm,tov:all.tov,three:all.tpa})){
      assert.equal(families.reduce((a,k)=>a+lines[k][key],0),v,key);
   }
 }
});
