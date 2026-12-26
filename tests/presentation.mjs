// Additional end-to-end checks for the desktop interface. No remote requests,
// local user profiles or binary game assets are required.
import assert from "node:assert/strict";
import {chromium} from "playwright-core";
import {existsSync} from "node:fs";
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
const approx=(a,b,epsilon=.0001)=>assert.ok(Math.abs(a-b)<epsilon,a+" vs "+b);
try{
 const p=await browser.newPage({viewport:{width:1440,height:810}});
 p.on("pageerror",e=>faults.push(e.message));
 p.on("console",m=>{if(m.type()==="error")faults.push(m.text().slice(0,420))});
 p.setDefaultTimeout(22000);
 await p.addInitScript(()=>{
   if(!localStorage.getItem("cl27-settings"))localStorage.setItem("cl27-settings",JSON.stringify({photos:false,volume:0,quality:1,rosterFirst:false,jumpBall:false}));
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
 const fit=async (selector,inside=true)=>{
   const errors=await p.evaluate(({selector,inside})=>{
     const out=[];
     for(const b of document.querySelectorAll(selector)){
       const {left,right,top,bottom}=b.getBoundingClientRect();
       if(left< -2||right>innerWidth+2||(inside&&(top< -2||bottom>innerHeight+2)))
         out.push([b.dataset.do||b.className,Math.round(left),Math.round(right),Math.round(top),Math.round(bottom)]);
     }
     if(document.documentElement.scrollWidth>innerWidth+1)out.push(["root",document.documentElement.scrollWidth]);
     return out;
   },{selector,inside});
   assert.deepEqual(errors,[],selector+" "+JSON.stringify(p.viewportSize())+" "+JSON.stringify(errors));
 };
 for(const [width,height] of sizes){
    await p.setViewportSize({width,height});
    await fit(".shelf .mode,.hub .launch,.hub .star-name");
    await act("quick");await fit(".squad,.vs-block .go",false);await key("Escape");
 }
 check("home and club selection bounds at",sizes.length,"screen sizes");
 await p.setViewportSize({width:1440,height:810});
 await act("rosters");await p.fill("#db-q","SGA");
 await p.locator(".db-card").filter({hasText:"Shai"}).first().click();
 await act("set-cover");await key("Escape");await p.reload();
 await wait("Courtline.page==='home'");
 assert.equal(await evaluate(()=>Courtline.gallery[0].name),"Shai Gilgeous-Alexander");
 assert.equal(await evaluate(()=>new Set(Courtline.gallery.map(p=>p.espn)).size===Courtline.gallery.length),true);
 for(const [width,height] of sizes){
   await p.setViewportSize({width,height});
   await fit(".star-name,.star-info,.shelf .mode");
 }
 await p.setViewportSize({width:1440,height:810});await act("featured");await act("set-cover");
 assert.equal(await evaluate(()=>Courtline.coverId),"");
 await key("KeyE");assert.equal(await evaluate(()=>Courtline.spot),1);
 await key("KeyQ");assert.equal(await evaluate(()=>Courtline.spot),0);
 check("custom cover persistence, de-duplication and restore");
 await evaluate(()=>controller.connected=true);await wait("Courtline.input.padActive");
 await p.mouse.move(6,6);
 const initial=await evaluate(()=>Courtline.sel);
 await pad(5);assert.equal(await evaluate(()=>Courtline.sel),(initial+1)%(await p.locator(".shelf .mode").count()));
 await pad(4);assert.equal(await evaluate(()=>Courtline.sel),initial);
 for(let n=0;n<initial;n++)await pad(4);
 assert.equal(await evaluate(()=>Courtline.sel),0);
 await pad(7);assert.equal(await evaluate(()=>Courtline.spot),1);
 await pad(2);assert.equal(await evaluate(()=>Courtline.modal),"card");await pad(1);
 await pad(3);assert.ok(await evaluate(()=>Courtline.modal==="settings"&&document.activeElement.closest(".choice")!=null));
 await pad(1);await pad(0);await wait("Courtline.page==='setup'");
 const clubs=()=>evaluate(()=>Courtline.sides);
 const old=await clubs();
 await pad(5);const r1=await clubs();assert.notEqual(r1[0],old[0]);assert.equal(r1[1],old[1]);
 await pad(7);const r2=await clubs();assert.notEqual(r2[1],r1[1]);assert.equal(r2[0],r1[0]);
 await act("swap-teams");assert.deepEqual(await clubs(),[r2[1],r2[0]]);
 await pad(2);const r3=await clubs();assert.notEqual(...r3);
 await act("choose:0");
 assert.equal(await p.locator(".team-cell").count(),30);
 assert.equal(await p.locator('[data-do="team:0:'+r3[1]+'"]').isDisabled(),true);
 await pad(1);await key("KeyD");assert.notEqual((await clubs())[0],r3[0]);
 await key("KeyJ");assert.notEqual((await clubs())[1],r3[1]);
 check("standard controller navigation, shoulders, triggers, swap and opponent lockout");
 await pad(9);await wait("!Courtline.busy&&Courtline.match&&Courtline.hasIntro()");
 assert.equal(await p.locator("#match-intro").isVisible(),true);
 await pad(9);await wait("Courtline.match.elapsed>.08&&!Courtline.ready");
 assert.equal(await p.locator("#match-intro").isVisible(),false);
 assert.equal(await p.locator(".tv-score .crest").count(),2);
 assert.equal(await evaluate(()=>Courtline.view.renderer.getContext().getError()),0);
 await p.keyboard.down("Space");
 await wait("Courtline.match.owner?.charge>.22");
 const checkArc=await evaluate(()=>{
   const p=Courtline.match.owner,w=p.window,g=document.getElementById("green-0");
   const extent=parseFloat(g.getAttribute("stroke-dasharray"));
   const lo=-parseFloat(g.getAttribute("stroke-dashoffset"));
   const pointer=parseFloat(document.getElementById("power-0").getAttribute("stroke-dasharray"));
   const {x,y,width,height}=document.getElementById("meter-0").getBoundingClientRect();
   return {low:lo,extent,pointer,w,charge:p.charge,visible:x>=0&&y>=0&&x+width<=innerWidth&&y+height<=innerHeight};
 });
 await p.keyboard.up("Space");
 await wait("Courtline.match.shots.length>0");
 const unit=100/(checkArc.w.optimal*1.54);
 approx(checkArc.low,(checkArc.w.optimal-checkArc.w.tolerance)*unit);
 approx(checkArc.extent,2*checkArc.w.tolerance*unit);
 approx(checkArc.pointer,checkArc.charge*unit);
 assert.ok(checkArc.visible);
 assert.ok(await evaluate(()=>Courtline.hud.released[0].until>Courtline.match.elapsed));
 check("intro skip, club score bug and a live arc matched to shot timing",JSON.stringify(checkArc));
 await pad(9);await wait("Courtline.modal==='pause'");
 const freeze=await evaluate(()=>[Courtline.match.elapsed,...Courtline.match.score]);
 await act("camera-mode:floor");assert.equal(await evaluate(()=>Courtline.view.settings.camera),"floor");
 await pad(2);assert.equal(await evaluate(()=>Courtline.modal),"results");await act("pause");
 await act("replay");await pad(0);await wait("Courtline.replay&&!Courtline.replay.playing");
 await p.mouse.move(710,417);await p.mouse.down();await p.mouse.move(390,499,{steps:4});await p.mouse.up();
 assert.ok(await evaluate(()=>Courtline.replay.camera===3&&Courtline.replay.orbit.yaw>0));
 const before=await evaluate(()=>Courtline.replay.orbit.radius);
 await p.mouse.wheel(0,-180);await wait("Courtline.replay.orbit.radius<"+before);
 await key("KeyH");assert.equal(await p.locator(".replay-time").isVisible(),false);
 await p.mouse.click(650,341);assert.equal(await p.locator(".replay-time").isVisible(),true);
 await pad(3);assert.equal(await p.locator(".replay-time").isVisible(),false);
 await pad(3);await pad(1);await wait("Courtline.modal==='pause'");
 assert.deepEqual(await evaluate(()=>[Courtline.match.elapsed,...Courtline.match.score]),freeze);
 check("pause camera, manual replay orbit, wheel, clean view, and unchanged live score");
 await act("settings");await act("meter:off");await act("opening:0");await act("close");
 assert.equal(await p.locator("#meter-0").count(),0);
 await act("settings");await act("meter:bar");await act("close");
 assert.equal(await p.locator("#meter-0.meter").count(),1);
 await p.reload();await wait("Courtline.page==='home'");
 assert.deepEqual(await evaluate(()=>[Courtline.cfg.camera,Courtline.cfg.meter,Courtline.cfg.opening]),["floor","bar",false]);
 await act("gm");await p.locator('.team-card[data-id="NYK"]').click();await p.locator("#btn-start-game").click();
 await p.locator("#btn-sim-week").click();await wait("UI.engine.state.gamesPlayed===3");
 const games=await evaluate(()=>UI.engine.state.book);
 await p.locator("#gm-back").click();await p.reload();
 await act("continue-save");await wait("Courtline.page==='gm'&&UI.engine?.state.gamesPlayed===3");
 assert.deepEqual(await evaluate(()=>UI.engine.state.book),games);
 check("persistent HUD settings and Continue Dynasty including game history");
 assert.deepEqual(faults,[]);
 console.log("Presentation suite complete.");
}finally{
 if(faults.length)console.error(faults.slice(0,4));
 await browser.close();
}
