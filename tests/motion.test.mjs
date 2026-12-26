import {test} from "node:test";
import assert from "node:assert/strict";
import {Match,DT,RIM} from "../src/simulation.js";
import {snap,sample} from "../src/replay.js";
import {ankleTarget,resetPose,locomotion,steer,bounceLift,ballOffset} from "../src/motion.js";

const near=(x,y,e=1e-8)=>assert.ok(Math.abs(x-y)<e,`${x} ≠ ${y}`);
const practice=()=>new Match({practice:true,n:1,seed:33});
function world(p,i){
 const a=ankleTarget(p,i),k=p.height/1.95,s=Math.sin(p.angle),c=Math.cos(p.angle);
 return {x:p.x+(c*a.x+s*a.z)*k,z:p.z+(c*a.z-s*a.x)*k,y:a.y,yaw:p.angle+a.yaw,down:a.grounded};
}
test("stance locks the shoe to the floor through starts, stops and defensive slides",()=>{
 let checks=0,walk=0;
 for(const kind of ["sprint","brake","cut","slide"]){
   const m=practice(),p=m.owner;
   p.x=-8;resetPose(p);
   let last=[null,null],flight=0,longest=0;
   for(let tick=0;tick<142;tick++){
     const side=Math.floor(tick/22)%2?-1:1;
     if(kind==="slide"){
       p.defending=true;p.z+=side*.053;
       p.x+=Math.cos(tick/26)*.014;p.facing=Math.PI/2+side*.16;
       steer(p,DT);locomotion(p,null,m.ball,DT);
     }else{
       const input=kind==="cut"?{x:.44,z:side,sprint:true,move:tick%66===0}
         :{x:kind==="brake"&&Math.floor(tick/37)%2?0:1,sprint:true};
       m.step([input,{}]);
     }
     const feet=[world(p,0),world(p,1)];
     flight=feet.some(v=>v.down)?0:flight+1;longest=Math.max(longest,flight);
     for(const [i,f] of feet.entries()){
       assert.ok([f.x,f.z,f.y,f.yaw].every(Number.isFinite));
       assert.ok(f.y>=.1039&&f.y<.606);
       if(f.down){
         near(f.y,.104);
         if(last[i]?.down){
           near(f.x,last[i].x);near(f.z,last[i].z);
           near(Math.cos(f.yaw),Math.cos(last[i].yaw));checks++;
         }else walk++;
       }
     }
     last=feet;
   }
   if(kind==="sprint"||kind==="brake")assert.ok(longest<=6,kind+" flight "+longest);
 }
 assert.ok(checks>230&&walk>27);
});
test("the short turn across pi is damped, an idle player stays planted",()=>{
 const m=practice(),p=m.owner;
 p.angle=3.12;p.facing=-3.11;resetPose(p);
 const feet=[world(p,0),world(p,1)];
 for(let j=0;j<105;j++){steer(p,DT);locomotion(p,p,m.ball,DT)}
 near(Math.sin(p.angle),Math.sin(p.facing),.00001);
 for(let i=0;i<2;i++){near(world(p,i).x,feet[i].x);near(world(p,i).z,feet[i].z)}
 assert.ok(p.angle>Math.PI);
});
test("replay interpolates feet in world coordinates without mutating earlier poses",()=>{
 const m=practice(),p=m.owner,frames=[];
 for(let j=0;j<45;j++){m.step([{x:1,sprint:true},{}]);frames.push(snap(m))}
 const saved=JSON.stringify(frames);
 let planted=0;
 for(let i=0;i<frames.length-1;i++){
   const mid=sample(frames,i+.4).all[0];
   for(let j=0;j<2;j++)if(world(mid,j).down){
     const foot=world(frames[i].all[0],j),target=world(mid,j);
     near(target.x,foot.x);near(target.z,foot.z);planted++;
   }
 }
 for(let j=0;j<50;j++)m.step([{move:j===0,z:1},{}]);
 assert.ok(planted>=14);assert.equal(JSON.stringify(frames),saved);
 assert.ok(!frames[3].all[0].pose.feet[0].swing);
});
test("a crossover, behind-the-back and retreat each have one low bounce and swap hands",()=>{
 near(bounceLift({bounce:Math.PI*.25}),.75);
 near(bounceLift({bounce:Math.PI*.5}),0);
 for(const [kind,action] of [["cross",{z:1}],["behind",{x:.72,sprint:true}],["retreat",{x:-1}]]){
   const m=practice(),p=m.owner,hand=p.hand,start=p.x;
   m.drain();
   let lowest=3,z=0,delta=0;
   for(let i=0;i<26;i++){
     const before={...m.ball};
     m.step([{...action,move:i===0},{}]);
     if(!i)assert.equal(p.dribbleMove,kind);
     if(m.ball.y<lowest){lowest=m.ball.y;z=ballOffset(p,m.ball).z}
     delta=Math.max(delta,Math.hypot(m.ball.x-before.x,m.ball.y-before.y,m.ball.z-before.z));
   }
   assert.equal(p.hand,-hand);
   assert.equal(m.drain().filter(e=>e.type==="bounce").length,1);
   assert.ok(lowest>=.126&&lowest<.153,kind+" "+lowest);
   assert.ok(kind==="behind"?z<-.29:z>.36);
   if(kind==="retreat")assert.ok(p.x<start-1);
   assert.ok(delta<.33,kind+" ball path "+delta);
 }
});
test("the ball rises from the current dribble and leaves the wrist at the sampled release",()=>{
 for(const count of [9,19,40]){
   const m=practice(),p=m.owner;
   for(let i=0;i<15;i++)m.step();
   const low=m.ball.y;assert.ok(low<.26);
   m.step([{shoot:true},{}]);
   assert.ok(m.ball.y-low<.13);
   for(let i=1;i<count;i++)m.step([{shoot:true},{}]);
   const {x,y,z}=m.ball;m.step();
   assert.equal(m.ball.type,"shot");
   near(x,m.ball.source.x);near(y,m.ball.source.y);near(z,m.ball.source.z);
   assert.ok(m.ball.y>y);
 }
});
test("a high rebound starts at the catch and is brought to the chest before the dribble",()=>{
 const m=practice(),p=m.owner;
 Object.assign(m.ball,{type:"loose",x:p.x+.37,z:p.z+.11,y:2.39,rebound:true});
 m.owner=null;m.control(p);
 near(m.ball.y,2.39);near(m.ball.x,p.x+.37);
 for(let i=0;i<10;i++)m.step();
 assert.ok(m.ball.y<1.46&&m.ball.y>1.14);
 for(let i=0;i<12;i++)m.step();
 assert.equal(p.pickup,null);assert.ok(m.ball.y>.85);
});

test("a sub-frame between hold and release cannot collapse the jumping pose or spin the ball backwards",()=>{
 const m=practice();
 for(let i=0;i<40;i++)m.step([{shoot:true},{}]);
 const a=snap(m);m.step();const b=snap(m);
 assert.equal(b.ball.type,"shot");
 for(const t of [.125,.25,.45,.9,.999]){
   const frame=sample([a,b],t);
   assert.ok(frame.all[0].charging);near(frame.all[0].charge,a.all[0].charge);
   assert.ok(Math.abs(frame.ball.spin-a.ball.spin)<.22);
 }
 const after=sample([a,b],1);assert.equal(after.all[0].charging,false);
 assert.ok(after.all[0].follow>0);
});


test("rim finishes protect the ball on the outside, or both hands for a close power finish",()=>{
 for(const team of [0,1])for(const side of [-1,1])for(const kind of ["power","layup","dunk"]){
   const m=new Match({n:5,players:2,seed:31});
   m.reset(team,true);
   const p=m.owner,dir=team?-1:1,z=side*(kind==="power"?.58:.95);
   const hoop=dir*RIM;
   Object.assign(p,{x:hoop-dir*(kind==="power"?.8:1.31),z,height:kind==="power"?2.1:1.95,
       role:kind==="power"?4:0,finish:kind==="layup"?59:91,drive:0,angle:dir*Math.PI/2});
   for(const q of m.all)if(q!==p){q.x=0;q.z=(q.id-4)*1.15}
   m.ballPosition();m.beginShot(p,true);
   assert.equal(p.finishSide,-side*dir);
   assert.equal(p.gather.dunk,kind!=="layup");assert.equal(p.twoHand,kind==="power");
   for(let i=0;i<36&&p.gather;i++)m.step();
   assert.equal(m.ball.type,"shot");
   const pos=ballOffset(p,m.ball.source);
   if(kind==="power")near(pos.x,0,.035);
   else assert.equal(Math.sign(pos.x),p.finishSide);
   assert.equal(snap(m).all[p.id].finishSide,p.finishSide);
   assert.ok(m.ball.source.y>2.46&&m.ball.source.y<=3.27);
 }
});