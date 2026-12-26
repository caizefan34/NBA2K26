import {test} from "node:test";
import assert from "node:assert/strict";
import {Match,DT,deep,shotWindow,RIM,WIDTH,LENGTH} from "../src/simulation.js";
const advance=(m,n=1,control={})=>{for(let j=0;j<n;j++)m.step([control,{}])};
const run=(m,max=120*60)=>{for(let j=0;j<max&&m.phase!=="final";j++)m.step();return m};
test("ideal timing makes an open training three, timing can miss, no phantom points",()=>{
  const m=new Match({practice:true,n:1,seed:42});
  const p=m.owner;
  assert.equal(deep(p),true);
  const t=shotWindow(p).optimal;
  advance(m,Math.round(t/DT),{shoot:true});
  advance(m);
  assert.equal(m.ball.type,"shot");
  assert.equal(m.ball.kind,"完美出手");
  assert.equal(m.score[0],0);
  advance(m,94);
  assert.equal(m.score[0],3);
  assert.equal(p.stats.pts,3);assert.equal(p.stats.tpm,1);
  advance(m,60);
  advance(m,10,{shoot:true});advance(m);
  assert.equal(m.ball.kind,"过早");advance(m,130);
  assert.equal(m.owner,p);
  assert.equal(m.score[0],3);
});
test("pass switches control, receiver catches, assisted shot scores for the correct unit",()=>{
  const m=new Match({seed:4});
  const p=m.owner;
  for(const d of m.teams[1])d.x=-11;
  advance(m,1,{direct:2});
  assert.equal(m.ball.type,"pass");
  assert.equal(m.units[0].index,1);
  advance(m,30);
  const q=m.owner;
  assert.equal(q.index,1);
  for(const d of m.teams[1])d.x=-11;
  advance(m,Math.round(shotWindow(q).optimal/DT),{shoot:true});advance(m,95);
  assert.equal(p.stats.ast,1);assert.equal(q.stats.fgm,1);
});
test("crossover, screen and turbo finish move the indicated player",()=>{
  const m=new Match({seed:32});
  advance(m,1,{screen:true});assert.ok(m.pickPlay?.player);
  const old=m.owner.hand;
  advance(m,1,{move:true});assert.equal(m.owner.hand,-old);
  const q=new Match({practice:true,n:1,seed:1});
  q.owner.x=RIM-1.8;
  advance(q,1,{shoot:true,sprint:true});
  assert.equal(q.owner.gather.dunk,true);
  advance(q,32);assert.equal(q.ball.type,"shot");assert.equal(q.ball.dunk,true);
  advance(q,12);assert.equal(q.summary(0).dunk,1);
});
test("shot clock violation, 8-second violation and backcourt switch possession",()=>{
  const m=new Match({players:2});
  m.clock=0.01;advance(m);assert.equal(m.phase,"dead");
  advance(m,65);assert.equal(m.poss,1);assert.equal(m.crossed,false);
  m.backcourt=0.005;advance(m);assert.equal(m.phase,"dead");
  m.reset(0,true);m.owner.x=-1;advance(m);assert.equal(m.phase,"dead");
});
test("a shot released at the buzzer counts, a tie plays overtime",()=>{
  const m=new Match({n:1,periods:1,period:60,players:2,seed:7});
  m.teams[1][0].x=-12;m.time=0.72;
  advance(m,42,{shoot:true});advance(m,2);
  assert.equal(m.ball.type,"shot");
  advance(m,150);
  assert.equal(m.phase,"final");assert.equal(m.score[0],3);
  const ot=new Match({n:1,periods:1,period:2,players:2});
  advance(ot,300);assert.equal(ot.period,2);assert.ok(ot.time>0);
});
test("bot scrimmages always settle and points, makes and play-by-play reconcile",()=>{
  for(const n of [1,3,5])for(const seed of [5,9,20]){
    const m=run(new Match({players:0,period:25,periods:2,n,seed}),60*180);
    assert.equal(m.phase,"final");assert.notEqual(m.score[0],m.score[1]);
    for(const t of [0,1]){
      const sums=m.summary(t);
      assert.equal(sums.pts,m.score[t]);
      assert.equal(sums.pts,2*sums.fgm+sums.tpm+sums.ftm);
      assert.ok(sums.ftm<=sums.fta);
      assert.equal(sums.pts,m.history.filter(e=>e.team===t).reduce((total,e)=>total+e.points,0));
      assert.equal(sums.pts,m.splits.reduce((sum,s)=>sum+s.pts[t],0));
    }
    for(const p of m.all){
      assert.ok(Math.abs(p.x)<LENGTH&&Math.abs(p.z)<WIDTH);
      assert.ok(p.energy>=0&&p.energy<=1);
    }
  }
});
test("race to eleven uses a target, without a period cutoff",()=>{
  const m=run(new Match({players:0,n:3,to:11,period:1,seed:84}),60*300);
  assert.equal(m.phase,"final");assert.ok(Math.max(...m.score)>=11);
  assert.ok(Math.min(...m.score)<11);
});
test("150 distinct visual profiles persist across games and game sizes without roster identities",async()=>{
  const {CLUBS,lineup}=await import("../src/clubs.js");
  const profiles=new Set();
  for(const t of CLUBS){
    const a=lineup(t,5),b=lineup(t,3);
    for(const p of a){
      profiles.add(p.sculpt);
      assert.ok(Number.isInteger(p.face)&&p.face>=0&&p.face<12);
      assert.equal(p.espn,undefined);
    }
    assert.deepEqual([a[0],a[2],a[4]],b);
    assert.deepEqual(a,lineup(t,5));
  }
  assert.equal(profiles.size,150);
});

test("free throws after the horn keep the period open, count once and do not inflate field goals",()=>{
  const m=new Match({n:5,periods:1,seed:33});
  const p=m.owner,d=m.teams[1][1];
  m.time=0;m.award(p,d,2);m.atLine();
  for(const i of [1,2]){
    assert.equal(m.phase,"free");assert.equal(m.trip.turn,i);
    advance(m,38,{shoot:true});advance(m);
    assert.equal(m.ball.type,"shot");assert.ok(m.ball.free);
    for(let j=0;j<160&&m.phase!=="final"&&m.trip?.turn===i;j++)m.step();
  }
  advance(m,60);
  assert.equal(m.phase,"final");
  assert.equal(m.score[0],2);assert.equal(m.splits[0].pts[0],2);
  assert.equal(m.history.length,2);
  assert.equal(p.stats.ftm,2);assert.equal(p.stats.fta,2);
  assert.equal(p.stats.fga,0);assert.equal(p.stats.fgm,0);assert.equal(d.stats.pf,1);
});
test("last missed free throw is a live rebound, no ghost second attempt",()=>{
  const m=new Match({n:5,seed:3});
  m.award(m.owner,m.teams[1][0],1);m.atLine();
  m.random=()=>.97;const clock=m.time;
  advance(m,12,{shoot:true});advance(m,1);
  assert.equal(m.ball.made,false);assert.equal(m.time,clock);
  advance(m,60);assert.equal(m.phase,"live");assert.equal(m.trip,null);
  advance(m,100);
  assert.ok(m.events.some(e=>e.type==="rebound"));
  assert.equal(m.summary(0).fta,1);assert.equal(m.summary(0).ftm,0);
});

test("five fixed racks, 25 releases, money balls and a reproducible score out of 30",()=>{
 for(const difficulty of [0,1,2]){
  const m=new Match({challenge:true,difficulty,seed:874});
  const p=m.owner;
  const racks=new Set();
  assert.ok(m.cfg.practice&&m.cfg.n===1&&m.all.length===1);
  assert.equal(m.time,75);
  for(let i=0;i<25;i++){
   assert.equal(m.rack,Math.floor(i/5));
   assert.equal(m.currentShot,i);
   const [x,z]=[p.x,p.z];racks.add([p.x,p.z].join("/"));
   assert.ok(deep(p));
   advance(m,2,{x:1,z:-1,move:true,sprint:true});
   assert.deepEqual([p.x,p.z],[x,z]);
   advance(m,40,{shoot:true});advance(m);
   assert.equal(m.shots.at(-1).value,(i+1)%5===0?2:1);
   assert.equal(m.shots.at(-1).made,true);
   assert.equal(m.rack,Math.floor(i/5));
   for(let j=0;j<122&&!m.owner&&m.phase!=="final";j++)advance(m);
  }
  assert.equal(racks.size,5);
  assert.equal(m.phase,"final");assert.equal(m.score[0],30);
  assert.equal(m.shots.length,25);assert.equal(m.summary(0).tpm,25);
  assert.equal(m.summary(0).pts,30);assert.ok(m.time>0);
  assert.equal(m.drain().filter(e=>e.type==="final").length,1);
 }
});
test("contest expiry cancels a held shot, counts an airborne shot and ignores a late miss",()=>{
 const held=new Match({challenge:true});
 advance(held,4465);advance(held,48,{shoot:true});
 assert.equal(held.phase,"final");assert.equal(held.time,0);assert.equal(held.shots.length,0);
 for(const [count,points] of [[40,1],[12,0]]){
  const m=new Match({challenge:true});
  advance(m,4497-count);advance(m,count,{shoot:true});advance(m);
  assert.equal(m.ball.type,"shot");
  advance(m,5);assert.equal(m.time,0);assert.notEqual(m.phase,"final");
  advance(m,130);assert.equal(m.score[0],points);
  assert.equal(m.phase,"final");assert.equal(m.shots.length,1);
 }
});