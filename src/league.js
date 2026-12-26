import {CLUBS,CLUB,clamp} from './clubs.js';

export const rosterDate=window.NBA_SNAPSHOT.date;
export const count=Object.values(window.NBA_SNAPSHOT.rosters).flat().length;
export const positionNames={G:"后卫",F:"前锋",C:"中锋",PG:"控球后卫",SG:"得分后卫",SF:"小前锋",PF:"大前锋","G-F":"锋卫","F-G":"锋卫","F-C":"内线","C-F":"内线"};
import {translated} from './names.js';
const nicknames={
  "LeBron James":"詹皇 老詹 LBJ 勒布朗詹姆斯", "Stephen Curry":"萌神 库日天 斯蒂芬库里", "Kevin Durant":"KD 阿杜 杜少",
  "Giannis Antetokounmpo":"字母哥 扬尼斯阿德托昆博", "Luka Doncic":"东契奇 胖77 Luka Dončić",
  "Nikola Jokic":"约老师 约基奇 Nikola Jokić", "Shai Gilgeous-Alexander":"SGA 亚历山大",
  "Anthony Davis":"浓眉 浓眉哥 AD","Anthony Edwards":"华子 蚁人", "James Harden":"大胡子 登哥",
  "Joel Embiid":"大帝", "Victor Wembanyama":"文班 斑马 Wemby", "Paul George":"泡椒 PG13",
  "Kawhi Leonard":"小卡 卡哇伊", "Klay Thompson":"汤神 佛祖", "Damian Lillard":"利指导",
  "Zion Williamson":"锡安 胖虎", "Derrick White":"小白", "Jayson Tatum":"塔图姆 獭兔", "Yang Hansen":"杨瀚森 Hansen Yang",
  "Kyle Anderson":"凯尔安德森", "Kyrie Irving":"欧文 欧神仙", "Jimmy Butler III":"巴特勒 吉巴",
};
export const aliases=p=>nicknames[p.name]||"";
export const localName=name=>Object.hasOwn(translated,name)?translated[name]:name;
const tokenizer=new RegExp(Object.keys(translated).sort((a,b)=>b.length-a.length).map(n=>n.replaceAll(".","[.]")).join("|"),"g");
export const localText=text=>String(text).replace(tokenizer,localName);
export const label=p=>localName(p.name);
export const pool=Object.fromEntries(CLUBS.map(t=>[t.id,window.NBA_SNAPSHOT.rosters[t.id].map(
  ([espn,name,pos,jersey,age,cm,ovr,off,def,salary,snapshotStats])=>
    ({id:espn,teamId:t.id,espn,name,pos,jersey,age,cm,ovr,off,def,salary,snapshotStats,realSalary:salary!=null})
)]));
export const directory=Object.values(pool).flat();
export const gallery=["Stephen Curry","Luka Doncic","LeBron James","Anthony Edwards","Nikola Jokic","Victor Wembanyama","Jalen Brunson","Kevin Durant"].map(name=>directory.find(p=>name===p.name)).filter(Boolean);
export function starters(roster,preferred=[],n=5){
  const list=roster.filter(p=>!p.injury).sort((a,b)=>b.ovr-a.ovr);
  const chosen=[];
  const add=p=>{if(p&&!chosen.includes(p)&&chosen.length<n)chosen.push(p)};
  for(const id of (preferred||[]))add(list.find(p=>p.id===id));
  if(!chosen.length&&n===5){
    const guard=list.filter(p=>p.pos.includes("G")),forward=list.filter(p=>p.pos.includes("F"));
    add(guard[0]);add(guard[1]);add(forward[0]);add(forward[1]);add(list.find(p=>p.pos.includes("C")));
  }
  for(const p of list)add(p);
  return chosen;
}
export function clubStrength(team,players,extras={}){
  const mean=fn=>players.reduce((sum,p)=>sum+fn(p),0)/Math.max(1,players.length);
  const scale=(val,min,max)=>Math.round(clamp(val,min,max));
  const shoot=scale(mean(p=>p.off)+(extras.attack||0),58,96);
  const def=scale(mean(p=>p.def)+(extras.defense||0),58,96);
  const speed=scale(mean(p=>p.ovr*.36+55-(p.age-26)*.21+(/G/.test(p.pos)?2:-1)),68,95);
  return {...team,shoot,def,speed,ovr:scale(mean(p=>p.ovr),55,99)};
}
export function profileName(id){return CLUB[id]?.city+CLUB[id]?.name}
// Static archive images use a validated league ID. They stay out of every
// motion rig and WebGL texture, and a disabled preference sends no request.
export function portraitSources(p,enabled=true,large=false){
  if(!enabled||!/^\d+$/.test(p.espn||""))return [];
  const key=window.NBA_SNAPSHOT.details?.[p.espn]?.nbaId;
  const sources=[];
  if(!["4684443","4997530","5106708"].includes(String(p.espn)))sources.push(`https://a.espncdn.com/i/headshots/nba/players/full/${p.espn}.png`);
  if(/^\d+$/.test(key||""))sources.push(`https://cdn.nba.com/headshots/nba/latest/${large?"1040x760":"260x190"}/${key}.png`);
  return sources;
}
export function photo(p,enabled=true,large=false){
  const [available,backup]=portraitSources(p,enabled,large);
  const initial=(p.fullName&&p.number!=null?String(p.number):p.name.split(" ").slice(0,2).map(x=>x[0]).join("").toUpperCase()).replace(/[<>&"]/g,"");
  const fallback=`<span aria-hidden="true">${initial}</span>`;
  return `<div class="portrait${available?"":" no-photo"}">${fallback}${available?`<img decoding="async" referrerpolicy="no-referrer" loading="${large?"eager":"lazy"}" alt="" draggable="false" src="${available}"${backup?` data-second="${backup}"`:""}>`:""}</div>`;
}
