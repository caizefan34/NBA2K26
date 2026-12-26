import {CLUBS,CLUB,lineup,randomStream,clamp} from "./clubs.js";

export const attributes=[["shoot","投射"],["finish","终结"],["speed","速度"],["def","防守"]];
export const schools=[
  {id:"spot",name:"定点射手",line:"跑出空位，接球投篮",bonus:[4,0,1,0],metric:"tpm",goal:1},
  {id:"creator",name:"控场后卫",line:"借掩护吸引包夹，分球给队友",bonus:[1,1,3,0],metric:"ast",goal:2},
  {id:"slasher",name:"突破手",line:"切入禁区，冲击篮筐",bonus:[0,4,1,0],metric:"pts",goal:6},
  {id:"anchor",name:"防守支柱",line:"卡位保护篮板，守住禁区",bonus:[0,1,0,4],metric:"reb",goal:2}
];
export const schoolsById=Object.fromEntries(schools.map(s=>[s.id,s]));
export const indicators={pts:"得分",ast:"助攻",reb:"篮板",tpm:"三分命中",stl:"抢断",blk:"盖帽",impact:"抢断或盖帽",help:"掩护助攻"};
export const seasonLengths=[8,16,82];
export const periodLengths=[60,120,300,720];
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const zero=()=>({shoot:0,finish:0,speed:0,def:0});
export function createPro(config={}){
  const {club="GSW",role=0,school="creator",games=8,period=60,seed=Date.now()}=config;
  if(!Object.hasOwn(CLUB,club)||!integer(role,0,9)||!Object.hasOwn(schoolsById,school)||
     !seasonLengths.includes(games)||!periodLengths.includes(period)||!Number.isSafeInteger(seed))
    throw Error("请确认球队、球员和赛程设置");
  return {version:1,club,role,school,games,period,seed,year:1,logs:[],seasons:[],credits:0,
     gains:zero(),kit:{shoe:null,sleeve:null,band:null}};
}
function goodResult(p,q,i){
 if(!q||q.id!==gameId(p,i)||!Object.hasOwn(CLUB,q.opponent)||q.opponent===p.club||
   !Array.isArray(q.score)||q.score.length!==2||!q.score.every(n=>integer(n,0,100000))||
   q.win!==(q.score[0]>q.score[1])||q.score[0]===q.score[1]||typeof q.home!=="boolean"||q.final!==(i>=p.games)||
   !q.stats||!integer(q.plus,-100000,100000)||!Number.isFinite(q.seconds)||q.seconds<0||
   !integer(q.periods,4,10000)||!["D","C","B","A","S"].includes(q.level)||!integer(q.credits,1,4))return false;
 return ["pts","reb","ast","stl","blk","tov","pf","fgm","fga","tpm","tpa","help"].every(k=>integer(q.stats[k],0,100000));
}
export function validPro(p){
  if(!p||p.version!==1||!p.kit||!p.gains||!["club","role","school","period","games","seed"].every(k=>Object.hasOwn(p,k)&&p[k]!==undefined))return false;
  try{createPro(p)}catch{return false}
  if(!(integer(p.year,1,999)&&integer(p.credits,0,1000000)&&Array.isArray(p.seasons)&&p.seasons.length===p.year-1&&
    p.seasons.every((s,i)=>s?.year===i+1&&integer(s.wins,0,p.games)&&s.losses===p.games-s.wins&&
      ["pts","reb","ast"].every(k=>Number.isFinite(s.averages?.[k])))&&
    attributes.every(([k])=>integer(p.gains[k],0,48))&&
    (p.kit.shoe===null||integer(p.kit.shoe,0,4))&&(p.kit.sleeve===null||integer(p.kit.sleeve,0,3))&&
    (p.kit.band===null||typeof p.kit.band==="boolean")&&
    Array.isArray(p.logs)&&p.logs.length<=p.games+3&&p.logs.every((q,i)=>goodResult(p,q,i))))return false;
  const days=calendar(p);
  return p.logs.every((q,i)=>days[i]?.opponent===q.opponent&&days[i].home===q.home)&&
    (p.logs.length<=p.games+2||p.logs.at(-2).win!==p.logs.at(-3).win);
}
export function ratings(pro,player){
  const out={};
  for(let i=0;i<attributes.length;i++){
    const [key]=attributes[i];
    const initial=player[key]+schoolsById[pro.school].bonus[i];
    out[key]=Math.min(99,initial+pro.gains[key]);
  }
  for(const k of ["band","shoe","sleeve"])out[k]=pro.kit[k]??player[k];
  return out;
}
export function athlete(pro){
 const p=lineup(CLUB[pro.club],5,pro.role>=5)[pro.role%5];
 return {...p,...ratings(pro,p)};
}
export const overall=p=>Math.round(attributes.reduce((s,[k])=>s+p[k],0)/attributes.length);
export const cost=(pro,key)=>1+Math.floor(pro.gains[key]/3);
export function train(pro,key){
  if(!attributes.some(([k])=>k===key)||athlete(pro)[key]>=99||pro.credits<cost(pro,key))return false;
  pro.credits-=cost(pro,key);pro.gains[key]++;
  return true;
}
export function gameId(p,index=p.logs.length){return [p.seed,p.club,p.role,p.year,index].join("-")}
export function standing(pro){
 const regular=pro.logs.slice(0,pro.games),post=pro.logs.slice(pro.games);
 const wins=regular.filter(q=>q.win).length,losses=regular.length-wins;
 const finals=post.filter(q=>q.win).length,defeats=post.length-finals;
 const finish=regular.length===pro.games,qualified=finish&&wins>=pro.games/2;
 const title=finals>=2,done=finish&&(!qualified||title||defeats>=2);
 return {wins,losses,finals,defeats,done,title,qualified,need:Math.max(0,pro.games/2-wins)};
}
// Pair home and away dates with independent permutations. No local or
// online league save is touched by this short solo competition.
export function calendar(pro){
 const rivals=CLUBS.filter(t=>t.id!==pro.club),list=[];
 const rng=randomStream(pro.seed+pro.year*30011);
 const strength=t=>t.shoot+t.speed+t.def;
 const finals=rivals.slice().sort((a,b)=>strength(b)-strength(a)||a.index-b.index)[Math.floor(rng()*5)];
 let order=[];
 for(let i=0;i<pro.games;i++){
   if(!order.length){
     order=rivals.slice();
     for(let j=order.length-1;j>0;j--){
       const k=Math.floor(rng()*(j+1));[order[j],order[k]]=[order[k],order[j]];
     }
     if(list.at(-1)?.opponent===order.at(-1).id)order.reverse();
   }
   list.push({opponent:order.pop().id,home:i%2===0});
 }
 const {wins,qualified}=standing(pro);
 if(qualified)for(let i=0;i<3;i++)list.push({opponent:finals.id,home:(wins>pro.games/2)===(i!==1),final:true});
 return list;
}
export function goal(pro,index=pro.logs.length){
 const style=schoolsById[pro.school];
 const ratio=1+Math.log2(pro.period/60)*.46;
 const main=index%3!==2;
 const [metric,base]=main?[style.metric,style.goal]:[["ast",1],["pts",4],["reb",1],["impact",1]][Math.floor(index/3)%4];
 return {metric,target:Math.max(1,Math.round(base*ratio)),name:indicators[metric]};
}
export const value=(s,k)=>k==="impact"?s.blk+s.stl:s[k]||0;
export function fixture(pro){
 if(standing(pro).done)return null;
 const d=calendar(pro)[pro.logs.length];
 const {role}=pro,stats=athlete(pro);
 const skills=Object.fromEntries([...attributes.map(([k])=>k),"shoe","band","sleeve"].map(k=>[k,stats[k]]));
 return {...d,id:gameId(pro),team:pro.club,role,uid:stats.uid,skills,goal:goal(pro),
   index:pro.logs.length+1,year:pro.year,period:pro.period,
   seed:(pro.seed+pro.year*8401+pro.logs.length*36109)>>>0};
}
export function grade(s,help,period){
 const raw=.51*s.pts+1.18*s.ast+.82*s.reb+1.29*(s.stl+s.blk)+1.19*help-.36*(s.fga-s.fgm)-1.25*s.tov-.48*s.pf;
 const scale=1+Math.log2(period/60)*.55;
 const score=clamp(raw/scale,-8,15);
 const level=score>=9?"S":score>=6?"A":score>=3.4?"B":score>=.3?"C":"D";
 return {level,score};
}
export function report(m){
 const f=m.cfg.career,p=m.squads[0].find(q=>q.uid===f.uid),stats={...p.stats,help:m.lock.screens};
 const complete=value(stats,f.goal.metric)>=f.goal.target,win=m.score[0]>m.score[1];
 const {level}=grade(stats,m.lock.screens,m.cfg.period);
 const credits=1+Number(complete)+Number(win)+Number(level==="S");
 return {id:f.id,opponent:f.opponent,home:f.home,win,score:[...m.score],stats,level,credits,
   complete,final:f.final??false,seconds:p.seconds,plus:p.plus,periods:m.period};
}
export function settle(pro,m){
 if(m.phase!=="final"||m.cfg.career?.id!==fixture(pro)?.id||!m.cfg.career)return null;
 const log=report(m);pro.logs.push(log);pro.credits+=log.credits;
 return log;
}
export function averages(logs){
 const out={};
 for(const key of ["pts","ast","reb","stl","blk","tpm","help"]){
    const total=logs.reduce((t,row)=>t+row.stats[key],0);
    out[key]=logs.length?+(total/logs.length).toFixed(1):0;
 }
 return out;
}
export function newSeason(pro){
 const row=standing(pro);if(!row.done||pro.year>=999)return false;
 pro.seasons.push({year:pro.year,...row,games:pro.games,averages:averages(pro.logs)});
 pro.logs=[];pro.year++;return true;
}
