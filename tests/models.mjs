// Stress-test repeated rig changes and scene disposal using a real WebGL context.
import {chromium} from "playwright-core";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const executablePath=[process.env.CHROME_PATH,"C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe","/usr/bin/google-chrome","/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(p=>p&&existsSync(p));
if(!executablePath)throw Error("Set CHROME_PATH");
const browser=await chromium.launch({headless:true,executablePath,args:["--enable-webgl","--enable-unsafe-swiftshader"]});
try{
 const errors=[];
 const p=await browser.newPage({viewport:{width:1100,height:671}});
 p.on("pageerror",e=>errors.push(e.message));
 p.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,240))});
 await p.addInitScript(()=>localStorage.setItem("cl27-settings",JSON.stringify({photos:false,volume:0})));
 await p.goto(process.env.GAME_URL||pathToFileURL(resolve("index.html")).href);
 await p.locator('[data-do="practice"]').click();
 await p.locator('[data-do="studio"]').click();
 await p.waitForFunction(()=>!Courtline.busy&&Courtline.studio);
 const counts=[],profiles=new Set(),start=Date.now();
 for(let i=0;i<150;i++){
   const result=await p.evaluate(i=>{
     const a=window.Courtline;
     a.look.team=Math.floor(i/5);a.look.role=i%5;
     a.studio.turn=Math.sin(i)*1.1;a.studio.zoom=[0,.53,1][i%3];
     a.updateLook();a.studio.draw(.3);
     const v=a.view,r=v.renderer,gl=r.getContext();
     const invalid=v.scene.children.some(o=>!o.matrixWorld.elements.every(Number.isFinite));
     return {...r.info.memory,invalid,profile:a.studio.player.sculpt,glError:gl.getError(),rendered:r.info.render.triangles};
   },i);
   assert.ok(result.rendered>1200);assert.equal(result.glError,0);assert.equal(result.invalid,false);
   profiles.add(result.profile);counts.push(result);
   if((i+1)%30===0)console.log(i+1,"profiles",result.geometries,"geometries",result.textures,"textures");
 }
 assert.equal(profiles.size,150);
 const cleared=await p.evaluate(()=>{
   const a=window.Courtline;
   a.back();return {...a.view.renderer.info.memory};
 });
 console.log("cleared",cleared,"elapsed",(Date.now()-start)/1000,"s");
 assert.ok(cleared.geometries<=2&&cleared.textures<=2);
 assert.deepEqual(errors,[]);
 console.log("All 150 position models rendered");
}finally{await browser.close()}