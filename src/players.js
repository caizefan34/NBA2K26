import {translated} from "./names.js";

import {ability} from "./scouting.js";
import {courtName} from "./court-names.js";

// A shared family name is a uniform label, independent of the NBA records.
export function uniformName(team,number){
 const [shirt,tag]=courtName(team.id,number);
 return {uid:team.id+"-"+number,name:tag,tag,shirt};
}
// Store names as text. An older dynasty may contain players outside the
// snapshot, so preserve compound surnames and suffixes in the fallback.
export function shirtLabel(p,details=globalThis.window?.NBA_SNAPSHOT?.details){
 const line=details?.[p.espn];
 if(line?.shirt)return line.shirt;
 const name=String(p.fullName||p.name||"").trim();
 if(!name)return "—";
 if(name==="Yang Hansen")return "YANG";
 const last=name.match(/(?:\b(?:da|de|del|dos|van|von|Jones)\s+)?\S+(?:\s+(?:Jr\.?|Sr\.?|II|III|IV))?$/i);
 return (last?.[0]||name).toUpperCase();
}
export function leagueName(p){
 return globalThis.window?.NBA_SNAPSHOT?.details?.[p.espn]?.leagueName||p.fullName||p.name||"";
}
const display=n=>Object.hasOwn(translated,n)?translated[n]:n;
export function shortName(full){
 if(full.includes("·"))return full.split("·").pop();
 if(!/[a-z]/i.test(full))return full;
 return full.replace(/ (Jr\.?|II|III|IV|Sr\.?)$/i,"").trim().split(" ").pop();
}
// The roster's own immutable ID follows an entry even if its uniform
// is 0, 00, unknown, or another transaction leaves a duplicate number.
export function matchRoster(club,chosen,roster,details={}){
 const eligible=roster.filter(p=>!p.injury&&!chosen.some(q=>q.id===p.id)).sort((a,b)=>b.ovr-a.ovr);
 const n=chosen.length;
 const list=[...chosen,...eligible].map((r,i)=>{
   const fullName=r.name,name=display(fullName);
   const pos=r.pos||"—",perimeter=pos.includes("G"),big=pos.includes("C");
   const line=details[r.espn]||{};
   const height=r.cm||null;
   const uid=club.id+"-"+(r.espn||r.id);
   const role=perimeter?(pos==="SG"?1:0):big?4:height>202?3:2;
   return {uid,fullName,name,tag:shortName(name),pos,espn:r.espn||null,backName:shirtLabel(r,details),
     number:r.jersey==null||r.jersey===""?"—":String(r.jersey),snapshotStats:r.snapshotStats||null,
     age:r.age||null,cm:height,kg:line.kg||null,ovr:r.ovr,
     height:(height||(big?210:perimeter?191:201))/100,starter:i<n,role,face:0,sculpt:role,
     ...ability(r,line)};
 });
 const counts=new Map();
 for(const p of list)counts.set(p.tag,(counts.get(p.tag)||0)+1);
 for(const p of list)if(counts.get(p.tag)>1)p.tag=p.name;
 return list;
}
