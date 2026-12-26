// Smoke test the staged Pages build or the public URL in a fresh browser profile.
import assert from "node:assert/strict";
import {once} from "node:events";
import {existsSync, mkdirSync} from "node:fs";
import {join} from "node:path";
import {chromium} from "playwright-core";
import {localServer} from "../scripts/serve.mjs";
import {CLUBS} from "../src/clubs.js";

const exe=[process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(x=>x&&existsSync(x));
if(!exe)throw Error("Set CHROME_PATH to an installed browser with MP4 support");
const captures=process.env.CAPTURE_DIR;
if(captures)mkdirSync(captures,{recursive:true});
const browser=await chromium.launch({executablePath:exe,headless:true});
const server=process.env.GAME_URL?null:localServer("build/site");
try{
  if(server)await once(server.listen(0,"127.0.0.1"),"listening");
  const base=process.env.GAME_URL||`http://127.0.0.1:${server.address().port}/`;
  const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:"reduce"});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`)});
  await page.addInitScript(()=>localStorage.setItem("cl27-settings",JSON.stringify({photos:false,volume:0})));
  const res=await page.goto(new URL("highlights/",base).href,{timeout:60000});
  assert.equal(res.status(),200);
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.locator(".court").count(),30);
  assert.deepEqual(await page.locator(".court").evaluateAll(nodes=>nodes.map(n=>n.hash)),
    CLUBS.map(x=>"#arenas-"+x.id));
  await page.waitForFunction(()=>document.querySelector("video").readyState>=1);
  assert.equal(await page.evaluate(()=>document.querySelector("video").duration),21);
  for(const width of [1440,1024,768,390,320]){
    await page.setViewportSize({width,height:width>1000?960:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Overflow at ${width}`);
    if(captures)await page.screenshot({path:join(captures,`showcase-${width}.png`)});
  }
  console.log("PASS desktop, tablet and phone layouts");
  await page.setViewportSize({width:1440,height:960});
  for(const cue of await page.locator(".cues button").all()){
    const time=Number(await cue.getAttribute("data-frame"))/30;
    await cue.click();
    await page.waitForFunction(t=>{
      const v=document.querySelector("video");
      return !v.seeking&&!v.paused&&v.readyState>=2&&v.currentTime>=t&&v.currentTime<t+1;
    },time);
    await page.evaluate(()=>document.querySelector("video").pause());
    assert.equal(await cue.getAttribute("aria-current"),"true");
  }
  console.log("PASS video playback and 6 chapter jumps");
  await page.evaluate(()=>{for(const x of document.querySelectorAll(".court img"))x.loading="eager"});
  await page.waitForFunction(()=>[...document.querySelectorAll(".court img")].every(x=>x.naturalWidth>0),null,{timeout:90000});
  await page.locator("#arenas").evaluate(el=>el.scrollIntoView());
  if(captures)await page.screenshot({path:join(captures,"showcase-courts.png")});
  for(const q of ["勇士","__no_match__","gsw","Chase Center","Golden State","旧金山"]){
    await page.locator("input").fill(q);
    assert.equal(await page.locator(".court:visible").count(),q==="__no_match__"?0:1);
  }
  await page.locator(".court:visible").click();
  await page.waitForFunction(()=>window.Courtline?.modal==="venues");
  assert.equal(await page.evaluate(()=>Courtline.venueId),"GSW");
  assert.deepEqual(errors,[]);
  console.log("PASS 30 arena images, search and direct game link");
}finally{
  await browser.close();
  if(server)server.close();
}
