import {translated} from "./names.js";

// The 3D pickup game uses uniforms. Player names come exclusively from
// the statistical roster, which uses a diagram in the arena.
export function uniformName(team,number){
 return {uid:team.id+"-"+number,name:team.name+" "+number+" 号",tag:team.name,shirt:team.id};
}
const rating=n=>Math.max(55,Math.min(99,Math.round(n)));
const display=n=>Object.hasOwn(translated,n)?translated[n]:n;
function shortName(full){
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
   const {three,fg,mins,attempt3}=line;
   const height=r.cm||null;
   const uid=club.id+"-"+(r.espn||r.id);
   const role=perimeter?(pos==="SG"?1:0):big?4:height>202?3:2;
   const strength=Number.isFinite(r.off)?r.off:r.ovr;
   // Game attributes are estimates. Missing source stats stay missing in
   // the profile. Regress low-volume percentages toward league averages.
   const reliability=Math.min(1,(r.snapshotStats?.[3]||0)/16);
   const shot=three==null?0:(three-35)*Math.min(1,(attempt3||0)/4)*reliability;
   const touch=fg==null?0:(fg-47)*Math.min(1,(mins||0)/22)*reliability;
   return {uid,fullName,name,tag:shortName(name),pos,espn:r.espn||null,
     number:r.jersey==null||r.jersey===""?"—":String(r.jersey),snapshotStats:r.snapshotStats||null,
     age:r.age||null,cm:height,kg:line.kg||null,ovr:r.ovr,
     height:(height||(big?210:perimeter?191:201))/100,starter:i<n,role,face:0,sculpt:role,
     shoot:rating(.82*strength+.18*r.ovr+shot*.6+(perimeter?3:big?-7:0)),
     finish:rating(.55*strength+.45*r.ovr+touch*.45+(big?5:perimeter?-2:1)),
     def:rating(r.def),speed:rating(.36*r.ovr+52-((r.age||26)-26)*.23+(perimeter?5:big?-4:1))};
 });
 const counts=new Map();
 for(const p of list)counts.set(p.tag,(counts.get(p.tag)||0)+1);
 for(const p of list)if(counts.get(p.tag)>1)p.tag=p.name;
 return list;
}
