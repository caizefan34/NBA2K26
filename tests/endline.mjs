// Real keyboard controls plus deterministic framing and rendering checks.
// The framing sweep advances simulation and projects world points without
// allocating render targets per tick. Each club then plays a real WebGL scene.
import {chromium} from "playwright-core";
import assert from "node:assert/strict";
import {existsSync,mkdirSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {CLUBS} from "../src/clubs.js";
import {RIM} from "../src/court.js";
import {cameras} from "../src/views.js";
const executablePath=[process.env.CHROME_PATH,"C:/Program Files/Google/Chrome/Application/chrome.exe",
 "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe","/usr/bin/google-chrome","/usr/bin/chromium",
 "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(f=>f&&existsSync(f));
if(!executablePath)throw Error("Set CHROME_PATH");
const cap=process.env.CAPTURE_DIR;
if(cap)mkdirSync(cap,{recursive:true});
const width=Number(process.env.WIDTH||1280),height=Math.round(width*9/16);
const browser=await chromium.launch({headless:true,executablePath,args:["--enable-webgl","--enable-unsafe-swiftshader"]});
try{
 const p=await browser.newPage({viewport:{width,height}});
 const errors=[],frames=new Set();
 p.on("pageerror",e=>errors.push(e.message));
 p.on("console",e=>{if(e.type()==="error")errors.push(e.text().slice(0,240))});
 const entry=process.env.GAME_URL||pathToFileURL(resolve("index.html")).href;
 p.on("request",r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(entry).origin)errors.push(r.url())});
 await p.addInitScript(quality=>localStorage.setItem("cl27-settings",JSON.stringify({
   photos:false,volume:0,quality,hints:false,jumpBall:false,camera:"default",opening:false
 })),Number(process.env.QUALITY||1));
 await p.goto(entry);
 const get=fn=>p.evaluate(fn);
 const act=id=>p.locator('[data-do="'+id+'"]:not([inert] *)').first().click();
 const press=k=>p.keyboard.press(k);
 await act("quick");await act("tip");
 await p.waitForFunction(()=>Courtline.match?.elapsed>0);
 await press("KeyB");
 await p.waitForFunction(()=>Courtline.view.camera.userData.endline===1);
 assert.match(await p.locator("#situation").textContent(),/↑/);
 const start=await get(()=>Courtline.match.owner.x);
 await p.keyboard.down("KeyW");
 await p.waitForFunction(x=>Courtline.match.units[0].x>x+.17,start);
 await p.keyboard.up("KeyW");await press("KeyB");
 await p.waitForFunction(()=>Courtline.view.settings.camera==="default");
 await press("Escape");
 assert.equal(await p.locator(".instant-camera button").count(),cameras.length);
 await act("camera-mode:baseline");
 assert.equal(await get(()=>Courtline.view.camera.userData.endline),1);
 const sizes=[[1920,1080],[1366,768],[844,390],[667,375],[390,844],[320,640]];
 for(const [w,h] of sizes){
   await p.setViewportSize({width:w,height:h});
   const overflow=await get(()=>[...document.querySelectorAll(".instant-camera button")].filter(b=>{
     const r=b.getBoundingClientRect();return r.left<0||r.right>innerWidth+1||b.scrollWidth>b.clientWidth+1;
   }).map(b=>b.textContent));
   assert.deepEqual(overflow,[],"Pause menu at "+w+"x"+h+" "+overflow.join("/"));
 }
 await p.setViewportSize({width,height});
 await act("settings");
 for(const [w,h] of sizes){
   await p.setViewportSize({width:w,height:h});
   const overflow=await get(()=>[...document.querySelectorAll('.preferences [data-do^="camera-mode:"]')].filter(b=>{
     const r=b.getBoundingClientRect();return r.left<0||r.right>innerWidth+1||b.scrollWidth>b.clientWidth+1;
   }).map(b=>b.textContent));
   assert.deepEqual(overflow,[],"Settings at "+w+"x"+h+" "+overflow.join("/"));
 }
 await p.setViewportSize({width,height});await act("close");
 console.log("PASS B, W, second B, pause presets and settings at",sizes.length,"window sizes");
 await get(()=>{Courtline.loop=()=>{}});
 const sweeps=await p.evaluate(rim=>{
   const a=Courtline,v=a.view,cam=v.camera,ratio=cam.aspect,results=[];
   for(const [aspect,step] of [[16/9,1],[16/10,2],[4/3,2],[19/9,2],[9/16,2]]){
     cam.aspect=aspect;cam.updateProjectionMatrix();v.opening=0;
     let min=1,count=0;
     const test=(x,y,z,m)=>{
       const proj=v.project(x,y,z),u=proj.x/innerWidth,h=proj.y/innerHeight;
       const margin=Math.min(u,1-u,h,1-h);
       if(!(margin>0&&Math.abs(proj.depth)<1))throw Error(JSON.stringify({x,y,z,proj,aspect,time:m.elapsed}));
       count++;min=Math.min(min,margin);
     };
     for(let seed=1;seed<=3;seed++){
       const m=new a.match.constructor({seed,players:0,period:60,periods:2,n:5,clubs:a.match.cfg.clubs});
       v.first=true;
       for(let i=0;i<16000&&m.phase!=="final";i++){
         m.step([{},{}]);if(i%step)continue;
         v.frame(m,step/60,"baseline",null);
         if(m.phase!=="live"&&m.phase!=="free")continue;
         const b=m.ball,o=m.owner;
         if(o){test(o.x,0,o.z,m);test(o.x,2,o.z,m)}
         if(b.type!=="loose")test(b.x,b.y,b.z,m);
         if((m.poss?-1:1)*b.x>0)test(m.poss?-rim:rim,3.048,0,m);
       }
       if(m.phase!=="final")throw Error("Incomplete camera sweep");
     }
     results.push([aspect.toFixed(2),count,min.toFixed(3)]);
   }
   cam.aspect=ratio;cam.updateProjectionMatrix();
   return results;
 },RIM);
 console.log("PASS 5 camera aspects, projected points and minimum margins",JSON.stringify(sweeps));
 await get(()=>{Courtline.hideModal();Courtline.clearPlay();Courtline.home()});
 const rivals="LAL GSW|BOS NYK|BKN PHI|CLE TOR|WAS CHA|ORL MIA|ATL DET|IND MIL|CHI MIN|PHX LAC|UTA DEN|POR SAC|SAS DAL|HOU OKC|MEM NOP";
 const road=Object.fromEntries(rivals.split("|").flatMap(pair=>{const [a,b]=pair.split(" ");return [[a,b],[b,a]]}));
 for(const {id,index} of CLUBS){
   assert.ok(road[id],id);
   const shot=await p.evaluate(async({id,index,away})=>{
     const a=Courtline;
     a.quick();a.sides=[id,away];a.cfg.camera="baseline";a.cfg.arena="main";
     const clock=Date.now;
     Date.now=()=>161+index;
     try{await a.load3D("game")}finally{Date.now=clock}
     a.ready=0;
     const v=a.view,m=a.match;
     // Same play from different venues. The inputs go to the simulation;
     // no ball, athlete transforms, positions, ratings or scores are edited.
     for(let i=0;i<32;i++)m.step([i<15?{x:1,z:-.6,sprint:true}:{z:1,move:i===17},{}]);
     for(let i=0;i<32;i++)m.step([{shoot:true},{}]);
     m.drain();v.first=true;v.render(m,1/60);a.hud.update();
     const gl=v.renderer.getContext(),uri=v.renderer.domElement.toDataURL("image/webp",.922);
     return {uri,active:v.camera.userData.endline,error:gl.getError(),names:m.cfg.clubs.map(c=>c.id),n:m.all.length};
   },{id,index,away:road[id]});
   assert.deepEqual(shot.names,[id,road[id]]);assert.equal(shot.active,1);
   assert.equal(shot.n,10);assert.equal(shot.error,0);
   const bytes=Buffer.from(shot.uri.split(",")[1],"base64");assert.ok(bytes.length>9000);
   frames.add(createHash("sha256").update(bytes).digest("hex"));
   if(cap)writeFileSync(join(cap,id+"-live.webp"),bytes);
   const memory=await get(()=>{
     const a=Courtline;a.clearPlay();a.home();
     return [a.view.renderer.info.memory.geometries,a.view.renderer.info.memory.textures,a.view.camera.userData.endline];
   });
   assert.ok(memory[0]<=2&&memory[1]<=3&&memory[2]===0,JSON.stringify(memory));
   if(frames.size%10===0)console.log("PASS",frames.size,"live home courts, ten players, scene disposal");
 }
 assert.equal(frames.size,30);assert.deepEqual(errors,[]);
 assert.equal(await get(()=>localStorage.getItem("cl27-record")),null);
 console.log("PASS no outside requests, game errors, or changes in match records");
}finally{await browser.close()}
