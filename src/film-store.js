import {MatchTape,KEY_STEP} from "./tape.js";
import {CLUB} from "./clubs.js";

export const slots=[0,1,2];
const block=3600; // a minute of 60 Hz inputs and all snapshots within it
const version=1;
const limit=Number.MAX_SAFE_INTEGER;
const validStep=n=>Number.isSafeInteger(n)&&n>=0&&n<=limit;
const error=()=>new Error("录像数据不完整或与当前版本不兼容。");
function open(){
 return new Promise((resolve,reject)=>{
   let cancelled=false;
   const request=indexedDB.open("Courtline27-Replays",1);
   request.onupgradeneeded=()=>{
     const db=request.result;
     db.createObjectStore("index",{keyPath:"slot"});
     db.createObjectStore("blocks");
   };
   request.onblocked=()=>{cancelled=true;reject(new Error("录像库正在被其他窗口使用。"))};
   request.onerror=()=>reject(request.error);
   request.onsuccess=()=>{
     const db=request.result;
     if(cancelled)return db.close();
     db.onversionchange=()=>db.close();resolve(db);
   };
 });
}
async function access(write,run){
 const db=await open();
 try{
    return await new Promise((resolve,reject)=>{
       const tx=db.transaction(["index","blocks"],write?"readwrite":"readonly");
       let result,failure;
       const finish=data=>{result=data};
       const fail=why=>{failure=why;tx.abort()};
       tx.onabort=()=>reject(failure||tx.error||error());tx.oncomplete=()=>resolve(result);
       try{run(tx.objectStore("index"),tx.objectStore("blocks"),finish,fail)}catch(e){fail(e)}
    });
 }finally{db.close()}
}
const range=slot=>IDBKeyRange.bound([slot,0],[slot,limit]);
const names=c=>c.challenge?"三分挑战":c.practice?"自由训练":c.career?"球员生涯":c.rosterSheets?"战术板":
  c.broadcast==="coach"?"临场执教":c.broadcast==="watch"?"电脑对战":c.players===2?"双人比赛":"快速比赛";
export function summary(m,settings,slot){
 const c=m.cfg;
 return {slot,version,saved:Date.now(),clubs:c.clubs.map(t=>t.id),score:[...m.score],source:names(c),period:m.label,
   side:c.homeSide||0,practice:!!c.practice,roster:!!c.rosterSheets,final:m.phase==="final",arena:settings.arena};
}
export function filmMeta(row){
 return row&&slots.includes(row.slot)&&row.version===version&&Number.isSafeInteger(row.saved)&&
  validStep(row.ticks)&&row.ticks>=3&&row.blocks===Math.ceil(row.ticks/block)&&
  Array.isArray(row.clubs)&&row.clubs.length===2&&row.clubs.every(id=>Object.hasOwn(CLUB,id))&&
  Array.isArray(row.score)&&row.score.length===2&&row.score.every(validStep)&&[0,1].includes(row.side)&&
  Number.isInteger(row.goals)&&row.goals>=0&&["main","night","gym"].includes(row.arena);
}
export function listFilms(){
 return access(false,(index,clips,finish)=>{
   const request=index.getAll();
   request.onsuccess=()=>finish(slots.map(i=>request.result.find(r=>r.slot===i)||null));
 });
}
// IndexedDB structured clone keeps cycles (owner, assignments and ball target)
// and shared references inside each checkpoint. Blocks avoid a huge single
// structured-clone value. Index and all blocks change in one transaction.
export function packFilm(tape,info){
 const ticks=tape.inputs.length;
 const meta={...info,ticks,blocks:Math.ceil(ticks/block),goals:tape.scores.length};
 if(!filmMeta(meta)||!tape.keys.length||tape.keys[0].at!==0)throw error();
 const parts=[];
 let k=0;
 for(let i=0;i<meta.blocks;i++){
   const start=i*block,end=Math.min(start+block,ticks);
   const keys=[];
   while(k<tape.keys.length&&tape.keys[k].at<=end)keys.push(tape.keys[k++]);
   parts.push({start,keys,inputs:tape.inputs.slice(start,end)});
 }
 if(k!==tape.keys.length)throw error();
 parts[0].scores=tape.scores;parts[0].periods=tape.periods;
 return {meta,parts};
}
export function unpackFilm(meta,parts){
 if(!filmMeta(meta)||parts?.length!==meta.blocks)throw error();
 const tape=Object.create(MatchTape.prototype);
 tape.inputs=[];tape.keys=[];
 let last=-1;
 for(const chunk of parts){
   if(chunk?.start!==tape.inputs.length||chunk.inputs?.length!==Math.min(block,meta.ticks-chunk.start)||!Array.isArray(chunk.keys))
     throw error();
   tape.inputs.push(...chunk.inputs);
   for(const key of chunk.keys){
      if(!validStep(key?.at)||key.at<=last||key.at>tape.inputs.length||key.at-last>KEY_STEP||!key.state||!key.cfg||
        !Array.isArray(key.state.all)||key.cfg.clubs?.some((c,i)=>c.id!==meta.clubs[i])||!Number.isFinite(key.seed))throw error();
      tape.keys.push(key);last=key.at;
   }
 }
 const {scores,periods}=parts[0];
 if(tape.inputs.length!==meta.ticks||meta.ticks-last>KEY_STEP||tape.keys[0]?.at!==0||!Array.isArray(scores)||scores.length!==meta.goals||
   !Array.isArray(periods)||periods[0]?.at!==0||[...scores,...periods].some(q=>!validStep(q.at)||q.at>meta.ticks))throw error();
 Object.assign(tape,{periods,scores});tape.forget();
 return tape;
}
const conflict=()=>new Error("另一个窗口更新了录像，请重新打开录像室。");
function update(slot,expected,record){
 if(!slots.includes(slot))throw error();
 return access(true,(index,clips,finish,fail)=>{
   const request=index.get(slot);
   request.onsuccess=()=>{
     try{
       if((request.result?.saved??null)!==(expected??null))return fail(conflict());
       clips.delete(range(slot));
       if(record){
         record.parts.forEach((part,i)=>clips.put(part,[slot,i]));index.put(record.meta);
       }else index.delete(slot);
       finish(record?.meta??null);
     }catch(e){fail(e)}
   };
 });
}
export const saveFilm=(tape,meta,expected)=>update(meta.slot,expected,packFilm(tape,meta));
export const deleteFilm=meta=>update(meta.slot,meta.saved,null);
export async function loadFilm(item){
 if(!filmMeta(item))throw error();
 const row=await access(false,(index,clips,finish,fail)=>{
    const request=index.get(item.slot);
    request.onsuccess=()=>{
      const meta=request.result;
      if(!meta||meta.saved!==item.saved)return fail(conflict());
      if(!filmMeta(meta))return fail(error());
      const found=clips.getAll(range(item.slot));
      found.onsuccess=()=>finish({meta,parts:found.result});
    };
 });
 return unpackFilm(row.meta,row.parts);
}