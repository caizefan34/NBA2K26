// Menu portrait rendered locally from the same mesh and fabric as the court.
import {chromium} from "playwright-core";
import {writeFile} from "node:fs/promises";
import {existsSync} from "node:fs";
import {pathToFileURL} from "node:url";
const executablePath=[process.env.CHROME_PATH,"C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe","/usr/bin/google-chrome","/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(p=>p&&existsSync(p));
if(!executablePath)throw Error("Set CHROME_PATH to Chrome or Edge");
const b=await chromium.launch({headless:true,executablePath,args:["--enable-unsafe-swiftshader"]});
try{
 const page=await b.newPage({viewport:{width:760,height:1000}});
 await page.addInitScript(()=>localStorage.setItem("cl27-settings",'{"photos":false,"volume":0}'));
 await page.goto(pathToFileURL("index.html").href);
 await page.waitForFunction(()=>window.Courtline?.page==="home");
 const url=await page.evaluate(async()=>{
    const a=Courtline;a.act("practice");await a.load3D("studio");
    a.look.team=0;a.look.role=2;a.updateLook();
    a.studio.zoom=.542;a.studio.turn=-.58;a.studio.draw(.5);
    return a.view.canvas.toDataURL("image/webp",.97);
 });
 const bytes=Buffer.from(url.split(",")[1],"base64");
 if(!url.startsWith("data:image/webp")||bytes.length<1000)throw Error("Blank portrait");
 await writeFile("assets/arena/pro.webp",bytes);
 console.log("pro",Math.round(bytes.length/1024)+" KiB");
}finally{await b.close()}