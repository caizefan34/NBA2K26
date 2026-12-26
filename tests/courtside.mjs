// Match UI, substitutions, replay and dynasty persistence. No remote requests,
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
   if(!localStorage.getItem("cl27-settings"))localStorage.setItem("cl27-settings",JSON.stringify({photos:false,volume:0,quality:1,opening:false,jumpBall:false}));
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
 const replay=async (board,expected)=>{
   await act("replay");await wait("!!Courtline.replay");
   assert.equal(await evaluate(()=>Courtline.view.canvas.clientHeight),await evaluate(()=>innerHeight));
   const states=await p.evaluate(board=>{
     const a=Courtline,v=a.view,r=a.replay;
     return [0,r.end,0,r.end].map(n=>{
       r.seek(n);
       v.render(r.frame,.02,r);
       const renderer=board?v.diagram:v.athletes;
       const displayed=[...(board?renderer.discs:renderer.closet).values()].filter(d=>!d.key.startsWith("ref")&&d.group.visible);
       return {keys:renderer.appearance.slice(0,10).map(d=>d.key),count:displayed.length,
          on:r.frame.all.map(p=>p.uid),code:v.renderer.getContext().getError()};
     });
   },board);
   for(const [i,s] of states.entries()){
     assert.equal(s.count,10);assert.equal(s.code,0);
     assert.deepEqual(s.keys,s.on);
     assert.deepEqual(s.keys.slice(0,5),expected[i%2]);
   }
   await act("stop-replay");
   await wait("!Courtline.replay && Courtline.paused");
 };
 await act("quick");await key("Enter");await live();
 assert.equal(await evaluate(()=>!!Courtline.view.diagram&&!Courtline.view.athletes),true);
 await key("F3");await wait("Courtline.meter.stats?.fps>0 && !Courtline.meter.el.hidden");
 const metrics=await evaluate(()=>({text:Courtline.meter.el.innerText,adapter:Courtline.view.gpu,gl:Courtline.view.renderer.getContext().getError()}));
 assert.ok(metrics.text.includes(metrics.adapter)&&metrics.text.includes("FPS")&&metrics.text.includes("P95"));
 assert.equal(metrics.gl,0);
 await key("F3");await wait("!Courtline.meter.stats && Courtline.meter.el.hidden");
 check("F3 displays the real WebGL adapter, frame time and p95, then clears on hide");
 assert.equal(await p.locator("#pos-0").textContent(),"斯蒂芬·库里");
 assert.equal(await p.locator("#number-0").textContent(),"30");
 const labels=sel=>p.locator(sel).evaluateAll(nodes=>nodes.map(s=>[s.dataset.print,s.dataset.number]));
 assert.deepEqual(await labels("#live-print .collector"),[["CURRY","30"]]);
 const visibleShirts=()=>evaluate(()=>Courtline.view.diagram.appearance.filter(q=>q.back.visible&&!q.disc.visible).map(q=>q.back.material.map.name));
 assert.equal((await visibleShirts()).length,10);
 for(const label of ["CURRY #30","DONČIĆ #77"])assert.ok((await visibleShirts()).includes(label));
 await key("v");await wait("!Courtline.view.diagram.appearance[0].back.visible");
 assert.deepEqual(await visibleShirts(),[]);
 assert.equal(await evaluate(()=>Courtline.view.diagram.appearance.every(q=>q.disc.visible)&&!Courtline.cfg.shirts),true);
 await key("v");await wait("Courtline.view.diagram.appearance[0].back.visible");
 const before=await evaluate(()=>Courtline.match.teams[0].map(q=>q.uid));
 for(const mode of ["team","active","off","all"]){
   await key("n");assert.equal(await evaluate(()=>Courtline.cfg.labels),mode);
   assert.equal(await p.locator("#control-0").isVisible(),mode!=="off");
 }
 await key("t");await wait("Courtline.modal==='rotation'");
 const start=await evaluate(()=>Courtline.match.time);
 assert.equal(await p.locator(".rot-sheet:last-child .rot-player").count(),13);
 await act("rot-time");await act("rot-out:0");await act("rot-in:GSW-6589");await act("rot-season");
 assert.deepEqual(await labels(".rot-print .collector"),[["CURRY","30"],["GREEN","23"]]);
 assert.equal(await p.locator(".rot-overview li strong").count(),8);
 assert.deepEqual(await evaluate(()=>[...document.querySelectorAll(".rot-overview li strong")].map(el=>el.textContent)),
   await evaluate(()=>[Courtline.match.all[0],Courtline.match.squads[0].find(q=>q.uid===Courtline.subState.uid)].flatMap(q=>q.snapshotStats.map(String))));
 for(const size of sizesWide){
   await resize(size);
   await bounds(".bench-room",".rot-body",".rot-team",".rot-options",".rot-list",".rot-sheet",".rot-versus",".rot-overview",".rot-body footer");
 }
 await resize([1440,810]);await act("rot-confirm");
 const data=await evaluate(()=>{const m=Courtline.match;return [m.time,m.timeouts,m.transactions.length,m.units[0].uid,m.owner.uid,m.all[0].fullName,m.teams[0].map(q=>q.uid)]});
 assert.deepEqual(data.slice(0,6),[start,[2,3],2,"GSW-6589","GSW-6589","Draymond Green"]);
 assert.deepEqual(await labels("#live-print .collector"),[["GREEN","23"]]);
 assert.equal((await visibleShirts())[0],"GREEN #23");
 await act("close");await act("stats");
 assert.equal(await p.locator(".box-person").count(),11);
 assert.match(await p.locator(".box-person").nth(5).textContent(),/格林/);
 await act("result:changes");
 assert.equal(await p.locator(".shifts>div").count(),2);
 assert.match(await p.locator(".shifts").textContent(),/格林.*库里.*战术暂停/s);
 await act("result:box");await act("splits:0:0");
 assert.match(await p.locator(".shot-chart").first().textContent(),/库里/);
 await by(".plot-reset button");
 assert.equal(await evaluate(()=>Courtline.shotFocus),null);
 await act("pause");
 await replay(true,[before,data[6]]);
 await leave();
 check("Real names, number, label cycle, 9 viewports, 13 reserves, timeout, individual shooting, replay");
 await act("tip");await live();
 assert.equal(await evaluate(()=>Courtline.view.athletes.appearance.filter(g=>g.group.visible&&!g.key.startsWith("ref")).length),10);
 assert.equal(await p.locator(".team-guide").isVisible(),false);
 assert.equal(await p.locator("#pos-0").textContent(),"沃克");
 assert.equal(await p.locator("#tag-5 b").textContent(),"米切尔");
 assert.equal(await evaluate(()=>new Set(Courtline.match.all.map(q=>q.shirt)).size),10);
 await key("v");await wait("Courtline.hud.withBand");
 assert.deepEqual(await evaluate(()=>[...document.querySelectorAll(".band-club")].map(n=>[...n.querySelectorAll(".band-name")].map(c=>c.textContent))),[
    ["30库里","2波杰姆斯基","1伦德伯格","10巴特勒","7波尔津吉斯"],["77东契奇","15里夫斯","12拉拉维亚","14凯斯勒","5格里姆斯"]
 ]);
 assert.equal(await evaluate(()=>Courtline.match.all.every(q=>q.tag===q.name&&!!q.shirt)),true);
 for(const size of sizesWide){
    await resize(size);await bounds(".team-guide",".scorebar",".score-body",".band-sides",".band-club");
    assert.ok(await evaluate(()=>Math.abs(document.querySelector("#court").getBoundingClientRect().bottom-
       document.querySelector(".team-guide").getBoundingClientRect().top)<1.5));
 }
 await resize([1440,810]);
 await key("v");
 assert.equal(await p.locator(".team-guide").isVisible(),false);
 assert.equal(await evaluate(()=>Courtline.view.canvas.clientHeight),810);
 await key("v");
 assert.equal(await p.locator(".team-guide").isVisible(),true);
 assert.equal(await evaluate(()=>Courtline.view.canvas.clientHeight<810),true);
 check("The separate 3D start runs with 10 athlete meshes, separate fixed team lineups, V & 9 unobstructed viewport sizes");
 const starters=await evaluate(()=>Courtline.match.teams[0].map(q=>q.uid));
 assert.equal(await evaluate(()=>!Courtline.view.diagram&&!!Courtline.view.athletes&&Courtline.match.squads.flat().every(p=>!p.espn&&!p.fullName)),true);
 await key("Escape");await evaluate(()=>controller.connected=true);await pad(5);await wait("Courtline.modal==='rotation'");
 for(let i=0;i<5;i++){
   await act("rot-out:"+i);await act("rot-in:GSW-"+(i+6));
   if(!i)assert.deepEqual(await labels(".rot-print .collector"),[["WALKER","1"],["BLACK","6"]]);
   await act("rot-confirm");
 }
 const after=await evaluate(()=>Courtline.match.teams[0].map(q=>q.uid));
 assert.deepEqual(after,["GSW-6","GSW-7","GSW-8","GSW-9","GSW-10"]);
 assert.deepEqual(await evaluate(()=>Courtline.match.teams[0].map(q=>q.id)),[0,1,2,3,4]);
 await key("Escape");await replay(false,[starters,after]);
 await act("stats");
 assert.equal(await p.locator(".box-person").count(),15);
 await act("pause");
 const frozen=await evaluate(()=>{
   const a=Courtline,m=a.match;a.resume();m.cfg.players=0;
   for(let i=0;i<16&&a.highlights.list.length<3;i++)a.tick(7);
   m.cfg.players=1;a.pause();return [m.elapsed,m.score,m.history.length,a.highlights.list.map(x=>x.id)];
 });
 assert.ok(frozen[3].length>=2);
 await key("g");await wait("!!Courtline.replay?.clip");
 assert.equal(await p.locator("#replay-camera").textContent(),"特写");
 assert.equal(await evaluate(()=>Courtline.replay.clip.id),frozen[3].at(-1));
 await key("z");assert.equal(await evaluate(()=>Courtline.replay.clip.id),frozen[3].at(-2));
 await act("playback:next");assert.equal(await evaluate(()=>Courtline.replay.clip.id),frozen[3].at(-1));
 await key("h");assert.equal(await p.locator(".clip-bug").isVisible(),false);
 await key("h");await key("Escape");
 await act("result:runs");assert.equal(await p.locator(".clip-link").count(),frozen[2]);
 for(const size of sizesWide){
   await resize(size);await bounds(".postgame",".after-actions",".result-tabs",".film-log",".film-log>div");
 }
 await resize([1440,810]);
 await by(".clip-link");await act("playback:accept");
 await act("stop-replay");assert.equal(await evaluate(()=>Courtline.resultTab),"runs");
 assert.deepEqual(await evaluate(()=>[Courtline.match.elapsed,Courtline.match.score,Courtline.match.history.length]),frozen.slice(0,3));
 await act("pause");await leave();
 assert.equal(await evaluate(()=>Courtline.highlights),null);
 check("Highlights, keyboard and pointer, 9 sizes, score and clock stay frozen while seeking");
 check("Five simultaneous 3D substitutions, controller navigation, appearance and GL state across scrubbing");
 await act("size:3");await act("playstyle:1");await act("tip-live");await live();
 await key("t");await act("rot-team:1");
 assert.equal(await p.locator('[data-do="rot-time"]').isDisabled(),true);
 await act("rot-auto");await act("rot-best");await act("rot-confirm");
 assert.equal(await evaluate(()=>Courtline.match.transactions[0].team),1);
 assert.equal(await evaluate(()=>Courtline.match.autoSub[1]),true);
 await key("t");await wait("!Courtline.paused");
 await key("Escape");await leave();
 assert.equal(await evaluate(()=>Courtline.record.games),0);
 check("3v3 P2 bench, possession-only timeouts, return to play, no score for quitting");
 await key("Escape");await wait("Courtline.page==='home'");await act("gm");
 await by('#team-picker [data-id="GSW"]');await by("#btn-start-game");await by("#btn-play-match");
 await act("tip-live");await live();
 await key("t");await act("rot-out:0");await act("rot-best");await act("rot-confirm");
 // Fast forward with the game's AI on both ends. Never inject points or change period rules.
 const box=await evaluate(()=>{
   const a=Courtline,m=a.match,players=m.cfg.players;
   m.cfg.players=0;
   for(let i=0;i<50000 && m.phase!=="final";i++){m.step();m.drain()}
   if(m.phase!=="final")throw Error("Timed match did not finish");
   m.cfg.players=players;a.finish();a.finish();
   const book=UI.engine.state.book;
   return {game:book.at(-1),count:book.length,played:5*m.cfg.period*4+5*(m.splits.length-4)*Math.max(20,Math.min(120,m.cfg.period*.5)),
    teams:m.cfg.clubs.map(t=>t.id),changes:m.transactions.length,
    time:m.squads.map(s=>s.reduce((n,p)=>n+p.seconds,0)),totals:m.score};
 });
 assert.equal(box.count,1);assert.ok(box.changes>=1);
 for(const seconds of box.time)assert.ok(Math.abs(seconds-box.played)<1e-4);
 const g=box.game;
 assert.equal(g.source,"实名对局");
 for(const [j,id] of [g.homeId,g.awayId].entries()){
   const side=box.teams.indexOf(id),team=g.players[j];
   assert.ok(team.length>=(id==="GSW"?6:5));
   assert.equal(new Set(team.map(q=>q[1])).size,team.length);
   assert.ok(team.every(q=>q[1]&&q.length===16&&q.slice(2).every(Number.isFinite)));
   assert.equal(team.reduce((n,q)=>n+q[2],0),box.totals[side]);
   assert.equal(team.reduce((n,q)=>n+q[11],0),5*(box.totals[side]-box.totals[1-side]));
   assert.ok(Math.abs(team.reduce((n,q)=>n+q[10],0)-box.time[side])<1e-5);
 }
 assert.equal(await p.locator(".box-person").count(),g.players.flat().length);
 await act("confirm-leave");await wait("Courtline.page==='gm'");
 await p.reload();await wait("Courtline.page==='home'");
 await act("gm");await by("#save-slots-start [data-action=load][data-slot='0']");
 assert.deepEqual(await evaluate(()=>UI.engine.state.book.at(-1)),g);
 check("Dynasty credited once, scores, clock and plus/minus conserved, reload preserved all "+g.players.flat().length+" player lines");
 assert.deepEqual(faults,[]);
}finally{await browser.close()}
