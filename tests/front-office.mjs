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
try{
 const p=await browser.newPage({viewport:{width:1440,height:810}});
 p.on("pageerror",e=>faults.push(e.message));
 p.on("console",m=>{if(m.type()==="error")faults.push(m.text().slice(0,420))});
 p.setDefaultTimeout(22000);
 await p.addInitScript(()=>{
   if(!localStorage.getItem("cl27-settings"))localStorage.setItem("cl27-settings",JSON.stringify({photos:false,volume:0,quality:1}));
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
 p.on("request",r=>{if(/^https?:/.test(r.url()))faults.push(r.url().slice(0,80))});
 await act("rosters");
 assert.equal(await p.locator(".db-card").count(),526);
 assert.equal(await p.locator("#db-focus .collector").count(),1);
 for(const s of sizesWide){
   await resize(s);
   await bounds(".archive",".archive-line",".folio-identity",".folio-ops",".archive-main");
   await act("db-compare");
   assert.equal(await p.locator(".compare-pair").count(),2);
   await bounds(".compare-pair-more",".compare-pair-title",".compare-pair-row");
   await act("db-compare");
 }
 await resize([1440,900]);
 await p.selectOption("#db-club","GSW");await p.fill("#db-q","萌神");
 assert.equal(await p.locator(".db-card").count(),1);
 await act("db-group:C");assert.equal(await p.locator(".db-card").count(),0);
 await act("db-reset");await p.fill("#db-q","库里");
 await p.locator(".athlete-row").filter({hasText:"Stephen Curry"}).first().focus();
 await key("x");await p.fill("#db-q","杨瀚森");
 assert.equal(await p.locator(".compare-pair").count(),2);
 assert.match(await p.locator(".compare-pair-vs").innerText(),/库里/);
 assert.match(await p.locator(".compare-pair-vs").innerText(),/杨瀚森/);
 await act("db-flip");assert.match(await p.locator(".compare-tip").innerText(),/杨瀚森/);
 await act("db-compare");await p.fill("#db-q","");await p.selectOption("#db-sort","salary");
 await p.locator(".athlete-row").first().focus();
 await key("ArrowDown");assert.equal(await evaluate(()=>Courtline.dbIndex),1);
 await evaluate(()=>controller.connected=true);
 await wait("Courtline.input.padActive");await pad(5);assert.equal(await evaluate(()=>Courtline.dbIndex),2);
 await pad(2);await wait("Courtline.compareId");await key("x");
 await act("back");
 check("526 players, combined filters, compare across searches, controller, keyboard and",sizesWide.length,"sizes");
 await act("gm");await pad(5);assert.equal(await p.locator(".team-card").count(),15);
 await by("[data-conf=all]");
 for(const id of await p.locator(".team-card").evaluateAll(items=>items.map(i=>i.dataset.id))){
   await by(".team-card[data-id="+id+"]");
   await wait("document.querySelector('#team-brief .gm-abbr').textContent==='"+id+"'");
   assert.equal(await p.locator(".preview-line button").count(),5);
   assert.equal(await p.locator(".team-card.selected").count(),1);
 }
 await by('.team-card[data-id="LAL"]');
 for(const s of sizesWide){
   await resize(s);
   await bounds("#screen-start",".gm-draft",".gm-clubs",".gm-nameplate",".club-sheet","#btn-start-game");
 }
 await resize([1440,900]);await by("#btn-start-game");
 assert.equal(await evaluate(()=>UI.engine.state.userTeamId),"LAL");
 assert.equal(await p.locator("#gm-dates button").count(),5);
 assert.equal(await p.locator("#gm-five button").count(),5);
 for(const s of sizesWide){
   await resize(s);
   await bounds("#screen-game",".office-grid","#gm-match",".gm-side",".gm-controls","#gm-dates","#gm-five",".top-bar");
   await by("#gm-next [data-scout]");
   await bounds(".scout-panel",".scout-group",".scout-panel footer");
   await key("Escape");
 }
 await resize([1366,768]);await by("#gm-dates button:nth-child(4)");
 assert.match(await p.locator(".scout-sheet").innerText(),/GAME 04/);
 assert.equal(await evaluate(()=>UI.engine.state.gamesPlayed),0);
 await act("scout-rotate");await act("apply-lineup");await by("#btn-sim-week");
 assert.equal(await p.locator(".gm-fixture.played").count(),1);
 await by(".gm-fixture.played");await wait("Courtline.modal==='book'");await key("Escape");
 check("30 teams, previews, rotation, 3 games and recent reports");
 const tabs=["roster","chemistry","finance","trades","freeagency","draft","arena","staff","playoffs","league","dashboard"];
 for(const tab of tabs){
   await by("[data-tab='"+tab+"']");await wait("document.getElementById('tab-"+tab+"').classList.contains('active')");
   await bounds(".game-layout",".content","#tab-"+tab);
 }
 await by("[data-tab=trades]");
 const stamp=await evaluate(()=>JSON.stringify(UI.engine.state));
 await by("#trade-my-offer button");await by("#trade-their-offer button");
 assert.equal(await p.locator(".trade-chip.selected").count(),2);
 assert.equal(await evaluate(()=>JSON.stringify(UI.engine.state)),stamp);
 assert.equal(await evaluate(()=>document.getElementById("btn-propose-trade").disabled===!UI.engine.checkTrade(
   document.getElementById("trade-partner").value,[...UI.tradeSelection.mine],[...UI.tradeSelection.theirs]).ok),true);
 await by("[data-tab=roster]");
 const missed=await evaluate(()=>{
  const t=UI.engine.userTeam(),old=Courtline.rotationIds(t)[0];
  t.roster.find(p=>p.id===old).injury={type:"伤停",weeks:1};
  UI.renderAll();return old;
 });
 assert.equal(await p.locator("#gm-five [data-active='"+missed+"'], #gm-line [data-active='"+missed+"']").count(),0);
 assert.equal(await p.locator("#gm-line [data-active]").count(),5);
 assert.equal(await p.locator("#gm-five [data-active]").count(),5);
 assert.ok(await evaluate(()=>JSON.stringify([...document.querySelectorAll("#gm-line [data-active]")].map(n=>n.dataset.active))===JSON.stringify(Courtline.rotationIds(UI.engine.userTeam()))));
 await by("[data-pool=hurt]");assert.ok(await p.locator("[data-card='"+missed+"']").count());
 await by("[data-pool=bench]");await p.selectOption("#gm-order","age");
 assert.ok(await evaluate(()=>[...document.querySelectorAll('#roster-table tbody tr')].map(tr=>+tr.cells[2].textContent).every((v,i,a)=>!i||v>=a[i-1])));
 await resize([390,844]);
 assert.ok(await evaluate(()=>document.querySelector(".gm-player").offsetWidth>80));
 check("11 sections, trade preview is read-only, injury replacement and filters");
 await resize([1366,768]);await by("[data-tab=dashboard]");
 const playoffs=await evaluate(()=>{
   const eng=UI.engine;let n=0;
   while(eng.state.phase==="regular"&&n++<35)eng.simWeek();
   UI.renderAll();
   const before=eng.state.phase,len=eng.state.book.length;
   const stage=[{ready:!!eng.nextGame(),show:!document.querySelector('#btn-play-match').disabled}];
   while(eng.state.phase==="playoffs"&&n++<94){
     eng.simPlayoffRound();UI.renderAll();
     stage.push({ready:!!eng.nextGame(),show:!document.querySelector('#btn-play-match').disabled});
   }
   return {before,len,stage,after:eng.state.phase,season:eng.state.season};
 });
 assert.equal(playoffs.before,"playoffs");assert.equal(playoffs.len,82);
 assert.ok(playoffs.stage.every(row=>row.ready===row.show));
 assert.equal(playoffs.after,"regular");assert.equal(playoffs.season,2027);
 assert.deepEqual(faults,[]);
 check("season rollover, playoff match availability and offline rendering");
 // Test the two independent portrait hosts without relying on a network,
 // remote assets, or sending a user's search/query to a third party.
 const images=await browser.newPage({viewport:{width:1450,height:850}});
 images.on("pageerror",e=>faults.push(e.message));
 let fallback=true;
 const portraitRequests=[];
 await images.route(/^https:\/\/(a\.espncdn\.com|cdn\.nba\.com)\//,route=>{
   const url=route.request().url();portraitRequests.push(url);
   if(fallback&&url.includes("cdn.nba.com"))return route.fulfill({path:resolve("assets/mark.svg"),contentType:"image/svg+xml"});
   return route.abort();
 });
 await images.goto(url);
 const card=()=>images.evaluate(()=>{
   const a=window.Courtline;
   if(a.page!=="db")a.act("rosters");
   a.card(a.dbList.find(q=>q.name==="Stephen Curry"));
 });
 await card();
 const portrait=".folio-id ~ .portrait";
 await images.waitForFunction(sel=>[...Courtline.overlay.querySelectorAll(sel+" img")].some(im=>im.naturalWidth>0&&im.src.endsWith("/201939.png")),portrait);
 assert.ok(portraitRequests.some(url=>url.includes("espncdn")&&url.endsWith("/3975.png")));
 fallback=false;await images.reload();await card();
 await images.waitForFunction(sel=>Courtline.overlay.querySelector(sel+".no-photo")&&!Courtline.overlay.querySelector(sel+" img"),portrait,{timeout:7000});
 assert.ok(await images.evaluate(()=>!!Courtline.overlay.querySelector('.collector[data-print="CURRY"][data-number="30"]')));
 await images.close();assert.deepEqual(faults,[]);
 check("Static headshots switch host, then fall back to the local jersey when both hosts fail");
}finally{await browser.close()}
