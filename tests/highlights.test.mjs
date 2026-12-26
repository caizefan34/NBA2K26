import test from "node:test";
import assert from "node:assert/strict";
import {Match,DT} from "../src/simulation.js";
import {Highlights,highlightView,MAX_PLAYS} from "../src/highlights.js";
import {Replay,snap,REPLAY_FRAMES} from "../src/replay.js";
import * as T from "three";

function collect(seed,opts={}){
 const m=new Match({players:0,seed,n:5,period:60,...opts});
 const gallery=new Highlights(),frames=[snap(m)];
 const retained=[];
 let seen=0;
 for(let i=0;i<28000&&m.phase!=="final";i++){
   m.step();m.drain();
   frames.push(snap(m));if(frames.length>REPLAY_FRAMES)frames.shift();
   gallery.update(m,frames);
   if(m.history.length!==seen){
     seen=m.history.length;
     assert.ok(gallery.list.length<=MAX_PLAYS);
     if(!m.history.at(-1).free){
       const q=gallery.byId(seen-1);
       assert.ok(q);
       assert.equal(q.frames.at(-1),frames.at(-1));
       assert.equal(q.frames[q.swish].ball.type,"net");assert.ok(q.jump<q.swish);
       retained.push(q);
     }
   }
 }
 assert.equal(m.phase,"final");
 return {m,gallery,retained};
}
test("Best plays contain the exact made shots across quarters and keep only six clips",()=>{
 const {m,gallery,retained}=collect(229);
 assert.ok(retained.length>MAX_PLAYS);assert.equal(gallery.list.length,MAX_PLAYS);
 assert.equal(gallery.list.at(-1),retained.at(-1));
 assert.ok(gallery.list.every(q=>m.history[q.id]===q.event));
 const score=JSON.stringify([m.score,m.history,m.summary(0),m.summary(1)]);
 for(const q of retained){
   assert.ok(q.frames.length<=Math.ceil(4.8/DT));
   assert.ok(q.frames.length>q.swish+1);
   assert.ok(q.frames.every(f=>f.all[q.slot].uid===q.event.uid));
   assert.equal(q.frames[q.jump].ball.type,"shot");
   assert.equal(q.frames[q.jump].ball.fromId,q.slot);
   const r=new Replay(q.frames,true,false);
   r.seek(r.end);assert.deepEqual(r.frame.score,q.event.score);
   r.seek(0);assert.equal(r.frame.score[q.event.team],q.event.score[q.event.team]-q.event.points);
   assert.ok(q.frames.every((f,i)=>i===0||Math.abs(f.elapsed-q.frames[i-1].elapsed-DT)<1e-6));
 }
 assert.equal(JSON.stringify([m.score,m.history,m.summary(0),m.summary(1)]),score);
});
test("Sideline replay keeps the ball framed through the shot and seeks identically",()=>{
 let clips=0,tests=0,misses=0,releaseMisses=0;
 for(const seed of [103,551]){
   const {retained}=collect(seed,{periods:2});
   for(const q of retained){
     clips++;
     for(const aspect of [16/10,16/9,4/3,.62]){
       const cam=new T.PerspectiveCamera(40,aspect,.18,125);
       const solve=n=>{
         const {camera,aim,fov}=highlightView(q,n,aspect);
         assert.ok(fov>=11&&fov<=86);
         cam.fov=fov;cam.position.copy(camera);cam.lookAt(new T.Vector3().copy(aim));
         cam.updateProjectionMatrix();cam.updateMatrixWorld();
         return cam.matrixWorld.toArray();
       };
       const initial=solve(q.jump);
       for(let i=q.jump;i<=q.swish;i++){
         const f=q.frames[i];solve(i);
         const point=new T.Vector3().copy(f.ball).project(cam);
         assert.ok([point.x,point.y,point.z].every(Number.isFinite));
         tests++;
         if(Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))>1){
           misses++;if(i===q.jump||i===q.swish)releaseMisses++;
         }
       }
       assert.deepEqual(solve(q.jump),initial);
     }
   }
 }
 assert.ok(clips>10);assert.equal(releaseMisses,0);
 assert.equal(misses,0,"Offscreen during flight "+misses+" / "+tests);
});
