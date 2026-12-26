// Run against either the build in this folder or GAME_URL. This makes no
// network requests and never uses the installed desktop game's profile.
import {chromium} from "playwright-core";
import assert from "node:assert/strict";
import {existsSync,mkdirSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {CLUBS} from "../src/clubs.js";
import {kitColors} from "../src/club-kit.js";
import {VENUES} from "../src/venues.js";
const executablePath=[process.env.CHROME_PATH,"C:/Program Files/Google/Chrome/Application/chrome.exe",
 "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe","/usr/bin/google-chrome","/usr/bin/chromium",
 "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(f=>f&&existsSync(f));
if(!executablePath)throw Error("Set CHROME_PATH to Chrome or Edge.");
const url=process.env.GAME_URL||pathToFileURL(resolve("index.html")).href;
const cap=process.env.CAPTURE_DIR;
if(cap)mkdirSync(cap,{recursive:true});
const width=Number(process.env.WIDTH||1280);
const height=Math.round(width*9/16),quality=Number(process.env.QUALITY||1);
const browser=await chromium.launch({executablePath,headless:true,args:["--enable-webgl","--enable-unsafe-swiftshader"]});
const name=()=>new Date().toISOString().slice(11,19);
const ok=(...v)=>console.log("PASS",name(),...v);
const faults=[],seen=new Set(),plates=new Set(),scenes=new Set();
function extract(uri,file){
  const data=Buffer.from(uri.split(",")[1],"base64");
  assert.ok(data.byteLength>8000,file+" appears empty");
  if(cap)writeFileSync(join(cap,file),data);
  return createHash("sha256").update(data).digest("hex");
}
try{
 const p=await browser.newPage({viewport:{width,height}});
 p.setDefaultTimeout(28000);
 p.on("pageerror",e=>faults.push(e.message));
 p.on("console",e=>{if(e.type()==="error")faults.push(e.text().slice(0,160))});
 p.on("request",req=>{if(/^https?:/.test(req.url())&&new URL(req.url()).origin!==new URL(url).origin)faults.push(req.url())});
 await p.addInitScript(quality=>localStorage.setItem("cl27-settings",JSON.stringify({photos:false,volume:0,quality})),quality);
 const get=fn=>p.evaluate(fn);
 const press=key=>p.keyboard.press(key);
 const ready=async()=>p.waitForFunction(()=>!!document.querySelector("#overlay .floor-preview[data-ready=true]"));
 const loaded=()=>p.waitForFunction(()=>!!document.querySelector("#front .floor-preview[data-ready=true]"));
 const act=id=>p.locator('[data-do="'+id+'"]:not([inert] *)').first().click();
 await p.goto(url);
 await act("quick");await loaded();await press("KeyV");await ready();
 assert.equal(await get(()=>Courtline.venueId),"GSW");
 await press("KeyD");await ready();assert.equal(await get(()=>Courtline.venueId),"BOS");
 await press("KeyA");await ready();assert.equal(await get(()=>Courtline.venueId),"GSW");
 await act("venue:PHX");await ready();
 const sizes=[[2560,1440],[1920,1080],[1366,768],[1024,768],[960,640],[844,390],[667,375],[390,844],[320,640]];
 for(const [w,h] of sizes){
   await p.setViewportSize({width:w,height:h});
   const failures=await get(()=>[...document.querySelectorAll(".venue-picker,.venue-item,.venue-actions button,.venue-stage canvas,.venue-heading")].filter(el=>{
     const box=el.getBoundingClientRect();
     return box.top< -1||box.bottom>innerHeight+1||box.left< -1||box.right>innerWidth+1;
   }).map(el=>[el.className,Math.round(el.getBoundingClientRect().bottom)]));
   assert.deepEqual(failures,[],"venue picker at "+w+"x"+h+" "+JSON.stringify(failures.slice(0,3)));
 }
 await p.setViewportSize({width,height});
 await get(()=>Promise.all(Array.from(document.querySelectorAll(".venue-index img"),img=>img.decode())));
 const logos=await get(()=>Array.from(document.querySelectorAll(".venue-index img"),img=>img.naturalWidth>0&&img.src.startsWith("data:image/svg+xml;")?img.src:""));
 assert.equal(new Set(logos).size,30);assert.ok(logos.every(Boolean));
 ok("offline emblem decoding, keyboard navigation and",sizes.length,"window sizes");
 const history=[];
 for(const {id} of CLUBS){
   await p.evaluate(id=>Courtline.act("venue:"+id),id);await ready();
   assert.equal(await p.locator(".venue-heading h2").textContent(),VENUES[id].name);
   const floor=await get(()=>document.querySelector("#overlay canvas").toDataURL("image/webp",.93));
   plates.add(extract(floor,id+"-floor.webp"));
   await get(()=>Courtline.load3D("tour"));
   assert.deepEqual(await get(()=>[Courtline.page,Courtline.tour?.team.id,!!Courtline.match]),["tour",id,false]);
   const frame=await p.evaluate(details=>{
     const a=Courtline,v=a.view,r=v.renderer;
     function shot(index){
       a.tour.select(index);a.tour.draw(0);
       return r.domElement.toDataURL("image/webp",.91);
     }
     const stand=shot(0),roof=details?shot(3):null,sky=details?shot(4):null;
     const gl=r.getContext();
     return {stand,roof,sky,error:gl.getError(),lost:gl.isContextLost(),calls:r.info.render.calls};
   },!!cap);
   assert.equal(frame.error,0);assert.equal(frame.lost,false);
   assert.ok(frame.calls>24,id+" was not drawn");
   scenes.add(extract(frame.stand,id+"-stand.webp"));
   if(cap){extract(frame.roof,id+"-roof.webp");extract(frame.sky,id+"-sky.webp")}
   if(id==="GSW"){
     await act("view:1");await press("KeyC");assert.equal(await get(()=>Courtline.tour.index),2);
     await p.mouse.move(width*.61,height*.4);await p.mouse.down();
     await p.mouse.move(width*.38,height*.54,{steps:3});await p.mouse.up();
     await p.mouse.wheel(0,-168);await p.waitForFunction(()=>Courtline.tour.zoom>0);
     assert.ok(await get(()=>Courtline.tour.yaw>.2));
     await act("tour-spin");assert.equal(await get(()=>Courtline.tour.auto),true);
     await press("KeyH");assert.equal(await p.locator(".tour-panel").isVisible(),false);
     await press("Escape");assert.equal(await p.locator(".tour-panel").isVisible(),true);
   }
   await get(()=>Courtline.back());await ready();
   const stats=await get(()=>{const a=Courtline,r=a.view.renderer;return [a.modal,!!a.tour,
     a.view.scene.children.length,r.info.memory.geometries,r.info.memory.textures,a.view.camera.up.toArray()]});
   assert.deepEqual(stats.slice(0,3),["venues",false,0]);assert.deepEqual(stats[5],[0,1,0]);
   history.push(stats.slice(3,5));seen.add(id);
   if(seen.size%10===0)ok(seen.size,"WebGL tours rendered and closed");
 }
 assert.equal(plates.size,30);assert.equal(scenes.size,30);
 assert.ok(history.every(([g,t])=>g<=2&&t<=3),"resources outstanding "+JSON.stringify(history));
 assert.deepEqual(await get(()=>Courtline.sides),["GSW","LAL"]);
 assert.equal(await get(()=>localStorage.getItem("cl27-record")),null);
 await act("venue:LAL");await act("host-here");await loaded();
 assert.deepEqual(await get(()=>Courtline.sides),["LAL","GSW"]);
 await act("swap-teams");await loaded();
 assert.equal(await get(()=>document.querySelector("#front canvas").dataset.venue),"GSW");
 await act("arena:night");await loaded();
 assert.equal(await get(()=>document.querySelector("#front canvas").dataset.floor),"night");
 await act("venues");await act("venue:BKN");await act("host-here");await loaded();
 assert.deepEqual(await get(()=>[...Courtline.sides,Courtline.cfg.arena]),["BKN","LAL","main"]);
 ok("distinct floors and 3D views, resource disposal, no played games, home/visitor swap and night court");
 await get(()=>{
   const e=new GameEngine();e.newGame("GSW");const away=e.fixtures()[0].away;e.newGame(away);
   Courtline.dynasty(e);
 });
 await loaded();
 const host=await get(()=>Courtline.gmGame.game.home);
 assert.equal(await get(()=>Courtline.gmGame.userHome),false);
 assert.equal(await get(()=>document.querySelector("#front canvas").dataset.venue),host);
 await act("venues");await ready();assert.equal(await get(()=>Courtline.venueId),host);
 await act("venue-step:1");await ready();assert.equal(await p.locator('[data-do="host-here"]').count(),0);
 await press("Escape");await act("tip");await p.waitForFunction(()=>Courtline.match&&!Courtline.busy);
 assert.ok((await p.locator(".intro-rule").textContent()).includes(VENUES[host].name));
 assert.equal(await get(()=>Courtline.match.cfg.homeSide),1);
 const homeTeam=CLUBS.find(c=>c.id===host);
 assert.equal(await get(()=>Courtline.view.athletes.appearance[5].kit),kitColors(homeTeam,true,homeTeam).kit);
 await press("Enter");
 for(let i=0;i<4;i++)await press("KeyC");
 await p.waitForFunction(()=>Courtline.view.settings.camera==="aerial");
 await p.waitForTimeout(710);
 const results=await get(()=>{
   const a=Courtline,v=a.view;
   return {y:v.camera.position.y,gl:v.renderer.getContext().getError(),t:a.match.elapsed};
 });
 assert.ok(results.y>20&&results.t>0&&results.gl===0,JSON.stringify(results));
 if(cap)await p.screenshot({path:join(cap,"aerial.png")});
 ok("scheduled away match locks host, home kit, broadcast venue and aerial play");
 assert.deepEqual(faults,[]);
 ok("no external asset requests or page/console errors");
}finally{await browser.close()}
