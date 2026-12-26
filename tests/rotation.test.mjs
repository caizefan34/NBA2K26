import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {Match,DT} from "../src/simulation.js";
import {CLUBS,CLUB,lineup} from "../src/clubs.js";
import {matchRoster} from "../src/players.js";
import {onBench,boxPlayers,canChange,callTime,exchange,stoppage,bestSub,remaining} from "../src/rotation.js";
import {snap,sample} from "../src/replay.js";
globalThis.window={};
await import("../rosters.js");
const {directory,pool,starters,label,portraitSources}=await import("../src/league.js");
const {gameRecap}=await import("../src/report.js");
const nba=window.NBA_SNAPSHOT;
const sheet=(c,n=5,players=pool[c.id])=>matchRoster(c,starters(players,[],n),players,nba.details);
const manual=(clubs=[CLUB.GSW,CLUB.LAL],n=5,opts={})=>new Match({clubs,n,players:1,seed:64,rosterSheets:clubs.map(c=>sheet(c,n)),...opts});
const run=(m,steps,input={})=>{for(let j=0;j<steps;j++)m.step([input,{}])};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test("all 526 active IDs map to the correct team, number, measurements and statistical line",()=>{
 const source=JSON.parse(readFileSync("scripts/nba-20261226.json","utf8"));
 assert.equal(source.date,nba.date);
 assert.equal(directory.length,526);
 assert.equal(new Set(directory.map(q=>nba.details[q.espn].nbaId)).size,526);
 assert.equal(directory.filter(p=>p.snapshotStats).length,496);
 let missing=0;
 for(const c of CLUBS){
   const list=sheet(c),official=source.players[c.id];
   assert.equal(official.length,list.length);assert.equal(new Set(list.map(p=>p.uid)).size,list.length);
   for(const [id,jersey,pos,cm,lb,dob,age,pro,leagueName,familyName] of official){
     const p=list.find(q=>q.espn===id),q=pool[c.id].find(a=>a.espn===id);
     assert.deepEqual([p.fullName,p.name,p.number,p.pos,p.cm,p.age],[q.name,label(q),jersey||"—",pos,cm,age]);
     assert.match(p.name,/[\u3400-\u9fff]/);
     assert.equal(p.snapshotStats,q.snapshotStats);
     assert.equal(p.backName,familyName.toUpperCase());
     assert.equal(nba.details[id].nbaId,source.nbaIds[id]);
     assert.deepEqual(portraitSources(q,false),[]);
     assert.equal(portraitSources(q,true,true).at(-1),"https://cdn.nba.com/headshots/nba/latest/1040x760/"+source.nbaIds[id]+".png");
     assert.equal(nba.details[id].leagueName,leagueName);
     assert.ok(leagueName.includes(familyName));
     assert.match(p.backName,/\p{L}/u);
     const d=nba.details[id];assert.equal(d.dob,dob);assert.equal(d.pro,pro);
     if(lb)assert.ok(Math.abs(p.kg-lb*.45359237)<.051);
     else assert.equal(p.kg,null);
     if(!p.snapshotStats){missing++;assert.ok(["mins","fg","three","ft","stl","blk"].every(k=>d[k]===null))}
     for(const k of ["fg","three","ft"])if(d[k]!=null)assert.ok(d[k]>=0&&d[k]<=100);
   }
 }
 assert.equal(missing,30);
 assert.equal(sheet(CLUB.POR).find(p=>p.fullName==="Gary Trent Jr.").number,"5");
 assert.equal(sheet(CLUB.TOR).find(p=>p.fullName==="Kyle Anderson").number,"13");
});
test("300 original uniforms and standalone diagrams have separate identities",()=>{
 const designs=new Set(),keys=new Set();
 for(const club of CLUBS)for(const reserve of [false,true])for(const p of lineup(club,5,reserve)){
   designs.add(p.sculpt);
   keys.add(p.uid);
   assert.equal(p.espn,undefined);assert.equal(p.fullName,undefined);
   assert.notEqual(p.tag,club.name);assert.equal(p.name,p.tag);
   assert.match(p.shirt,/^[A-Z]+$/);assert.match(p.tag,/^[\u3400-\u9fff]+$/);
 }
 assert.equal(designs.size,300);assert.equal(keys.size,300);
 const m=manual();
 assert.equal(m.owner.name,"斯蒂芬·库里");assert.equal(m.owner.tag,"库里");assert.equal(m.owner.number,"30");
 assert.equal(m.owner.shoe,undefined);assert.equal(m.owner.skin,undefined);
 const pool2=pool.GSW.map(p=>({...p}));pool2[0].injury={type:"伤停"};
 const sub=sheet(CLUB.GSW,5,pool2);
 assert.ok(!sub.some(p=>p.espn===pool2[0].espn));
});
test("numbers 0, 00 and duplicate 22 do not select the wrong entry",()=>{
 const both=CLUBS.find(c=>pool[c.id].some(p=>p.jersey==="0")&&pool[c.id].some(p=>p.jersey==="00"));
 assert.ok(both);
 const m=manual([CLUB.LAC,both]);
 for(const t of [0,1]){
   const members=m.squads[t].filter(p=>t===0?p.number==="22":["0","00"].includes(p.number));
   assert.equal(members.length,2);assert.notEqual(members[0].uid,members[1].uid);
   for(const [i,p] of members.entries())if(p.id<0){
     const slot=m.teams[t].findIndex(q=>!members.includes(q));
     assert.equal(exchange(m,t,slot,p.uid),"done");assert.equal(m.teams[t][slot].uid,p.uid);
   }
   assert.ok(members.every(p=>p.id>=0));
 }
});
test("same slot retains the ball, control and matchup, never the outgoing box or minutes",()=>{
 const m=manual();run(m,11);
 const p=m.owner,d=m.teams[1][0],r=onBench(m,0)[2];
 p.stats.pts=7;p.stats.reb=1;p.energy=.4;
 d.mark=p;m.pickPlay={leader:p};m.lastPass={from:d,to:p};
 const before=snap(m),saved=JSON.stringify(before),stamp=[m.time,m.clock,m.elapsed];
 assert.ok(canChange(m));assert.equal(exchange(m,0,0,r.uid),"done");
 assert.deepEqual([m.time,m.clock,m.elapsed],stamp);
 assert.equal(m.units[0],r);assert.equal(m.owner,r);assert.equal(d.mark,r);
 assert.equal(m.lastPass,null);assert.equal(m.pickPlay,null);
 assert.equal(p.id,-1);assert.equal(p.index,-1);assert.equal(r.id,0);
 assert.equal(r.stats.pts,0);assert.equal(r.seconds,0);assert.equal(m.summary(0).pts,7);
 const after=snap(m);assert.equal(sample([before,after],.96),before);
 run(m,60);assert.equal(JSON.stringify(before),saved);
 near(r.seconds,1);near(p.seconds,11/60);assert.ok(p.energy>.4);
 r.stats.pts=2;assert.equal(exchange(m,0,0,p.uid),"done");assert.equal(m.owner,p);
 assert.equal(m.summary(0).pts,9);assert.equal(p.stats.pts,7);assert.equal(boxPlayers(m,0).length,6);
 assert.equal(exchange(m,0,1,p.uid),"invalid");
 const info=gameRecap(m);
 assert.equal(info.boxScore[r.uid].name,r.fullName);assert.equal(info.boxScore[p.uid].espn,p.espn);
});
test("queued substitutions wait through free throws, keep credit and avoid double booking",()=>{
 const m=manual(),p=m.owner,d=m.teams[1][0],[r,s]=onBench(m,0);
 m.award(p,d,2);m.atLine();
 assert.equal(exchange(m,0,0,s.uid),"pending");assert.equal(exchange(m,0,0,r.uid),"pending");
 assert.equal(exchange(m,0,1,s.uid),"pending");assert.equal(exchange(m,0,2,s.uid),"pending");
 assert.deepEqual(m.pending[0],[{slot:0,uid:r.uid},{slot:2,uid:s.uid}]);
 for(const turn of [1,2]){
   assert.equal(m.trip.turn,turn);assert.equal(m.owner,p);assert.ok(!canChange(m));
   run(m,38,{shoot:true});run(m,1);assert.equal(m.ball.from,p);
   for(let k=0;k<165&&m.trip?.turn===turn;k++)m.step();
 }
 for(let k=0;k<145&&m.pending[0].length;k++)m.step();
 assert.equal(m.pending[0].length,0);assert.equal(m.teams[0][0],r);assert.equal(m.teams[0][2],s);
 assert.equal(p.stats.ftm,2);assert.equal(r.stats.ftm,0);assert.equal(m.summary(0).pts,2);
 assert.ok(m.shots.every(b=>b.uid===p.uid));assert.equal(m.transactions.length,2);
 assert.ok(m.transactions.every(t=>t.why==="stoppage"));
});
test("a timeout needs possession, has a limit, and restores energy without advancing clocks",()=>{
 const m=manual(),p=m.owner;
 p.energy=.31;p.fatigue=.34;
 assert.equal(callTime(m,1),false);assert.equal(callTime(m,0),true);
 assert.ok(p.energy>.5&&p.fatigue<.3);
 assert.ok(callTime(m,0));assert.ok(callTime(m,0));assert.equal(callTime(m,0),false);
 assert.deepEqual(m.timeouts,[0,3]);assert.equal(m.time,60);assert.equal(m.elapsed,0);assert.equal(m.clock,24);
 assert.ok(p.energy<=remaining(p));
 m.passTo(m.owner,m.teams[0][1]);assert.ok(!canChange(m));
 const r=onBench(m,0)[1];assert.equal(exchange(m,0,0,r.uid),"pending");
 m.pending[0]=[];m.reset(0);assert.equal(m.owner,p);
 m.beginShot(m.owner);assert.ok(!canChange(m));
});
test("resting subs recover, the CPU rotates on a break and users can opt in",()=>{
 const m=new Match({n:3,to:11,seed:62});
 assert.equal(m.squads[0].length,6);
 assert.deepEqual(m.timeouts,[1,1]);assert.equal(m.clock,16);
 for(const team of m.teams)team[1].energy=.27;
 const p=m.teams[1][1],human=m.teams[0][1],sub=bestSub(m,1,1);
 p.fatigue=.34;
 stoppage(m);assert.equal(m.teams[1][1],sub);assert.equal(m.teams[0][1],human);
 assert.equal(m.transactions[0].why,"cpu");
 m.autoSub[0]=true;stoppage(m);assert.equal(human.id,-1);run(m,104);assert.ok(p.fatigue<.34);
 assert.ok(p.energy>.27);
 for(const opts of [{n:1},{practice:true},{challenge:true}]){
   const one=new Match(opts);
   assert.ok(!one.rotations);assert.equal(exchange(one,0,0,"x"),"invalid");assert.ok(!callTime(one,0));
 }
});
test("whole games preserve minutes, scoreboard and shot credit across all ten slots",()=>{
 for(const m of [manual([CLUB.NYK,CLUB.PHI],5,{players:0,period:20}),new Match({players:0,period:20,seed:27})]){
   m.autoSub=[true,true];run(m,5*60);
   assert.equal(exchange(m,0,2,onBench(m,0)[0].uid)==="invalid",false);
   for(let i=0;i<26000&&m.phase!=="final";i++)m.step();
   assert.equal(m.phase,"final");assert.notEqual(m.score[0],m.score[1]);
   assert.ok(m.transactions.length>0);
   for(let t=0;t<2;t++){
     const group=m.squads[t];
     near(group.reduce((s,p)=>s+p.seconds,0),m.period*20*5);
     assert.equal(m.summary(t).pts,m.score[t]);
     assert.equal(group.reduce((s,p)=>s+p.plus,0),(m.score[t]-m.score[1-t])*m.cfg.n);
     assert.equal(m.teams[t].length,5);
     for(const p of group){
       const shots=m.shots.filter(sh=>sh.uid===p.uid);
       assert.equal(p.stats.fga,shots.filter(sh=>!sh.free).length);
       assert.equal(p.stats.pts,shots.reduce((s,sh)=>s+(sh.made?sh.pts:0),0));
     }
   }
   assert.equal(m.pending.flat().length,0);
   assert.equal(exchange(m,0,0,onBench(m,0)[0].uid),"invalid");
 }
});


test("each club keeps ten separate nameplates across modes, without importing a player's identity",()=>{
 const slots=CLUBS.map(c=>[...lineup(c,5),...lineup(c,5,true)]);
 const base=s=>s.replace(/ (JR\.?|SR\.?|II|III|IV)$/,"");
 const frequencies=new Map();
 for(const v of Object.values(nba.details))frequencies.set(base(v.shirt),1+(frequencies.get(base(v.shirt))||0));
 for(const [i,team] of slots.entries()){
    const shirts=team.map(p=>p.shirt),c=CLUBS[i];
    assert.equal(new Set(shirts).size,10);
    assert.equal(new Set(team.map(p=>p.tag)).size,10);
    const actual=pool[c.id].map(p=>base(nba.details[p.espn].shirt));
    for(const p of team){
      assert.ok(frequencies.get(p.shirt)>=2,p.shirt);
      assert.ok(!actual.includes(p.shirt),c.id+" "+p.shirt);
    }
    const three=[...lineup(c,3),...lineup(c,3,true)];
    for(const p of three)assert.deepEqual(p.shirt,shirts[p.number-1]);
    for(const other of slots.slice(i+1)){
      assert.ok(other.every((p,n)=>p.shirt!==shirts[n]));
      assert.ok(other.slice(0,5).filter(p=>shirts.slice(0,5).includes(p.shirt)).length<=1);
    }
 }
});
