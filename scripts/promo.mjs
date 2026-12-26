// Rebuild the original, pre-rendered menu artwork. No snapshots, network or photo assets.
import {chromium} from "playwright-core";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {existsSync} from "node:fs";
import {build} from "esbuild";
const options=[process.env.CHROME_PATH,"C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe","/usr/bin/google-chrome","/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"];
const executablePath=options.find(p=>p&&existsSync(p));
if(!executablePath)throw Error("Set CHROME_PATH to Chrome or Edge");
const b=await chromium.launch({headless:true,executablePath});
try{
 const page=await b.newPage();
 await page.setContent('<!doctype html><html><body></body></html>');
 await page.evaluate(async data=>{
   const font=new FontFace("ClType","url(data:font/woff2;base64,"+data+")");
   document.fonts.add(await font.load());
 },(await readFile("assets/anton.woff2")).toString("base64"));
 const res=await build({entryPoints:["scripts/art/paint.js"],bundle:true,format:"iife",globalName:"Art",write:false});
 await page.addScriptTag({content:res.outputFiles[0].text});
 const names=process.argv.length>2?process.argv.slice(2):await page.evaluate(()=>Object.keys(Art.posters));
 await mkdir("assets/arena",{recursive:true});
 for(const name of names){
   const url=await page.evaluate(name=>Art.render(name),name);
   const bytes=Buffer.from(url.split(",")[1],"base64");
   if(!url.startsWith("data:image/webp")||bytes.length<1000)throw Error(name);
   await writeFile("assets/arena/"+name+".webp",bytes);
   console.log(name,Math.round(bytes.length/1024)+" KiB");
 }
}finally{await b.close()}
