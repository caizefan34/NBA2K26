// Pro Run with a clean profile. All end-to-end controls run locally.
import assert from "node:assert/strict";
import {chromium} from "playwright-core";
import {existsSync,mkdirSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const executablePath=[process.env.CHROME_PATH,"C:/Program Files/Google/Chrome/Application/chrome.exe",
 "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe","/usr/bin/google-chrome","/usr/bin/chromium",
 "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(f=>f&&existsSync(f));
if(!executablePath)throw Error("Set CHROME_PATH to your browser");
const url=process.env.GAME_URL||pathToFileURL(resolve("index.html")).href;
const browser=await chromium.launch({executablePath,headless:true,args:["--enable-webgl","--enable-unsafe-swiftshader"]});
const faults=[];
const check=(...args)=>console.log("PASS",...args);
try{
 const p=await browser.newPage({viewport:{width:1440,height:810}});
 p.on("pageerror",e=>faults.push(e.message));
 p.on("console",m=>{if(m.type()==="error")faults.push(m.text().slice(0,420))});
 p.setDefaultTimeout(22000);
 await p.addInitScript(()=>{
   if(!localStorage.getItem("cl27-settings"))localStorage.setItem("cl27-settings",JSON.stringify({photos:false,volume:0,quality:1,opening:false}));
   window.controller={connected:false,buttons:Array.from({length:17},()=>({pressed:false})),axes:[0,0,0,0]};
   Object.defineProperty(navigator,"getGamepads",{value:()=>[window.controller]});
 });
 const evaluate=fn=>p.evaluate(fn);
 const wait=async expr=>{await p.waitForFunction(expr)};
 const act=id=>p.locator('[data-do="'+id+'"]:not([inert] *)').first().click();
 const key=code=>p.keyboard.press(code);
 async function pad(i){
   await p.evaluate(i=>controller.buttons[i].pressed=true,i);
   await p.waitForFunction(i=>Courtline.input.padState[0]?.[i]===true,i);
   await p.evaluate(i=>controller.buttons[i].pressed=false,i);
   await p.waitForFunction(i=>Courtline.input.padState[0]?.[i]===false,i);
 }
 await p.goto(url);
 await wait("Courtline.page==='home'");
 await evaluate(()=>document.fonts.ready);
 const sizes=[[1920,1080],[1366,768],[1280,720],[1024,768],[960,640],[844,390],[390,844],[320,640]];

 const by=sel=>p.locator(sel).first().click(),sizesWide=[[1680,1050],...sizes];
 const resize=async ([width,height])=>p.setViewportSize({width,height});
 const bounds=async (...selectors)=>{
   const bad=await p.evaluate(selectors=>selectors.flatMap(sel=>[...document.querySelectorAll(sel)].flatMap(el=>{
     const r=el.getBoundingClientRect();
     if(!r.width||!r.height)return [];
     return r.x < -2||r.right>innerWidth+2||el.scrollWidth>el.clientWidth+2?
       [[sel,innerWidth,Math.round(r.x),Math.round(r.right),el.clientWidth,el.scrollWidth]]:[];
   })),selectors);
   assert.deepEqual(bad,[]);
 };
 p.on("request",r=>{if(/^https?:/.test(r.url())&&!url.startsWith("http"))faults.push(r.url().slice(0,80))});
 const dest=process.env.CAPTURE_DIR;
 if(dest)mkdirSync(dest,{recursive:true});
 const shot=async (name)=>{if(dest)await p.screenshot({path:resolve(dest,name+".png"),timeout:30000})};
 const studio=()=>wait("Courtline.studio&&document.querySelector('#pro-loading').hidden");
 const area=async()=>{
   await bounds(".pro-page",".pro-card",".pro-floor",".pro-card button",".pro-stage",".pro-foot",".pro-saves button");
   const clips=await evaluate(()=>[...document.querySelectorAll(".pro-card,.pro-page,.pro-stage")].filter(el=>el.scrollHeight>el.clientHeight+4)
      .map(el=>[el.className,innerWidth,el.scrollHeight,el.clientHeight]));
   assert.deepEqual(clips,[]);
 };
 await resize([1920,1080]);await act("career");await studio();await shot("contract");
 for(const size of sizesWide){await resize(size);await area()}
 await resize([1440,810]);
 await act("pro-teams");
 assert.equal(await p.locator(".pro-team-option").count(),30);await act("pro-team:NYK");
 await p.evaluate(()=>controller.connected=true);await pad(5);await pad(5);await pad(7);
 await wait("Courtline.pro.active.club==='GSW'");await evaluate(()=>controller.connected=false);
 await act("pro-unit:1");await act("pro-role:2");await act("pro-school:creator");await act("pro-games:82");
 await act("pro-period:720");await act("pro-gear:band");await act("pro-gear:sleeve");await act("pro-gear:shoe");
 await wait("Courtline.studio?.player.uid==='GSW-8'");
 await act("pro-view");await shot("portrait");await act("pro-view");
 const kit=await evaluate(()=>{const p=Courtline.studio.player;return [p.uid,p.shirt,p.name,p.band,p.sleeve,p.shoe]});
 await act("pro-sign");await act("pro-log");
 assert.equal(await p.locator(".pro-book tbody tr").count(),82);
 await act("close");await act("pro-slot:1");await act("pro-sign");await act("pro-slot:0");await studio();
 assert.deepEqual(await evaluate(()=>[Courtline.pro.data.period,Courtline.pro.data.role]),[720,7]);
 await act("pro-new");await act("pro-sign");await act("close");await act("pro-cancel");
 assert.equal(await evaluate(()=>Courtline.pro.data.role),7);
 await act("pro-new");await act("pro-unit:1");await act("pro-role:2");
 await act("pro-gear:band");await act("pro-gear:sleeve");await act("pro-gear:shoe");
 await act("pro-sign");await act("pro-replace");await studio();
 await evaluate(()=>{const h=Courtline.pro;h.data.seed=41;h.save();Courtline.redraw()});
 await studio();await shot("signed");
 for(const size of sizesWide){await resize(size);await area()}
 check("two of three slots, 82-game schedule, controller, nine sizes, safe replacement and kit selection");
 await resize([1920,1080]);await p.reload();await wait("Courtline.page==='home'");
 await act("career");await studio();
 await evaluate(()=>{Courtline.setup.n=1;Courtline.setup.versus=true;Courtline.setup.watch=true;Courtline.setup.period=720;Courtline.cfg.rosterInfo=true});
 await act("pro-tip");await wait("Courtline.match&&!Courtline.busy&&Courtline.match.elapsed>.15");
 await evaluate(()=>{Courtline.loop=()=>{}});
 assert.deepEqual(await evaluate(()=>{
   const m=Courtline.match,q=m.units[0];return [q.uid,q.shirt,q.name,q.band,q.sleeve,q.shoe];
 }),kit);
 assert.deepEqual(await evaluate(()=>{const a=Courtline,m=a.match;return [m.cfg.n,m.cfg.players,m.cfg.period,!!m.cfg.broadcast,a.hud.withBand]}),[5,1,60,false,false]);
 await evaluate(()=>{const a=Courtline;a.tick(1.76)});await shot("court");
 await key("v");assert.equal(await p.locator(".pro-live").isVisible(),false);await key("v");
 await key("f");assert.equal(await evaluate(()=>Courtline.modal),null);
 await evaluate(()=>window.dispatchEvent(new Event("blur")));await wait("Courtline.modal==='pause'&&Courtline.paused");
 await act("resume");await key("t");assert.equal(await p.locator('[data-do="rot-out:2"]').isDisabled(),true);
 await act("close");assert.equal(await p.locator('[data-do="direct"]').count(),0);
 await act("resume");
 const summary=await evaluate(()=>{
   const a=Courtline,m=a.match,v=a.view;
   const render=v.render,update=a.hud.update.bind(a.hud);let frames=0,outside=0,lost=0;
   let minY=1,maxY=0,maxX=0,minH=1,maxH=0;
   // Use the production tick, replay and camera at every time step while
   // reserving GPU work for the selected captures.
   function probe(frame,dt){
     this.frame(frame,dt,"default",null);
     if(!m.lock.sidelined&&m.units[0].uid!==m.lock.uid)lost++;
     if(frame.phase==="free"||m.lock.sidelined)return;
     const q=frame.units[0],b=frame.ball,foot=this.project(q.x,0,q.z+.59),head=this.project(q.x,q.height,q.z);
     const h=(foot.y-head.y)/innerHeight;
     minH=Math.min(minH,h);maxH=Math.max(maxH,h);
     for(const s of [foot,head,this.project(b.x,b.y,b.z)]){
       const x=Math.abs(s.x/innerWidth-.5),y=s.y/innerHeight;
       minY=Math.min(minY,y);maxY=Math.max(maxY,y);maxX=Math.max(maxX,x);
       if(y<.02||y>.96||x>.49||Math.abs(s.depth)>1)outside++;
     }
     frames++;
   }
   v.render=probe;a.hud.update=()=>{};
   const read=a.input.read;
   a.input.read=()=>{const i=a.tape.length;return [{pass:i%80===0,shoot:(i%72)<=37},{}]};
   for(let i=0;i<40100&&m.phase!=="final";i++)a.tick(1/60);
   a.input.read=read;v.render=render;a.hud.update=update;render.call(v,m,1/60);
   const line=a.pro.result;
   return {record:a.record.games,time:m.elapsed,score:m.score,quarters:m.period,points:line?.stats.pts,assists:line?.stats.ast,credits:line?.credits,
       frames,outside,lost,minY,maxY,maxX,minH,maxH,completed:a.pro.data.logs.length,modal:a.modal};
 });
 console.log(JSON.stringify(summary));
 assert.equal(summary.record,0);assert.equal(summary.modal,"results");assert.equal(summary.outside,0);assert.equal(summary.lost,0);
 assert.equal(summary.completed,1);assert.ok(summary.credits>0&&summary.frames>13000);
 await shot("result");await act("replay");
 await evaluate(()=>{const a=Courtline;a.replay.seek(0);a.tick(0)});
 assert.deepEqual(await evaluate(()=>Courtline.replay.frame.score),[0,0]);await shot("tape");
 await key("Escape");await wait("Courtline.modal==='results'");await act("confirm-leave");await studio();
 assert.equal(await evaluate(()=>Courtline.pro.data.logs.length),1);await shot("training");
 await act("pro-log");await shot("career-log");await act("close");
 await act("pro-train:speed");await p.reload();await act("career");await studio();
 assert.deepEqual(await evaluate(()=>{const d=Courtline.pro.data;return [d.logs.length,d.gains.speed,d.credits]}),[1,1,summary.credits-1]);
 await act("pro-tip");await wait("Courtline.match&&Courtline.match.elapsed>.1");
 await key("Escape");await act("leave");await act("confirm-leave");await studio();
 assert.equal(await evaluate(()=>Courtline.pro.data.logs.length),1);
 check("player ID, full 3D game, per-frame camera, results, replay, restart, training, no record on early exit");
 await evaluate(()=>{const d=JSON.parse(localStorage["cl27-career-0"]);d.credits=13;localStorage["cl27-career-0"]=JSON.stringify(d)});
 await act("pro-gear:band");assert.equal(await evaluate(()=>Courtline.pro.dirty[0]),true);
 await act("pro-salvage");assert.equal(await evaluate(()=>Courtline.pro.slot),2);
 assert.equal(await evaluate(()=>JSON.parse(localStorage["cl27-career-0"]).credits),13);
 await act("back");await act("quick");await act("tip");await wait("Courtline.match&&Courtline.match.elapsed>.05");
 assert.equal(await evaluate(()=>!!Courtline.match.lock||Courtline.front.contains(document.getElementById("stage"))),false);
 assert.deepEqual(faults,[]);
 check("conflicting save preserved, recovery copy in slot 3 and return to independent Quick Play");
}finally{await browser.close()}