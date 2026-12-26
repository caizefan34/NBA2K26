import {test} from "node:test";
import assert from "node:assert/strict";
import {Match,DT,RIM} from "../src/simulation.js";
import {takeSteps,gatherPoint} from "../src/finishing.js";
import {elevation,reboundValue} from "../src/boards.js";
import {instruct,readPlay} from "../src/strategy.js";
import {visiblePossession} from "../src/handling.js";
import {clearance} from "../src/lens.js";
import {snap,sample} from "../src/replay.js";

test("A change of direction has a loading phase and finite acceleration on release",()=>{
  for(const move of [{z:1},{x:-1},{z:1,sprint:true}]){
    const m=new Match({practice:true,n:1,seed:33}),p=m.owner;
    const v=[];
    for(let i=0;i<34;i++){
      const {vx,vz}=p;
      m.step([{...move,move:i===0},{}]);v.push(Math.hypot(p.vx,p.vz));
      assert.ok(Math.hypot(p.vx-vx,p.vz-vz)<=DT*53+1e-6);
    }
    assert.ok(v[0]<.22&&v[3]<1&&v[10]>3&&v[19]>4);
  }
});
test("At all dribble heights the pass winds from the live ball and releases from one fixed point",()=>{
 for(let i=0;i<30;i++){
   const m=new Match({seed:333+i});
   const p=m.owner,to=m.teams[0][1];for(const d of m.teams[1])d.x=-11;
   for(let j=0;j<i;j++)m.step();
   const before=visiblePossession(m).ball;
   m.step([{direct:2},{}]);
   const b=visiblePossession(m).ball;
   assert.ok(Math.hypot(before.x-b.x,before.y-b.y,before.z-b.z)<.11);
   assert.equal(m.owner,null);let origin;
   let prev;
   for(let j=0;j<75&&!m.owner;j++){
     prev=snap(m);
     m.step();
     if(m.ball.launch){
       origin??={...m.ball.launch};
       assert.deepEqual(m.ball.launch,origin);
     }
   }
   assert.ok(origin);assert.equal(m.owner,to);assert.equal(m.lastPass.from,p);
   const caught=snap(m);
   for(const t of [.25,.5,.75]){
     const mid=visiblePossession(sample([prev,caught],t)).ball;
     const hands=visiblePossession(caught).ball;
     for(const key of ["x","y","z"]){
       assert.ok(Math.abs(mid[key]-((1-t)*prev.ball[key]+t*hands[key]))<1e-7);
     }
   }
 }
});
test("Directional screens, help and focus have actual targets and do not change the other team's settings",()=>{
 const m=new Match({seed:7,liveBench:true});
 m.step([{screen:true,z:-1},{}]);assert.equal(m.pickPlay.side,-1);
 assert.ok(!instruct(m,0,"focus","unknown"));
 const q=m.teams[0][2];assert.ok(instruct(m,0,"focus",q.uid));
 assert.ok(instruct(m,0,"offense","drive"));assert.ok(instruct(m,1,"defense","trap"));
 assert.equal(m.plans[0].defense,"switch");assert.equal(m.plans[1].offense,"flow");
 m.owner.x=RIM-2.2;m.assignDefense();readPlay(m);
 assert.equal(m.route.target,q.uid);assert.equal(m.route.kind,"drive");
 assert.ok(m.teams[1].some(p=>p.uid===m.route.help&&p.mark!==m.owner));
});
test("Opposite wings have mirrored two-step finishes, and only the floater uses a long soft release",()=>{
 for(const side of [-1,1])for(const kind of ["euro","floater","dunk","layup"]){
    const m=new Match({n:1,practice:true,seed:1}),p=m.owner;
    p.x=RIM-({euro:3.2,floater:3.9,dunk:1.9,layup:2.3})[kind];p.z=0;
    p.height=1.98;p.vx=4.8;p.finish=91;m.ballPosition();
    const g=takeSteps(p,.2,kind==="euro"?side:0,true);
    assert.equal(g.move,kind);
    if(kind==="euro"){
      assert.ok(gatherPoint(g,.25).z*side<-.23);
      assert.ok(gatherPoint(g,.76).z*side>.59);
      assert.equal(g.hand,-side);
    }
    m.step([{sprint:true,shoot:true,z:kind==="euro"?side:0},{}]);
    assert.equal(p.gather.move,kind);
    const first=snap(m).all[0];
    for(let i=0;i<60&&p.gather;i++){
      const {x,z}=p;m.step();
      assert.ok(Math.hypot(x-p.x,z-p.z)<.174);
    }
    assert.equal(first.gather.timer,DT);
    assert.equal(m.ball.type,"shot");assert.equal(m.ball.dunk,kind==="dunk");
    if(kind==="floater")assert.ok(m.ball.duration>1);
    assert.equal(snap(m).all[0].finishMove,kind);
 }
});
test("The timed jump must reach the descending ball and cannot stretch through a box out",()=>{
 const m=new Match(),p=m.owner;const b={x:p.x,z:p.z,y:p.height+.66,t:.29};
 p.jump=.59;assert.equal(elevation(p),0);assert.equal(reboundValue(m,p,b),-Infinity);
 p.jump=.295;assert.equal(elevation(p),1);assert.ok(Number.isFinite(reboundValue(m,p,b)));
 b.z+=1.12;assert.equal(reboundValue(m,p,b),-Infinity);
});
test("Replay camera clears both backboards without a discontinuous height threshold",()=>{
 for(const side of [-1,1])for(let iz=-100;iz<=100;iz++){
    let prev;
    for(let i=0;i<=360;i++){
       const x=side*(11.7+i*.01),z=iz*.043,h=clearance(x,z);
       if(Math.abs(x)>14.05&&Math.abs(z)<1.54)assert.ok(h>=4.82-1e-6);
       if(prev!==undefined)assert.ok(Math.abs(prev-h)<.038);
       prev=h;
    }
 }
});
