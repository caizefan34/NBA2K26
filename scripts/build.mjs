import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {CLUBS} from '../src/clubs.js';
import {copyFile,mkdir,readFile,writeFile,stat} from 'node:fs/promises';
import {join} from 'node:path';
await mkdir("assets",{recursive:true});
await mkdir("licenses",{recursive:true});
for(const [family,name,weight] of [["anton","anton",400],["barlow-condensed","barlow",600],["barlow-condensed","barlow-bold",800]]){
 const home="node_modules/@fontsource/"+family;
 await copyFile(join(home,"files",`${family}-latin-${weight}-normal.woff2`),"assets/"+name+".woff2");
 await copyFile(join(home,"LICENSE"),"licenses/"+family+".txt");
}
await copyFile("node_modules/@fontsource/anton/files/anton-latin-ext-400-normal.woff2","assets/anton-ext.woff2");
await copyFile("node_modules/three/LICENSE","licenses/three.txt");
// Data URLs keep the SVGs usable as WebGL textures even under file://.
const filesByClub=JSON.parse(await readFile("src/emblems/sources.json","utf8"));
const marks={};
for(const {id} of [...CLUBS,{id:"NBA"}]){
 const bytes=await readFile("src/emblems/"+id+".svg");
 if(createHash("sha256").update(bytes).digest("hex")!==filesByClub[id]?.sha256)
   throw Error("Unexpected emblem data for "+id);
 marks[id]="data:image/svg+xml;base64,"+bytes.toString("base64");
}
await build({define:{__COURTLINE_MARKS__:JSON.stringify(marks)},entryPoints:["main.js"],bundle:true,minify:!process.argv.includes("--debug"),format:"iife",
  loader:{".bin":"binary",".webp":"dataurl"},target:["chrome110","firefox115","safari17"],charset:"utf8",
  outfile:"game.bundle.js",legalComments:"inline",banner:{js:"/*! Courtline 27 - compiled from main.js and src. See ASSETS.md for licenses. */"}});
const html=await readFile("index.html","utf8");
const files=[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>m[1]);
for(const file of files)await stat(file);
console.log("Built game.bundle.js",Math.round((await stat("game.bundle.js")).size/1024),"KiB");
