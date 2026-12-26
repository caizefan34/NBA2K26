import {randomStream,clamp} from "./clubs.js";
import {DT,Match} from "./simulation.js";
import {sample,snap} from "./replay.js";

// Keep the complete match as an input log with seekable simulation checkpoints.
// All GPU resources, events and long-running box/shot logs stay out of the tape.
// Each snapshot is one graph, including cyclic references between defenders,
// the ball, the owner and the active squad. No pointers into live mutable state.
export const KEY_STEP=Math.round(2.5/DT);
const idle=[{},{}];
const changed=(a,b)=>!a||!b||a.x!==b.x||a.z!==b.z||a.shoot!==b.shoot||a.pass!==b.pass||
 a.move!==b.move||a.screen!==b.screen||a.sprint!==b.sprint||a.direct!==b.direct;
function capture(m){
 const {cfg,random,events,history,transactions,shots,...state}=m;
 // Only the number of previous attempts is read (e.g. rack selection).
 // A live attempt is still present on ball.attempt.
 return {state:structuredClone(state),seed:random.state(),attempts:shots.length,cfg:{...cfg}};
}
function restore(key){
 const game=Object.assign(Object.create(Match.prototype),structuredClone(key.state));
 game.random=randomStream(key.seed);game.cfg={...key.cfg};
 game.shots=new Array(key.attempts);game.events=[];game.history=[];game.transactions=[];
 return game;
}
export class MatchTape{
 constructor(m){
   this.inputs=[];this.keys=[];this.scores=[];this.periods=[{at:0,label:m.label}];
   this.commit(m);
 }
 get length(){return this.inputs.length+1}
 // A detached game supplies the lineup and arena for a stored replay.
 // It must never be advanced by the live game loop or reported as a result.
 stage(){return restore(this.keys[0])}
 // Paused substitutions, coaching and preferences can change the next
 // possession without advancing time. The last edit at a tick wins.
 commit(m){
   const at=this.inputs.length,key={at,...capture(m)};
   if(this.keys.at(-1)?.at===at)this.keys[this.keys.length-1]=key;
   else this.keys.push(key);
   this.forget();
 }
 forget(){this.reader=null;this.cache=null}
 advance(m,commands=idle){
   if(m.phase==="final")return;
   const k=this.keys.at(-1);
   if(k.cfg.players!==m.cfg.players)this.commit(m);
   const prev=this.inputs.at(-1);
   const frame=!m.cfg.players?idle:!prev||changed(prev[0],commands[0])||changed(prev[1],commands[1])?
     [{...commands[0]},{...commands[1]}]:prev;
   this.inputs.push(frame);
   m.step(commands);
   const at=this.inputs.length;
   if(this.periods.at(-1).label!==m.label)this.periods.push({at,label:m.label});
   while(this.scores.length<m.history.length)this.scores.push({at,event:m.history[this.scores.length]});
   if(at-this.keys.at(-1).at>=KEY_STEP||m.phase==="final")this.commit(m);
 }
 keyFor(index){
   let lo=0,hi=this.keys.length;
   while(lo+1<hi){
     const m=(lo+hi)>>1;
     if(this.keys[m].at<=index)lo=m;else hi=m;
   }
   return this.keys[lo];
 }
 read(index){
   const at=clamp(Math.floor(index),0,this.inputs.length);
   const key=this.keyFor(at);
   if(!this.reader||this.reader.at>at||this.reader.key!==key){
     this.reader={at:key.at,game:restore(key),key};
   }
   const r=this.reader;
   while(r.at<at){r.game.step(this.inputs[r.at++]);r.game.events.length=0}
   return snap(r.game);
 }
 sample(index){
   const at=clamp(index,0,this.inputs.length),i=Math.floor(at);
   if(this.cache?.at!==i){
     const a=this.cache?.at===i-1?this.cache.pair[1]:this.read(i);
     this.cache={at:i,pair:[a,i<this.inputs.length?this.read(i+1):a]};
   }
   return sample(this.cache.pair,at-i);
 }
 scoreStart(id){
   const q=this.scores[id];if(!q)return null;
   const start=this.periods.findLast(p=>p.at<=q.at)?.at||0;
   return Math.max(start,q.at-Math.round((q.event.free?2.75:7)/DT),(this.scores[id-1]?.at??-1)+1);
 }
 nearestGoal(index,dir){
   const k=dir>0?this.scores.findIndex((q,i)=>this.scoreStart(i)>index+1):
     this.scores.findLastIndex((q,i)=>this.scoreStart(i)<index-1);
   return k<0?null:this.scoreStart(k);
 }
}
export const videoTime=seconds=>{
 const t=Math.max(0,Math.floor(seconds+1e-6));
 return Math.floor(t/60)+":"+String(t%60).padStart(2,"0");
};
