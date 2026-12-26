// Optional real-time end-to-end run. Plays the first side with regular keyboard events.
// Does not alter the clock, score, simulation speed, team control or match state.
import {chromium} from "playwright-core";
import assert from "node:assert/strict";
import {existsSync,mkdirSync} from "node:fs";
import {resolve,join} from "node:path";
import {pathToFileURL} from "node:url";
const executablePath=[process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe","/usr/bin/google-chrome","/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(p=>p&&existsSync(p));
if(!executablePath)throw Error("Set CHROME_PATH");
const browser=await chromium.launch({headless:true,executablePath,args:["--enable-webgl","--enable-unsafe-swiftshader"]});
const capture=process.env.CAPTURE_DIR,baseline=process.env.BASELINE==="1",board=process.env.ROSTER==="1";
if(capture)mkdirSync(capture,{recursive:true});
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}});
 const errors=[];
 p.on("pageerror",e=>{errors.push(String(e));console.error(e)});
 p.on("console",m=>{if(m.type()==="error"){errors.push(m.text());console.error(m.text().slice(0,300))}});
 await p.addInitScript(()=>localStorage.setItem("cl27-settings",JSON.stringify({photos:false,volume:0,quality:1,jumpBall:false})));
 await p.goto(process.env.GAME_URL||pathToFileURL(resolve("index.html")).href);
 const act=id=>p.locator(`[data-do="${id}"]:not([inert] *)`).first().click();
 await act("quick");await act(board?"tip-live":"tip");
 await p.waitForFunction(()=>window.Courtline?.match?.elapsed>0);
 if(baseline){
   await p.keyboard.press("KeyB");
   await p.waitForFunction(()=>Courtline.view.settings.camera==="baseline");
   console.log("Playing with the baseline camera and screen-relative movement");
 }
 // Exercise the real pause key, a timeout and a substitution, keeping the
 // clock, roster and stats under control of the game.
 await p.keyboard.press("KeyT");await p.waitForFunction(()=>Courtline.modal==="rotation");
 const freeze=await p.evaluate(()=>Courtline.match.time);
 await act("rot-time");await act("rot-out:2");
 const id=await p.evaluate(()=>Courtline.subState.uid);
 await act("rot-in:"+encodeURIComponent(id));await act("rot-confirm");
 const verified=await p.evaluate(()=>{const m=Courtline.match;return [m.time,m.timeouts[0],m.teams[0][2].uid,m.transactions.length]});
 assert.deepEqual(verified,[freeze,2,id,2]);console.log("Substitution",id,"verified at",freeze);
 if(capture)await p.screenshot({path:join(capture,"change.png")});
 await p.keyboard.press("KeyT");await p.waitForFunction(()=>!Courtline.paused);
 let last=0,printed=0,hits=0,held=new Set();
 const start=Date.now();
 const update=async keys=>{
  for(const k of held)if(!keys.includes(k))await p.keyboard.up(k);
  for(const k of keys)if(!held.has(k)){await p.keyboard.down(k);hits++}
  held=new Set(keys);
 };
 while(Date.now()-start<540000){
  const s=await p.evaluate(()=>{
    const a=window.Courtline,m=a.match,p=m.units[0],o=m.owner;
    return {phase:m.phase,period:m.period,time:m.time,elapsed:m.elapsed,score:m.score,shot:m.shots.length,
      x:p.x,z:p.z,owner:p===o,defending:m.poss===1,
      guard:!!o&&Math.hypot(o.x-p.x,o.z-p.z)<1.2,opponentShot:o?.charging,charge:p.charge,green:p.window?.optimal,
      goal:Math.hypot(p.x-41.75*.3048,p.z),posTime:m.posTime,paused:a.paused,modal:a.modal};
  });
  if(errors.length)throw Error(errors[0]);
  if(s.phase==="final")break;
  assert.equal(s.paused,false);
  const keys=[];
  if(s.owner){
   if(s.phase==="free"||s.x>=5.05||s.goal<7.7||s.posTime>4.4||s.charge>0){
    if(s.charge<(s.green||.65)-.024)keys.push("Space");
   }else if(s.phase==="live"){
    keys.push(baseline?"KeyW":"KeyD","ShiftLeft");
    if(Math.abs(s.z)>1.55)keys.push(baseline?(s.z<0?"KeyD":"KeyA"):(s.z<0?"KeyS":"KeyW"));
   }
  }else if(s.defending&&s.phase==="live"){
    keys.push("KeyL");if(s.opponentShot&&s.guard)keys.push("Space");
    else if(s.guard&&s.elapsed-last>2){keys.push("KeyK");last=s.elapsed}
  }
  await update(keys);
  if(s.period!==printed){
    printed=s.period;
    console.log("Quarter",printed,"seconds",s.elapsed.toFixed(1),"score",s.score);
    if(capture)await p.screenshot({path:join(capture,"q"+printed+".png")});
  }
  await p.waitForTimeout(24);
 }
 await update([]);
 await p.waitForFunction(()=>window.Courtline.modal==="results",null,{timeout:12000});
 const result=await p.evaluate(()=>{
  const a=window.Courtline,m=a.match;
  return {phase:m.phase,score:m.score,elapsed:m.elapsed,stats:[m.summary(0),m.summary(1)],quarters:m.splits.map(s=>s.pts),
    events:m.history.length,clips:a.highlights.list.length,record:a.record,gl:a.view.renderer.info.memory,
    played:m.squads.map(list=>list.filter(p=>p.played).length),substitutions:m.transactions.filter(r=>!r.pause).length,
    seconds:m.squads.map(list=>list.reduce((sum,p)=>sum+p.seconds,0))};
 });
 console.log("FINAL",JSON.stringify(result),"key downs",hits,"seconds",(Date.now()-start)/1000);
 assert.equal(result.phase,"final");assert.ok(result.quarters.length>=4);
 assert.notEqual(result.score[0],result.score[1]);
 assert.ok(result.elapsed>=240);assert.equal(result.record.games,1);
 assert.ok(result.played[0]>=6);assert.ok(result.substitutions>0);
 for(const value of result.seconds)assert.ok(Math.abs(value-(240+30*(result.quarters.length-4))*5)<.001);
 for(let t=0;t<2;t++){
   const s=result.stats[t];
   assert.equal(s.pts,result.score[t]);
   assert.equal(2*s.fgm+s.tpm+s.ftm,s.pts);
   assert.equal(result.quarters.reduce((sum,q)=>sum+q[t],0),s.pts);
 }
 if(capture)await p.screenshot({path:join(capture,"final.png")});
 await act("result:chart");await act("result:runs");
 assert.ok(result.clips>0&&result.clips<=6);
 assert.equal(await p.locator(".clip-link").count(),result.events);
 assert.equal(await p.locator(".clip-link:not(.full-goal)").count(),result.clips);
 if(capture)await p.screenshot({path:join(capture,"reel.png")});
 await p.locator(".clip-link:not(.full-goal)").first().click();
 await p.waitForFunction(()=>!!Courtline.replay?.clip);
 await p.evaluate(()=>Courtline.replayAction("seek",Courtline.replay.clip.jump));
 await p.waitForFunction(()=>!Courtline.replay.dirty);
 if(capture)await p.screenshot({path:join(capture,"feature.png")});
 await act("stop-replay");
 await act("replay");await p.waitForFunction(()=>Courtline.replay?.timeline);
 assert.ok(await p.evaluate(()=>Courtline.replay.end>14400));
 await p.keyboard.press("Home");await p.waitForFunction(()=>Courtline.replay.at===0&&!Courtline.replay.dirty);
 assert.deepEqual(await p.evaluate(()=>Courtline.replay.frame.score),[0,0]);
 await act("playback:chapter:2");await p.waitForFunction(()=>!Courtline.replay.dirty);
 assert.equal(await p.evaluate(()=>Courtline.replay.frame.label),"Q3");
 await act("playback:skip10");await p.waitForFunction(()=>!Courtline.replay.dirty);
 if(capture)await p.screenshot({path:join(capture,"quarter-replay.png")});
 await p.keyboard.press("End");await p.waitForFunction(()=>!Courtline.replay.dirty);
 assert.deepEqual(await p.evaluate(()=>Courtline.replay.frame.score),result.score);
 await act("stop-replay");
 assert.equal(await p.evaluate(()=>window.Courtline.record.games),1);
 await act("confirm-leave");await act("back");
 assert.equal(await p.evaluate(()=>window.Courtline.page),"home");
 assert.deepEqual(errors,[]);
 console.log("Full match OK");
}finally{await browser.close()}