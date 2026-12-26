// Two independent browser processes, one fresh local test profile.
import assert from "node:assert/strict";
import {chromium} from "playwright-core";
import {existsSync,mkdirSync,mkdtempSync,rmSync,realpathSync} from "node:fs";
import {resolve,dirname,basename} from "node:path";
import {tmpdir} from "node:os";
import {pathToFileURL} from "node:url";
const executablePath=[process.env.CHROME_PATH,"C:/Program Files/Google/Chrome/Application/chrome.exe",
 "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe","/usr/bin/google-chrome","/usr/bin/chromium",
 "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(f=>f&&existsSync(f));
if(!executablePath)throw Error("Set CHROME_PATH to your browser");
const url=process.env.GAME_URL||pathToFileURL(resolve("index.html")).href;
const dest=process.env.CAPTURE_DIR;
const full=process.env.LONG_GAME==="1";
if(dest)mkdirSync(dest,{recursive:true});
const root=realpathSync(dest||tmpdir());
const profile=mkdtempSync(resolve(root,"courtline-film-test-"));
const faults=[];
let browser,p;
async function start(){
  browser=await chromium.launchPersistentContext(profile,{executablePath,headless:true,args:["--enable-webgl","--enable-unsafe-swiftshader"],
    viewport:{width:1600,height:900}});
  p=browser.pages()[0];
  p.on("pageerror",e=>faults.push(e.message));
  p.on("console",m=>{if(m.type()==="error")faults.push(m.text().slice(0,365))});
  p.on("request",r=>{if(/^https?:/.test(r.url())&&!url.startsWith("http"))faults.push(r.url().slice(0,80))});
  p.setDefaultTimeout(46000);
  await p.addInitScript(()=>{
    localStorage.setItem("cl27-settings",JSON.stringify({photos:false,volume:0,quality:1,opening:false,level:1}));
  });
  await p.goto(url);await p.waitForFunction(()=>window.Courtline?.page==="home");
}
const shot=async name=>{if(dest)await p.screenshot({path:resolve(dest,name+".png")})};
const run=fn=>p.evaluate(fn),wait=expr=>p.waitForFunction(expr);
const act=id=>p.locator('[data-do="'+id+'"]:not([inert] *)').first().click();
const key=k=>p.keyboard.press(k);
const modal=async id=>{
 await p.waitForFunction(name=>[name,"film-error"].includes(Courtline.modal),id);
 const current=await run(()=>Courtline.modal);
 if(current!==id)throw Error(await p.locator("#overlay").innerText());
};
async function fit(...selectors){
 for(const [width,height] of [[1920,1080],[1366,768],[1024,768],[960,640],[844,390],[740,560],[390,844],[320,640]]){
   await p.setViewportSize({width,height});
   const bad=await p.evaluate(list=>list.flatMap(sel=>[...document.querySelectorAll(sel)].flatMap(el=>{
      const r=el.getBoundingClientRect();if(!r.width||!r.height)return [];
      return r.x< -2||r.right>innerWidth+2||el.scrollWidth>el.clientWidth+3?
        [[sel,innerWidth,r.x,r.right,el.scrollWidth,el.clientWidth]]:[];
   })),selectors);
   assert.deepEqual(bad,[]);
 }
 await p.setViewportSize({width:1600,height:900});
}
try{
 await start();
 await act("films");await modal("film-room");assert.equal(await p.locator(".film-card.empty").count(),3);
 await act("film-back");await act("quick");await act("playstyle:3");
 await p.evaluate(n=>Courtline.setup.period=n,full?720:60);
 await act("tip");await wait("Courtline.match?.elapsed>.2");
 const game=await run(()=>{
   const a=Courtline; a.loop=()=>{};
   const m=a.match=new a.match.constructor({...a.match.cfg,seed:5573});
   a.ready=0;a.acc=0;a.tape=new a.tape.constructor(m);a.tick(2);
   // Advance a full game with the production CPU opponents, checking controls
   // and rendering on the selected frames, not recording a screen video.
   const start=performance.now();
   while(m.phase!=="final"&&a.tape.length<300000){a.tape.advance(m);m.drain()}
   if(m.phase!=="final")throw Error("game did not finish");
   a.finish();
   const numbers=[0,149,150,2407,3599,3600,3601,a.tape.length-2,a.tape.length-1];
   for(const item of a.tape.periods)numbers.push(item.at);
   const checks=numbers.map(at=>{const f=a.tape.read(at);return [at,f.ball.x,f.ball.y,f.ball.z,f.label,f.score,f.units.map(q=>q.uid),f.lineupVersion]});
   return {ticks:a.tape.length-1,seconds:m.elapsed,quarters:a.tape.periods.length,goals:a.tape.scores.length,score:m.score,changes:m.transactions.length,
       simMs:Math.round(performance.now()-start),checks};
 });
 console.log("PASS CPU game",JSON.stringify({...game,checks:game.checks.length}));
 await modal("results");await act("film-save");await modal("film-room");await act("film-store:0");await modal("film-saved");await act("film-back");
 await modal("results");await act("replay");await run(()=>{Courtline.replay.seek(93);Courtline.tick(0)});
 await key("i");await run(()=>Courtline.replay.seek(187));await key("o");
 await run(()=>Courtline.tick(1.9));
 assert.ok(await run(()=>Courtline.replay.at>=93&&Courtline.replay.at<187&&Courtline.replay.repeat));
 await key("F2");await modal("film-room");await act("film-store:1");await modal("film-saved");
 await act("film-back");assert.ok(await run(()=>Courtline.replay.repeat));
 await key("Delete");assert.ok(await run(()=>!Courtline.replay.repeat));
 await key("Escape");await modal("results");await act("confirm-leave");await key("Escape");
 await wait("Courtline.page==='home'");
 const usage=await run(async()=>navigator.storage?.estimate?Math.round((await navigator.storage.estimate()).usage/1048576):null);
 console.log("PASS full and marked replay copies across slots. Browser reports MB",usage);
 await browser.close();browser=null;
 await start();await key("F2");await modal("film-room");await shot("library");await fit(".film-shelf",".film-cards",".film-card","[data-do^=film-open]");
 assert.equal(await p.locator(".film-card.empty").count(),1);
 await act("film-delete:0");await modal("film-confirm");await key("Escape");await modal("film-room");
 await act("film-open:0");await wait("Courtline.replay?.at>6||Courtline.modal==='film-error'");
 if(await run(()=>Courtline.modal==="film-error"))throw Error(await p.locator("#overlay").innerText());
 assert.deepEqual(await p.evaluate(indices=>indices.map(at=>{
    const f=Courtline.tape.read(at);return [at,f.ball.x,f.ball.y,f.ball.z,f.label,f.score,f.units.map(q=>q.uid),f.lineupVersion];
 }),game.checks.map(a=>a[0])),game.checks);
 await key("End");await wait("!Courtline.replay.dirty");
 assert.deepEqual(await run(()=>Courtline.replay.frame.score),game.score);
 await key("Home");await wait("!Courtline.replay.dirty");
 assert.deepEqual(await run(()=>Courtline.replay.frame.score),[0,0]);
 await key("x");await key("i");await key("BracketRight");await key("o");await key("ArrowDown");await key("Space");
 await fit(".replay-hud > header",".film-dock",".film-chapters",".replay-time",".loop-tools");
 await key("L");await key("c");await shot("playback");
 await key("Escape");await modal("film-room");await act("film-open:1");await wait("!!Courtline.replay");
 assert.deepEqual(await run(()=>[Courtline.replay.inPoint,Courtline.replay.outPoint,Courtline.replay.repeat]),[93,187,true]);
 await act("stop-replay");await modal("film-room");
 await act("film-delete:1");await act("film-confirm");await modal("film-room");
 assert.equal(await p.locator(".film-card.empty").count(),2);
 await act("film-back");assert.equal(await run(()=>Courtline.record.games),0);
 console.log("PASS process restart, block boundaries, score, period, lineup, goal jump, loop, delete and eight sizes");
 await act("quick");
 await act("playstyle:0");await act("tip-live");await wait("Courtline.match?.elapsed>1");
 await key("F2");await modal("film-room");await act("film-store:0");await modal("film-confirm");await act("film-back");await modal("film-room");
 await act("film-store:0");await act("film-confirm");await modal("film-saved");await act("film-back");await modal("pause");
 await act("leave");await act("confirm-leave");await key("Escape");await key("F2");await modal("film-room");
 await act("film-open:0");await wait("!!Courtline.replay");assert.ok(await run(()=>!!Courtline.view.diagram&&!Courtline.view.athletes));
 await key("Escape");await modal("film-room");await key("Escape");
 assert.deepEqual(faults,[]);
 console.log("PASS protected overwrite, saving during play, roster board playback and exit to lobby");
}finally{
 if(browser)await browser.close();
 if(dirname(profile)===root&&basename(profile).startsWith("courtline-film-test-")&&realpathSync(profile)===profile)
   rmSync(profile,{recursive:true,force:false,maxRetries:4,retryDelay:250});
}