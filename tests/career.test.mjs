import test from "node:test";
import assert from "node:assert/strict";
import {PerspectiveCamera,Vector3} from "three";
import {CLUBS,CLUB} from "../src/clubs.js";
import {Match} from "../src/simulation.js";
import {snap} from "../src/replay.js";
import {exchange,onBench,restSlot,foulOuts} from "../src/rotation.js";
import {MatchTape} from "../src/tape.js";
import {grade,value,train,athlete,createPro,validPro,standing,calendar,fixture,cost,settle,newSeason} from "../src/career.js";
import {locked,syncLock,beforeLock,userOffBall,creditPick,setPick} from "../src/player-lock.js";
import {fitSubjects,proCamera} from "../src/player-lens.js";

function game(p){
 const f=fixture(p);
 return new Match({clubs:[CLUB[f.team],CLUB[f.opponent]],period:f.period,seed:f.seed,career:f,homeSide:+!f.home,liveBench:true});
}
function finish(p,won=true){
 const m=game(p);m.phase="final";m.period=4;m.score=won?[22,11]:[15,31];return settle(p,m);
}

test("Every franchise offers ten distinct local athletes and a signed reserve keeps name, kit, ratings and ID",()=>{
 const seen=new Set();
 for(const {id:club} of CLUBS)for(let role=0;role<10;role++){
   const p=createPro({club,role,seed:41}),f=fixture(p);
   p.kit={shoe:4,sleeve:1,band:false};
   const player=athlete(p),m=game(p),q=locked(m);
   assert.ok(validPro(p));
   assert.equal(m.units[0],q);assert.equal(q.uid,f.uid);assert.equal(m.human(q),true);
   assert.equal(q.id,role%5);assert.equal(m.squads[0].filter(a=>a.uid===f.uid).length,1);
   assert.equal(m.teams[0].filter(a=>m.human(a)).length,1);
   assert.equal(q.name,player.name);assert.equal(q.shirt,player.shirt);
   for(const k of ["shoot","finish","speed","def","shoe","sleeve","band"])assert.equal(q[k],player[k]);
   assert.equal(m.all[q.id],q);seen.add(f.uid);
 }
 assert.equal(seen.size,300);
});
test("Season length, home court, advancement and series are deterministic across a save/load",()=>{
 for(const games of [8,16,82])for(const wins of [0,games/2-1,games/2,games]){
    let p=createPro({club:"DEN",games,seed:2332});
    const dates=calendar(p);
    assert.equal(dates.length,games);assert.equal(dates.filter(q=>q.home).length,games/2);
    assert.equal(new Set(dates.slice(0,29).map(d=>d.opponent)).size,Math.min(29,games));
    for(let i=0;i<games;i++){
      const f=fixture(p);
      assert.equal(f.opponent,dates[i].opponent);
      assert.notEqual(f.opponent,p.club);assert.notEqual(f.opponent,dates[i-1]?.opponent);
      finish(p,i<wins);
    }
    p=JSON.parse(JSON.stringify(p));assert.ok(validPro(p));
    if(wins<games/2){assert.equal(fixture(p),null);assert.equal(standing(p).qualified,false)}
    else{
      const first=fixture(p);assert.ok(first.final);assert.equal(first.home,wins>games/2);
      assert.equal(newSeason(p),false);finish(p,true);
      assert.equal(fixture(p).home,!first.home);assert.equal(fixture(p).opponent,first.opponent);
      finish(p,false);assert.equal(fixture(p).home,first.home);finish(p,wins===games);
      assert.equal(standing(p).title,wins===games);assert.equal(fixture(p),null);
    }
    assert.ok(validPro(p));const points=p.credits;
    assert.ok(newSeason(p));assert.equal(p.logs.length,0);assert.equal(p.seasons.at(-1).wins,wins);
    assert.equal(p.credits,points);assert.ok(validPro(p));assert.equal(fixture(p).year,2);
 }
});
test("Early playoff end, duplicate settlement, malformed saves and capped upgrades",()=>{
 const p=createPro({club:"MIL",role:9,seed:984});
 const m=game(p);assert.equal(settle(p,m),null);assert.equal(train(p,"speed"),false);
 m.phase="final";m.period=4;m.score=[57,48];
 const q=locked(m);Object.assign(q.stats,{ast:4,pts:21,reb:5,stl:2,blk:1});m.lock.screens=1;
 const line=settle(p,m);
 assert.ok(line.complete);assert.equal(line.level,"S");assert.equal(line.credits,4);
 assert.equal(value(q.stats,"impact"),3);assert.equal(grade(q.stats,1,60).level,"S");
 assert.equal(settle(p,m),null);assert.equal(p.credits,4);
 for(let n=1;n<10;n++)finish(p);
 assert.equal(fixture(p),null);assert.equal(standing(p).title,true);
 assert.equal(newSeason(p),true);
 assert.equal(train(p,"name"),false);
 const n=athlete(p).speed;p.credits=10000;
 for(let i=n;i<99;i++){
    const before=p.credits,c=cost(p,"speed");
    assert.ok(train(p,"speed"));assert.equal(athlete(p).speed,i+1);assert.equal(p.credits,before-c);
 }
 assert.equal(train(p,"speed"),false);assert.ok(validPro(p));
 const bad=structuredClone(p);bad.seasons[0].averages.pts="bad";
 for(const z of [null,{},bad,{...p,role:12},{...p,role:undefined},{...p,club:"constructor"},{...p,kit:{band:1}},{...p,logs:[{id:"bad"}]}])
   assert.equal(validPro(z),false);
});
test("Calling for the ball, cutting, setting a pick, passing and defensive assignments never transfer the controller",()=>{
 const p=createPro({role:7,seed:41}),m=game(p),star=locked(m),o=m.owner;
 assert.notEqual(star,o);m.crossed=false;o.x=-9;star.x=-6;star.z=2;
 beforeLock(m,{pass:true});assert.equal(m.ball.type,"pass");assert.equal(m.ball.to,star);
 assert.equal(m.units[0],star);
 m.reset(0,true);const q=m.owner;
 userOffBall(m,star,{move:true},{});assert.ok(m.lock.cutUntil>m.elapsed);
 userOffBall(m,star,{screen:true},{});assert.equal(m.pickPlay?.player,star);
 setPick(m,star);creditPick(m,q);creditPick(m,q);assert.equal(m.lock.screens,1);
 m.reset(1,true);m.step([{pass:true},{}]);assert.equal(m.units[0],star);
 assert.equal(m.human(m.owner),false);assert.ok(star.defending);
});
test("Bench restrictions keep the hero active until a sixth foul and never pass human control to a reserve",()=>{
 const m=game(createPro({role:0})),q=locked(m);q.energy=.2;
 assert.notEqual(restSlot(m,0),q.index);
 assert.equal(exchange(m,0,q.index,onBench(m,0)[0].uid),"invalid");
 q.stats.pf=6;foulOuts(m);syncLock(m);assert.ok(m.lock.sidelined);assert.ok(q.disqualified);
 assert.ok(!m.all.some(p=>m.human(p)));assert.notEqual(m.units[0],q);
 for(let i=0;i<180;i++)m.step([{pass:true,shoot:true},{}]);
 assert.equal(m.all.some(p=>m.human(p)),false);
});
test("Career tape seeks reproduce a full seeded game including overtime, player lock and goals",()=>{
 const p=createPro({role:7,seed:41}),m=game(p),f=fixture(p),tape=new MatchTape(m),frames=[];
 for(let i=1;i<=40000&&m.phase!=="final";i++){
    tape.advance(m,[{pass:i%80===0,shoot:i%72<=37},{}]);
    assert.equal(m.units[0].uid,f.uid);
    if(i%997===0)frames.push([i,snap(m)]);
    m.drain();
 }
 assert.equal(m.phase,"final");assert.ok(m.period>=4);assert.equal(tape.periods.length,m.period);
 for(const [at,live] of frames.reverse()){
    const frame=tape.read(at);assert.equal(frame.units[0].uid,f.uid);
    assert.deepEqual(frame.score,live.score);assert.deepEqual(frame.ball,live.ball);
    assert.deepEqual(frame.all[2],live.all[2]);
 }
 assert.deepEqual(tape.read(0).score,[0,0]);
 assert.ok(settle(p,m));assert.ok(validPro(JSON.parse(JSON.stringify(p))));
});
test("A career camera frames the ball, face and name at opposite corners even on portrait screens",()=>{
 const cam=new PerspectiveCamera(35,1,.01,150),p={vx:4,height:2.2},aim=new Vector3(),eye=new Vector3();
 for(const aspect of [21/9,16/9,4/3,.5625])for(const x of [-14,-4,5,14])for(const z of [-7,4,7])
 for(const ax of [-13,8,13])for(const az of [-7,6])for(const ay of [.1,4.5]){
   const b={x:ax,z:az,y:ay};
   p.x=x;p.z=z;cam.aspect=aspect;cam.updateProjectionMatrix();
   proCamera(eye,aim,aspect,1,p,b);
   assert.ok(fitSubjects(eye,aim,35,aspect,p,b)<1e-6);
   cam.position.copy(eye);cam.lookAt(aim);cam.updateMatrixWorld();
   for(const v of [new Vector3(p.x,0,p.z+.68),new Vector3(p.x,p.height+1,p.z),new Vector3(b.x,b.y,b.z)]){
     v.project(cam);assert.ok(Math.abs(v.x)<=.88&&Math.abs(v.y)<=.9&&Math.abs(v.z)<1);
   }
 }
});