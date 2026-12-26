// Exercise the offline jersey viewer, roster spelling, and GL lifetimes. No remote requests,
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
 const inspect=async q=>{
    await p.fill("#db-q",q);await key("Enter");
    await wait("Courtline.modal==='card'");
    await key("u");await wait("Courtline.uniform?.root.dataset.render==='3d'");
 };
 const code=()=>evaluate(()=>Courtline.uniform.kit.fabric.map.name);
 await inspect("Luka Dončić");
 assert.equal(await code(),"DONČIĆ #77");
 await key("f");
 assert.equal(await evaluate(()=>Courtline.uniform.yaw),0);
 await key("v");assert.equal(await evaluate(()=>Courtline.uniform.dark),false);
 const box=await p.locator(".kit-stand canvas").boundingBox();
 const px=box.x+box.width*.44,py=box.y+box.height*.5;
 await p.mouse.move(px,py);await p.mouse.down();
 await p.mouse.move(px+85,py+36,{steps:4});await p.mouse.up();await p.mouse.wheel(0,-40);
 await wait("Courtline.uniform.zoom>1&&Courtline.uniform.yaw>.2&&Courtline.uniform.pitch>.05");
 await act("shirt-reset");
 assert.deepEqual(await evaluate(()=>[Courtline.uniform.zoom,Courtline.uniform.yaw]),[1,Math.PI]);
 await evaluate(()=>controller.connected=true);await pad(5);
 assert.notEqual(await code(),"DONČIĆ #77");await pad(4);assert.equal(await code(),"DONČIĆ #77");
 await pad(2);assert.equal(await evaluate(()=>Courtline.uniform.yaw),0);
 await evaluate(()=>controller.connected=false);
 await key("Escape");assert.equal(await evaluate(()=>Courtline.modal==="card"&&!Courtline.uniform),true);
 await key("Escape");
 await inspect("Gilgeous-Alexander");
 assert.equal(await code(),"GILGEOUS-ALEXANDER #2");
 for(const size of sizesWide){
   await resize(size);await bounds(".kit-room",".kit-split",".kit-stand",".kit-id",".kit-info",".kit-cycle",".kit-controls",".kit-tag",".kit-info .go");
   const dims=await evaluate(()=>{const canvas=Courtline.uniform.canvas;return [canvas.clientWidth,canvas.clientHeight]});
   assert.ok(Math.min(...dims)>=137,JSON.stringify([size,dims]));
 }
 await key("Escape");await key("Escape");
 await resize([1040,585]);await p.fill("#db-q","");
 check("Card, pointer drag, zoom, keyboard, controller, accent marks and longest name at",sizesWide.length,"sizes");
 const clubs=await evaluate(()=>[...new Set(Courtline.dbList.map(q=>q.teamId))]);
 assert.equal(clubs.length,30);
 const prints=[],ids=new Set();
 for(const club of clubs){
   await p.evaluate(club=>{const a=Courtline;a.card(a.dbList.find(q=>q.teamId===club));a.act("shirt-view")},club);
   await wait("Courtline.uniform?.root.dataset.render==='3d'");
   const rows=await evaluate(async()=>{
     const room=Courtline.uniform,renderer=room.renderer,initial=room.index,r=[];
     const gl=renderer.getContext();
     for(let i=0;i<room.list.length;i++){
       const p=room.player,d=window.NBA_SNAPSHOT.details[p.espn];
       const map=room.kit.fabric.map,plate=room.find(".kit-flat .collector");
       const band=room.root.dataset;
       if(!d.shirt||[d.shirt,plate.dataset.print,band.print,room.find(".kit-tag strong").textContent].some(n=>n!==d.shirt))throw Error(p.name+" name");
       if(band.number!==plate.dataset.number||band.number!==String(p.jersey||"—"))throw Error(p.name+" number");
       if(map.name!==d.shirt+" #"+band.number||map.image.width!==2048||map.image.height!==1024)throw Error(p.name+" map");
       r.push([p.espn,map.name]);
       if(i===0){
         const outfit=room.kit.trim.color.getHexString();
         room.act("light");room.act("front");
         if(room.kit.fabric.map===map||room.kit.fabric.map.name!==map.name||room.dark)throw Error(p.name+" alternate");
         room.act("color");room.act("back");
         if(outfit!==room.kit.trim.color.getHexString())throw Error("trim");
       }
       if(gl.getError()||renderer.info.memory.textures>1)throw Error("GPU lifetime "+p.name);
       room.act("next");
       if(i%5===0)await new Promise(requestAnimationFrame);
     }
     if(room.index!==initial)throw Error("roster navigation");
     const info=renderer.info.memory;
     Courtline.back();Courtline.back();
     if(info.textures||info.geometries||Courtline.uniform)throw Error("Viewer cleanup");
     return r;
   });
   for(const [id,shirt] of rows){ids.add(id);prints.push(shirt)}
 }
 assert.equal(prints.length,526);assert.equal(ids.size,526);
 for(const name of ["YANG #16","CURRY #30","DONČIĆ #77","JOKIĆ #15","DA SILVA #23","BUTLER III #10","DE LARREA #55","TRENT JR. #5","JONES GARCIA #25"])assert.ok(prints.includes(name),name);
 assert.ok(prints.some(q=>q.endsWith(" #00"))&&prints.some(q=>q.endsWith(" #0")));
 assert.equal(prints.filter(q=>q.endsWith(" #—")).length,3);
 check("526 back prints from 30 clubs with alternate strips, no retained viewer textures or geometries");
 await evaluate(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(k,...args){
      if(k==="webgl2"&&this.closest(".kit-stand"))return null;
      return original.call(this,k,...args);
    };
    Courtline.card(Courtline.dbList.find(p=>p.name==="Yang Hansen"));Courtline.act("shirt-view");
 });
 await wait("Courtline.uniform?.root.dataset.render==='flat'");
 assert.equal(await p.locator(".kit-flat .collector").getAttribute("data-print"),"YANG");
 assert.equal(await p.locator(".kit-flat .collector").isVisible(),true);
 await act("shirt-light");await key("Escape");await key("Escape");
 assert.deepEqual(faults,[]);
 check("No WebGL 2 fallback, return to records, no remote requests");
} finally {await browser.close()}
