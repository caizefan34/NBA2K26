import {chromium} from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
import {resolve,join} from "node:path";
import {pathToFileURL} from "node:url";

// Use an isolated profile. No user state, internet, or external services required.
const candidates=[process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe","/usr/bin/google-chrome","/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"];
const executablePath=candidates.find(p=>p&&fs.existsSync(p));
if(!executablePath)throw Error("Set CHROME_PATH to the system Chrome or Edge executable");
const pageUrl=process.env.GAME_URL||pathToFileURL(resolve("index.html")).href;
const browser=await chromium.launch({headless:true,executablePath,args:["--enable-webgl","--enable-unsafe-swiftshader"]});
const errors=[];
const opts={viewport:{width:1366,height:768}};
const now=Date.now();
function check(tag){console.log("PASS",tag,"·",((Date.now()-now)/1000).toFixed(1),"s")}
const screenshots=process.env.CAPTURE_DIR;
async function open(extra={}){
  const p=await browser.newPage({...opts,...extra});
  p.on("pageerror",err=>{errors.push(String(err));console.error(err)});
  p.on("console",msg=>{if(msg.type()==="error"){errors.push(msg.text());console.error(msg.text().slice(0,220))}});
  p.setDefaultTimeout(20000);
  await p.addInitScript(()=>{
    window.simPads=[];Object.defineProperty(navigator,"getGamepads",{value:()=>simPads});
    if(!localStorage.getItem("cl27-settings"))localStorage.setItem("cl27-settings",JSON.stringify({photos:false,volume:0,quality:0}));
  });
  await p.goto(pageUrl);
  await p.waitForFunction(()=>window.Courtline?.page==="home");
  const doIt=id=>p.locator(`[data-do="${id}"]:not([inert] *)`).first().click();
  const wait=expr=>p.waitForFunction(expr,undefined,{timeout:30000});
  const get=expr=>p.evaluate(expr);
  const cap=async name=>{
    if(screenshots){fs.mkdirSync(screenshots,{recursive:true});await p.screenshot({path:join(screenshots,name+".png")})}
  };
  const by=sel=>p.locator(sel).first().click();
  const ready=()=>wait("!Courtline.busy && Courtline.match?.elapsed>0.05 && document.querySelector('#hud .play-ui')");
  return {p,by,doIt,wait,get,cap,ready};
}
try {
 const {p,by,doIt:act,wait,get,cap,ready}=await open();
 await p.keyboard.press("ArrowDown");assert.equal(await get("Courtline.sel"),1);
 await p.keyboard.press("ArrowUp");await p.keyboard.press("Enter");
 await wait("Courtline.page==='setup'");
 assert.equal(await p.locator(".squad .starter").count(),10);
 await act("choose:1");await act("team:1:BOS");
 await act("lineup:0");
 const old=await get("Courtline.editing.selected[0]");
 const id=await get("Courtline.editing.roster.findIndex(p=>!Courtline.editing.selected.includes(p.id))");
 await act("pick-player:"+id);await act("apply-lineup");
 assert.notEqual(await get("Courtline.starting(Courtline.sides[0])[0].id"),old);
 assert.equal(await get("!!localStorage.getItem('cl27-picks')"),true);
 await act("athlete:0:0");assert.equal(await p.locator("#overlay .player-file .folio-body").count(),1);
 await p.keyboard.press("Escape");await act("back");await act("rosters");
 assert.equal(await p.locator(".db-card").count(),526);
 for(const [query,name] of [["字母哥","Giannis Antetokounmpo"],["Curry","Stephen Curry"],["杨瀚森","Yang Hansen"],["约老师","Nikola Jokic"]]){
   await p.fill("#db-q",query);assert.ok((await p.locator("#db-list").innerText()).includes(name));
 }
 await p.fill("#db-q","");await p.selectOption("#db-club","GSW");
 assert.equal(await p.locator(".db-card").count(),await get("window.NBA_SNAPSHOT.rosters.GSW.length"));
 assert.equal(await p.locator(".db-card img").count(),0);
 await act("back");await act("settings");await act("level:0");await act("assist:0");await act("close");
 await p.reload();await wait("Courtline.page==='home'");
 assert.equal(await get("Courtline.cfg.level"),0);assert.equal(await get("Courtline.cfg.assist"),false);
 check("offline, menus, settings, saved starter changes and bilingual roster search");

 await act("practice");await act("studio");await wait("!Courtline.busy && !!Courtline.studio");
 await act("role:4");await act("zoom:1");await act("kit-next");await act("spin");
 assert.equal(await get("Courtline.studio.player.pos"),"C");
 assert.ok(await get("Courtline.studio.spin && Courtline.studio.zoom===1"));
 await act("back");await act("drill");await ready();
 assert.equal(await get("Courtline.match.all.length"),1);
 await p.keyboard.down("Space");
 await wait("Courtline.match.owner?.charging && Courtline.match.owner.charge>Courtline.match.owner.window.optimal-.05");
 await p.keyboard.up("Space");
 await wait("Courtline.match.shots.length===1");
 await wait("Courtline.match.ball.type==='held'");
 assert.equal(await get("Courtline.match.shots[0].kind"),"完美出手");
 assert.equal(await get("Courtline.match.score[0]"),3);
 await p.keyboard.press("KeyC");assert.equal(await get("Courtline.cfg.camera"),"wide");
 await p.keyboard.press("Escape");await wait("Courtline.modal==='pause'");
 const paused=await get("Courtline.match.elapsed");
 await act("stats");await act("result:chart");assert.equal(await p.locator(".shot-chart").count(),1);
 await act("pause");await act("replay");await wait("!!Courtline.replay");
 await p.waitForTimeout(150);await act("playback:accept");
 assert.equal(await get("Courtline.replay.playing"),false);
 await p.locator("#replay-slider").evaluate(el=>{el.value=20;el.dispatchEvent(new Event("input",{bubbles:true}))});
 await p.keyboard.press("ArrowRight");assert.equal(await get("Courtline.replay.at"),21);
 await p.keyboard.press("ArrowLeft");assert.equal(await get("Courtline.replay.at"),20);
 await p.keyboard.press("KeyC");await act("playback:camera");await act("playback:up");
 assert.equal(await get("Courtline.replay.camera"),3);
 assert.equal(await get("Courtline.replay.speed"),1.5);
 await act("stop-replay");
 assert.equal(await get("Courtline.match.elapsed"),paused);
 assert.equal(await get("Courtline.modal"),"pause");
 await act("leave");check("WebGL preview, timed keyboard shot, camera, pause, chart, replay");
 await act("challenge");await ready();
 assert.equal(await get("Courtline.match.cfg.challenge"),true);
 await p.keyboard.down("Space");await wait("Courtline.match.owner?.charge>.614");await p.keyboard.up("Space");
 await wait("Courtline.match.ball.type==='shot'");
 // Expire the drill with an attempt still on the way to the basket.
 await get("Courtline.match.elapsed=74.98");
 await wait("Courtline.modal==='results'");
 assert.equal(await get("Courtline.bestThree"),1);
 assert.equal(await get("Courtline.record.games"),0);
 assert.equal(await p.locator(".rack-report>div").count(),5);
 await act("again");await ready();assert.equal(await get("Courtline.match.shots.length"),0);
 await act("pause");await act("leave");await act("back");
 check("three-point contest, airborne shot at expiry, score save and restart");

 await act("quick");await act("size:3");await act("playstyle:1");await act("arena:night");await act("tip");await ready();
 const coords=await get("Courtline.match.units.map(p=>[p.x,p.z])");
 await p.keyboard.down("KeyA");await p.keyboard.down("ArrowDown");
 await wait("Courtline.match.elapsed>.5");
 await p.keyboard.up("KeyA");await p.keyboard.up("ArrowDown");
 const after=await get("Courtline.match.units.map(p=>[p.x,p.z])");
 assert.ok(after[0][0]<coords[0][0] && after[1][1]>coords[1][1]);
 await p.keyboard.press("Digit2");await wait("Courtline.match.units[0].index===1");
 await get("window.simPads=[{connected:true,buttons:Array.from({length:16},()=>({pressed:false})),axes:[.92,0]}]");
 await wait("Courtline.input.padActive");assert.ok(await get("Courtline.input.read()[1].x>0.8"));
 await get("window.simPads=[]");await wait("!Courtline.input.padActive");
 await p.keyboard.press("KeyP");await act("settings");await act("camera-mode:default");await act("quality:1");await act("close");
 await act("resume");await act("pause");await act("leave");await act("confirm-leave");
 assert.equal(await get("Courtline.record.games"),0);
 check("two-player keyboard, directional pass, simulated gamepad assignment, graphics changes and abandoned match");

 await act("size:5");await act("playstyle:2");await act("tip-desk");await act("focus");await act("offense:arc");await act("defense:chase");
 await act("advance:one");await act("advance:two");
 await act("seat:2");await act("swap");await act("sub:0");await act("advance:period");
 await act("coach-stats");await act("sheet:1");await act("coach-stats");await act("advance:all");
 assert.ok(await get("Courtline.desk.done && Courtline.sheet===0 && !!Courtline.desk.mvp.name"));
 await act("sheet:1");await act("coach-feed");await act("close");await act("end-desk");
 assert.equal(await get("Courtline.record.games"),1);
 await act("back");
 check("coach mode, rotation, player focus, all simulation intervals, postgame and local record");

 await act("gm");const team=await get("(()=>{const e=new GameEngine();e.newGame('GSW');return e.fixtures()[0].away})()");
 await by(`.team-card[data-id="${team}"]`);await by("#btn-start-game");
 assert.equal(await get("UI.engine.state.gamesPlayed"),0);
 assert.equal(await get("UI.engine.nextGame().away"),team);
 await by("[data-tab=roster]");await by(".gm-player");await act("close");
 await by("#btn-gm-lineup");await act("auto-lineup");await act("apply-lineup");
 assert.equal(await get("UI.engine.userTeam().rotation.length"),5);
 await by("[data-tab=dashboard]");await by("#btn-play-match");await act("tip");await ready();
 assert.equal(await get("Courtline.match.cfg.homeSide"),1);
 assert.equal(await get("Courtline.match.all.length"),10);
 await cap("away-game");await act("pause");await act("leave");await act("confirm-leave");
 assert.equal(await get("UI.engine.state.gamesPlayed"),0);
 await by("#btn-play-match");await act("tip");await ready();
 // Inject just the late-game clock and score fixture. The regular game loop
 // must resolve the buzzer, map away scores, save the result and prevent duplicates.
 await get("Object.assign(Courtline.match,{period:4,time:.08,score:[78,74]})");
 await wait("Courtline.modal==='results'");
 assert.equal(await get("UI.engine.userTeam().wins"),1);
 assert.equal(await get("UI.engine.state.gamesPlayed"),1);
 await act("result:runs");await act("result:chart");await act("confirm-leave");
 assert.equal(await get("UI.engine.state.gamesPlayed"),1);
 await by("#btn-coach-match");await act("tip-desk");await act("advance:all");await act("end-desk");
 assert.equal(await get("UI.engine.state.gamesPlayed"),2);
 await by("#btn-broadcast-game");await by("#broadcast-close");
 assert.equal(await get("UI.engine.state.gamesPlayed"),3);
 await by("#gm-report");assert.ok(await p.locator(".book-table tr").count()>5);
 assert.equal(await p.locator(".book-head>div:nth-child(2) b").innerText(),"2 场");
 await act("book:fixtures");assert.equal(await p.locator(".book-day").count(),3);
 await act("book:game:0");assert.equal(await p.locator(".book-club").count(),2);
 assert.equal(await p.locator(".book-person .portrait").count(),0);
 await act("book:fixtures");await act("book:game:1");
 assert.ok(await p.locator(".book-person .portrait").count()>=10);
 await act("close");await by("#btn-save-game");await by("#save-slots-ingame [data-action=save][data-slot='1']");
 await by("#dialog-close");await by("#save-dialog-close");await by("#btn-sim-week");
 assert.equal(await get("UI.engine.state.gamesPlayed"),6);
 assert.equal(await get("UI.engine.state.book.length"),6);
 await by("#btn-load-menu");await by("#save-slots-ingame [data-action=load][data-slot='1']");
 assert.equal(await get("UI.engine.state.gamesPlayed"),3);
 for(const tab of ["chemistry","finance","trades","freeagency","draft","arena","staff","playoffs","league","dashboard"]){
   await by("[data-tab="+tab+"]");
   assert.ok(await get(`document.getElementById('tab-${tab}').classList.contains('active')`));
 }
 await p.reload();await wait("Courtline.page==='home'");await act("gm");await by("#save-slots-start [data-action=load][data-slot='0']");
 assert.equal(await get("UI.engine.state.gamesPlayed"),3);
 assert.equal(await get("UI.engine.userTeam().rotation.length"),5);
 assert.equal(await get("UI.engine.state.book.length"),3);
 await by("#gm-back");await p.close();
 check("dynasty away result, cancelled game, coaching, commentary, all manager pages, manual and automatic saves");

 if(process.env.IMPORT_SAVE){
   const source=resolve(process.env.IMPORT_SAVE);
   const original=JSON.parse(fs.readFileSync(source,"utf8")).state;
   const copy=await open();
   await copy.doIt("gm");
   await copy.p.locator("#start-import").setInputFiles(source);
   await copy.wait("UI.engine?.state?.gamesPlayed===3&&document.getElementById('screen-game').classList.contains('active')");
   const ledger=await copy.get("UI.engine.state.book");
   assert.deepEqual(ledger,original.book);
   assert.equal(await copy.get("UI.engine.state.userTeamId"),original.userTeamId);
   await copy.by("#btn-save-game");
   const download=copy.p.waitForEvent("download");
   await copy.by("#btn-export-save");
   const got=await download;
   assert.equal(await got.failure(),null);
   const exported=JSON.parse(fs.readFileSync(await got.path(),"utf8"));
   assert.deepEqual(exported.state.book,original.book);
   await copy.by("#save-dialog-close");
   await copy.by("#btn-sim-week");assert.equal(await copy.get("UI.engine.state.book.length"),6);
   await copy.p.close();check("desktop export to web import, web JSON download, ledger equality and continued play");
 }

 // A separate browser context keeps the six end-of-season saves out of the UI test.
 const full=await open();
 await full.p.evaluate(()=>{
   const season=new GameEngine();
   season.newGame("GSW");
   for(let w=0;w<28;w++)season.simWeek();
   for(let i=0;i<=5;i++)DynastySave.save(i,season.state);
 });
 await full.p.reload();await full.wait("Courtline.page==='home'");
 const sizes=await full.p.evaluate(()=>Array.from({length:6},(_,i)=>{
   const state=DynastySave.load(i),team=state.league[state.userTeamId];
   return [team.wins+team.losses,state.book.filter(entry=>!entry.post).length];
 }));
 assert.deepEqual(sizes,Array.from({length:6},()=>[82,82]));
 await full.p.close();check("reload autosave and all five manual slots after an 82-game season");

 const phone=await open({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 await phone.doIt("quick");assert.ok(await phone.get("document.getElementById('front').scrollWidth<=innerWidth+1"));
 await phone.doIt("size:1");await phone.doIt("to:7");
 await phone.p.setViewportSize({width:844,height:390});
 await phone.doIt("tip");await phone.ready();await phone.wait("!!document.querySelector('.stick')");
 assert.equal(await phone.get("Courtline.match.all.length"),2);
 await phone.p.locator("#pad-move").tap();
 await phone.wait("Courtline.match.units[0].cool>0");
 await phone.doIt("pause");await phone.doIt("leave");await phone.doIt("confirm-leave");
 await phone.p.close();check("mobile portrait, landscape and virtual touch control");
 assert.deepEqual(errors,[]);
 console.log("Smoke suite complete.");
}finally{await browser.close()}
