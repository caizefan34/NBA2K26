// Optional rebuild. Keep the regions addressed by the three render meshes only.
// Input is the CC0 skins02_cc0.zip described in ASSETS.md. No network requests.
import {chromium} from "playwright-core";
import {existsSync,readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
const archive=process.argv[2];
if(!archive)throw Error("Usage: node scripts/surfaces.mjs <skins02_cc0.zip>");
const sum=createHash("sha256").update(readFileSync(archive)).digest("hex");
if(sum!=="1613f1ef3afca53094511d26620ed7cf1d2dedc29ed3d384d60bdebe250698ae")
  throw Error("Unexpected texture pack. Check the version and licence before rebuilding.");
const files={
  amber:"mindfront_aksel_skin/Aksel_Skin_diffuse.png",
  amberN:"mindfront_aksel_skin/Aksel_Skin_NRM.png",
  umber:"mindfront_skin_male_african_middleage/skin_male_african_middleage.png",
  umberN:"mindfront_skin_male_african_middleage/skin_male_african_middleage_NRM.png"
};
const executablePath=[process.env.CHROME_PATH,"C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe","/usr/bin/google-chrome","/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(p=>p&&existsSync(p));
if(!executablePath)throw Error("Set CHROME_PATH to Chrome or Edge");
mkdirSync("src/maps",{recursive:true});
const b=await chromium.launch({headless:true,executablePath});
try{
 const page=await b.newPage();
 const raw=Buffer.concat(["head","arms","legs"].map(k=>readFileSync("src/"+k+"-uv.bin")));
 await page.evaluate(data=>{
   const q=new Uint16Array(Uint8Array.from(atob(data),n=>n.charCodeAt(0)).buffer);
   const mask=document.createElement("canvas");mask.width=mask.height=2048;
   const c=mask.getContext("2d");c.lineWidth=13;c.lineJoin="round";
   for(let i=0;i<q.length;i+=8){
     c.beginPath();
     for(let j=i;j<i+8;j+=2)c.lineTo(q[j]*2048/65535,2048-q[j+1]*2048/65535);
     c.closePath();c.fill();c.stroke();
   }
   window.uvMask=mask;
 },raw.toString("base64"));
 for(const [key,name] of Object.entries(files)){
   const bytes=execFileSync(process.env.PYTHON||"python",["-c",
    "import sys,zipfile; sys.stdout.buffer.write(zipfile.ZipFile(sys.argv[1]).read(sys.argv[2]))",
    archive,"skins/"+name],{maxBuffer:12*1024*1024});
   const result=await page.evaluate(async ({data,normal})=>{
     const img=new Image();img.src="data:image/png;base64,"+data;await img.decode();
     const dst=document.createElement("canvas");dst.width=dst.height=2048;
     const ctx=dst.getContext("2d",{willReadFrequently:true});
     ctx.drawImage(window.uvMask,0,0);ctx.globalCompositeOperation="source-in";ctx.drawImage(img,0,0);
     const colors=ctx.getImageData(0,0,2048,2048).data;
     const mean=[0,0,0];let count=0;
     for(let i=0;i<colors.length;i+=4){
       if(colors[i+3]<251)continue;
       for(let k=0;k<3;k++)mean[k]+=colors[i+k];count++;
     }
     ctx.globalCompositeOperation="destination-over";ctx.fillStyle=normal?"#8080ff":"#785039";ctx.fillRect(0,0,2048,2048);
     return {mean:mean.map(v=>Math.round(v/count)),uri:dst.toDataURL("image/webp",normal?.92:.945).split(",")[1]};
   },{data:bytes.toString("base64"),normal:key.endsWith("N")});
   const packed=Buffer.from(result.uri,"base64");
   writeFileSync("src/maps/"+key+".webp",packed);
   console.log(key,result.mean,packed.length,"bytes");
 }
}finally{await b.close()}
