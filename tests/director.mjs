// Watch, coach, take over, and review the full game. No remote requests,
// local user profiles or binary game assets are required.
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

 const live=()=>wait("Courtline.match?.elapsed>.4 && !Courtline.busy");
 const leave=async ()=>{
   await act("leave");await act("confirm-leave");
   await wait("!Courtline.match && Courtline.page==='setup'");
 };

 const capture=process.env.CAPTURE_DIR;
 if(capture)mkdirSync(capture,{recursive:true});
 const shot=async id=>{if(capture)await p.screenshot({path:resolve(capture,id+".png")})};
 const status=()=>evaluate(()=>{const a=Courtline,m=a.match;
   return {period:m.period,elapsed:m.elapsed,score:m.score,order:m.all.map(q=>q.uid),role:m.cfg.broadcast,players:m.cfg.players,
      read:m.all.filter(q=>m.human(q)).length,active:a.input.players,auto:m.autoSub,rate:a.director.rate,gl:a.view.renderer.getContext().getError()}});
 await act("quick");await act("playstyle:3");
 for(const size of sizesWide){
   await resize(size);await bounds(".style-switch",".style-switch>div",".style-switch button",".start-types");
 }
 await resize([1680,1050]);await shot("setup");await act("tip");await live();
 const open=await status();
 assert.equal(open.role,"watch");assert.equal(open.players,0);assert.equal(open.read,0);assert.equal(open.active,0);
 assert.deepEqual(open.auto,[true,true]);assert.equal(open.gl,0);
 assert.equal(await p.locator(".control-id,.stick").count(),0);assert.ok(await p.locator(".live-tag:visible").count()>=5);
 assert.ok(await evaluate(()=>!!Courtline.view.athletes&&!Courtline.view.diagram));
 await shot("watch");await key("h");await wait("Courtline.director.clean");
 await p.mouse.click(970,452);await wait("!Courtline.director.clean");
 await key("x");assert.equal((await status()).rate,2);
 await key("z");assert.equal((await status()).rate,1);
 await key("c");assert.equal(await evaluate(()=>Courtline.director.auto),false);
 await key("q");assert.equal(await evaluate(()=>Courtline.director.auto),true);
 await key("t");await act("rot-team:1");assert.equal(await evaluate(()=>Courtline.subState.team),1);
 await key("t");await key("f");await wait("Courtline.modal==='director'");
 const frozen=await status();
 await shot("watch-controls");
 const deskSizes=async title=>{
   for(const size of sizesWide){
     await resize(size);
     await bounds(".live-desk",".director-content",".live-plan",".live-monitor",".live-choice",".live-choice>div",".live-desk>footer",".live-desk>header");
     if(size[0]===390)await shot(title+"-phone");
   }
   await resize([1680,1050]);
 };
 await deskSizes("watch-controls");
 await act("director-mode:coach");
 await act("director-offense:arc");await act("director-defense:chase");await act("director-pace:fast");
 await act("director-focus:GSW-2");await act("director-side:-1");await act("director-speed:4");
 assert.deepEqual(await evaluate(()=>Courtline.match.plans[0]),
   {offense:"arc",defense:"chase",pace:"fast",focus:"GSW-2",side:-1});
 assert.equal(await p.locator(".live-board text").count(),10);
 await deskSizes("coach-controls");await shot("coach-controls");
 const coach=await status();
 assert.equal(coach.elapsed,frozen.elapsed);assert.equal(coach.players,0);assert.equal(coach.rate,4);
 assert.deepEqual(coach.order,frozen.order);assert.deepEqual(coach.score,frozen.score);
 await key("f");await wait("!Courtline.paused&&Courtline.input.players===0");
 await key("2");await key("0");
 assert.deepEqual(await evaluate(()=>[Courtline.match.plans[0].offense,Courtline.match.plans[0].defense]),["pick","trap"]);
 await p.waitForFunction(x=>Courtline.match.elapsed>x+3,coach.elapsed);
 await shot("coach");check("CPU game, both benches, 9 sizes, camera and speed, live play calling, no reloaded roster");
 await key("f");await act("director-mode:play");await act("resume");await wait("Courtline.input.players===1&&Courtline.match.units[0]");
 const taken=await status();assert.equal(taken.read,1);assert.equal(taken.rate,1);
 assert.equal(await p.locator(".control-id").count(),1);
 await key("f");await act("director-mode:watch");await act("director-speed:8");await act("resume");
 await wait("Courtline.match.cfg.players===0&&Courtline.director.rate===8");
 await p.waitForFunction(()=>Courtline.match.phase==="final",null,{timeout:130000});
 const data=await evaluate(()=>{const a=Courtline,m=a.match;return {
   quarters:m.splits.length,scores:m.history.length,score:m.score,age:m.elapsed,tape:a.tape.length,
   checkpoints:a.tape.keys.length,periods:a.tape.periods.length,games:a.record.games,swaps:m.transactions.length,
   stats:[m.summary(0),m.summary(1)],gl:a.view.renderer.getContext().getError()}});
 assert.equal(data.games,0);assert.equal(data.gl,0);assert.ok(data.quarters>=4);
 assert.equal(data.periods,data.quarters);assert.ok(data.tape>14400);assert.ok(data.swaps>0);
 assert.notEqual(data.score[0],data.score[1]);
 assert.deepEqual(data.stats.map(t=>t.pts),data.score);await shot("score");
 check("Coach to player to observer, complete 8x game and untouched quick-play record",JSON.stringify(data));
 await act("result:runs");
 assert.equal(await p.locator(".clip-link").count(),data.scores);await shot("all-scores");
 const oldest=p.locator(".clip-link").last();
 await oldest.click();
 if(await evaluate(()=>!!Courtline.replay?.clip))await by(".replay-actions [data-do^='goal-film:']");
 await wait("Courtline.replay?.timeline===true");
 await key("Home");await wait("Courtline.replay.at===0&&!Courtline.replay.dirty");
 assert.deepEqual(await evaluate(()=>Courtline.replay.frame.score),[0,0]);
 for(const size of sizesWide){
    await resize(size);await bounds(".film-room header",".film-room",".replay-time",".film-dock",".film-chapters",".replay-actions");
    if(size[0]===390)await shot("full-replay-phone");
 }
 await resize([1680,1050]);await act("playback:chapter:2");await wait("Courtline.replay.frame.label==='Q3'&&!Courtline.replay.dirty");
 await key("BracketRight");await wait("!Courtline.replay.dirty");
 assert.equal(await evaluate(()=>Courtline.replay.at-Courtline.tape.periods[2].at),600);
 await shot("full-replay");
 await key("End");await wait("!Courtline.replay.dirty");
 assert.deepEqual(await evaluate(()=>Courtline.replay.frame.score),data.score);
 await act("playback:tail");assert.equal(await evaluate(()=>Courtline.replay.end-Courtline.replay.at),1800);
 await act("playback:accept");await key("ArrowUp");await wait("Courtline.replay.speed===1.5");
 await key("r");await wait("Courtline.modal==='results'");
 assert.equal((await status()).elapsed,data.age);
 await act("confirm-leave");await wait("Courtline.page==='setup'&&!Courtline.tape");
 check("Every point linked, timeline since tipoff, quarter jumps, 10 seconds, 30s tail, final score and release");
 await act("size:1");await act("tip");await live();
 assert.equal((await status()).players,0);await key("f");
 assert.equal(await p.locator('[data-do="director-mode:coach"]').count(),0);
 await act("resume");await key("Escape");await leave();
 await act("size:3");await act("tip-live");await live();await key("t");
 await act("rot-team:1");assert.equal(await evaluate(()=>Courtline.subState.team),1);
 assert.equal(await evaluate(()=>!!Courtline.view.diagram&&!Courtline.view.athletes),true);
 await key("Escape");await leave();
 await key("Escape");await wait("Courtline.page==='home'");await act("gm");
 await by('#team-picker [data-id="GSW"]');await by("#btn-start-game");await by("#btn-coach-match");
 assert.equal(await p.locator('[data-do="tip"]').textContent(),"3D 执教");
 await act("tip");await live();assert.equal((await status()).role,"coach");
 assert.equal(await evaluate(()=>!!Courtline.view.athletes&&!Courtline.desk),true);
 await evaluate(()=>controller.connected=true);await wait("Courtline.input.padActive");
 await pad(3);await wait("Courtline.modal==='director'");await act("director-speed:8");await act("resume");
 await p.waitForFunction(()=>Courtline.modal==="results",null,{timeout:122000});
 const book=await evaluate(()=>[UI.engine.state.book.length,UI.engine.state.book.at(-1).source,Courtline.gmError,Courtline.record.games]);
 assert.deepEqual(book,[1,"临场执教","",0]);
 await act("confirm-leave");await wait("Courtline.page==='gm'");
 assert.deepEqual(faults,[]);
 check("1v1, real-name 3v3 board, dynasty live coaching, controller and exactly one dynasty result");
}finally{await browser.close()}
