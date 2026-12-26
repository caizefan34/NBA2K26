// Only copy game files. Never publish build artifacts, profiles, test inputs or the source cache.
import path from "node:path";
import {cp,mkdir,writeFile,readFile} from "node:fs/promises";
const root=path.resolve("build/site");
await mkdir(root,{recursive:true});
const files=["index.html","game.bundle.js","rosters.js","data.js","playoff-schedule.js","engine.js",
  "save.js","broadcast.js","ui.js","styles.css","game.css","courtside.css","exhibition.css","franchise.css","rotation.css","director.css","career.css","films.css","assets","licenses","ASSETS.md","src/emblems/sources.json"];
for(const file of files){
  await cp(file,path.join(root,file),{recursive:true});
}
await writeFile(path.join(root,".nojekyll"),"");
for(const [,file] of (await readFile("index.html","utf8")).matchAll(/(?:src|href)="([^"]+)"/g)){
  if(!files.includes(file.split("/")[0]))throw new Error("Missing file "+file);
}
console.log("Static site ready.");
