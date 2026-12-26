import {CLUB,CLUBS} from "./clubs.js";
import {click,ico,icon,nav,hint,go,bar,esc,pad,colorVars,money} from "./kit.js";
import {aliases,label,rosterDate,profileName,directory,photo,positionNames} from "./league.js";
import {tools} from "./lobby.js";
import {crest} from "./crest.js";
import {ability,skills} from "./scouting.js";
import {shirtLabel,leagueName} from "./players.js";
import {kitColors} from "./club-kit.js";
import {VENUES} from "./venues.js";

const byId=new Map(directory.map(p=>[String(p.espn),p]));
export const recordFor=id=>byId.get(String(id));
const categories=[["all","全部"],["G","后卫"],["F","前锋"],["C","中锋"]];
const sorts=[["ovr","综合能力","综合"],["pts","场均得分","得分"],["reb","场均篮板","篮板"],["ast","场均助攻","助攻"],["cm","身高","身高"],["salary","年薪","年薪"],["off","进攻能力","进攻"],["def","防守能力","防守"]];
const val=v=>v??"—";
const no=p=>esc((p.jersey??p.number)==null||(p.jersey??p.number)===""?"—":p.jersey??p.number);
const fold=v=>String(v).toLowerCase().normalize("NFD").replace(/[\s.'’·\-\u0300-\u036f]/g,"");
const searchCards=new Map(directory.map(p=>[p,[label(p),p.name,leagueName(p),shirtLabel(p),aliases(p),profileName(p.teamId),p.teamId].map(fold)]));
const sortValue=(p,sort)=>{const idx=["pts","reb","ast","gp"].indexOf(sort);return (idx>-1?p.snapshotStats?.[idx]:p[sort])??-1};
const age=p=>p.age?p.age+" 岁":"—";
const stature=p=>p.cm?p.cm+" cm":"—";
const pos=p=>esc(positionNames[p.pos]||p.pos||"—");
const jerseyTag=p=>p.backName||p.shirt||shirtLabel(p);
let fabricId=0;

// Static name-and-number artwork for the roster, scoreboard and bench.
export function collectorShirt(p,t,colors){
 const {kit,accent,trim}=colors||kitColors(t,true,t),id="mesh"+(++fabricId);
 const tag=jerseyTag(p),text=esc(tag),digits=no(p);
 return `<svg class="collector" data-print="${text}" data-number="${digits}" aria-hidden="true" viewBox="0 0 340 394" xmlns="http://www.w3.org/2000/svg">
 <defs>
  <linearGradient id="${id}light" x1="0" y1="0" x2="1" y2=".14">
   <stop stop-opacity=".62"/><stop offset=".1" stop-color="white" stop-opacity=".07"/><stop offset=".19" stop-opacity=".23"/>
   <stop offset=".23" stop-opacity="0"/><stop offset=".31" stop-color="white" stop-opacity=".17"/><stop offset=".38" stop-opacity=".03"/>
   <stop offset=".64" stop-opacity=".1"/><stop offset=".77" stop-opacity=".28"/><stop offset=".83" stop-color="white" stop-opacity=".075"/>
   <stop offset=".91" stop-opacity=".36"/><stop offset="1" stop-opacity=".68"/>
  </linearGradient>
  <linearGradient id="${id}top" x1="0" y1="0" x2=".09" y2="1"><stop stop-color="white" stop-opacity=".32"/><stop offset=".26" stop-color="white" stop-opacity="0"/><stop offset=".72" stop-opacity=".02"/><stop offset="1" stop-opacity=".38"/></linearGradient>
  <pattern id="${id}grain" width="3" height="3.5" patternUnits="userSpaceOnUse" patternTransform="skewX(-24)">
   <ellipse cx="1.3" cy="1.45" rx=".55" ry=".94" fill="#000" opacity=".45"/><path d="M0 3h2" stroke="#fff" opacity=".19" stroke-width=".45"/>
  </pattern>
  <path id="${id}body" d="M112 10Q170 36 228 10L278 28Q268 104 316 157L312 225L316 298L313 357Q304 370 276 369Q164 393 27 367L23 306L29 240L24 157Q70 114 62 28Z"/>
  <path id="${id}ribs" d="M112 10Q170 59 228 10M62 27Q70 114 24 157M278 27Q268 104 316 157"/>
  <path id="${id}curve" d="M49 148Q170 87 291 148"/>
 </defs>
 <use href="#${id}body" fill="${kit}"/>
 <path d="M26 160L47 151L51 308L46 368L27 365L25 309L31 241ZM313 160L293 151L290 308L294 367L312 361L314 305L310 225Z" fill="${trim}"/>
 <path d="M48 151L52 305L47 368M292 151L289 305L293 366" fill="none" stroke="${accent}" stroke-width="2.3"/>
 <use href="#${id}ribs" fill="none" stroke="${trim}" stroke-width="11"/><use href="#${id}ribs" fill="none" stroke="${accent}" stroke-width="4.5"/>
 <path stroke="white" fill="none" opacity=".43" stroke-dasharray="1,1" stroke-width=".62" d="M28 359 Q160 381 309 356M28 355 Q160 377 309 352M73 28Q82 119 35 165 M267 28Q258 119 305 165"/>
 <text x="170" y="74" text-anchor="middle" fill="${accent}" font-family="Barlow,sans-serif" font-size="16" font-weight="800" letter-spacing="1.8">${t.id}</text>
 <g fill="${accent}" text-anchor="middle" style="font-family:Anton,Impact,sans-serif">
  <text font-size="${Math.min(33,296/Math.max(1,tag.length))}" letter-spacing="1.35"><textPath href="#${id}curve" startOffset="50%">${text}</textPath></text>
  <text x="170" y="293" font-size="166" stroke="${trim}" stroke-width="7" paint-order="stroke" letter-spacing="3">${digits}</text>
 </g>
 <rect x="68" y="327" width="44" height="17" stroke="#fff9ed" fill="#171d26"/><text x="90" y="339" font-size="11.5" font-family="Barlow,sans-serif" font-weight="800" text-anchor="middle" fill="white">CL / 27</text>
 <use href="#${id}body" fill="url(#${id}grain)"/><use href="#${id}body" fill="url(#${id}light)"/><use href="#${id}body" fill="url(#${id}top)"/>
 </svg>`;
}
export const arenaStyle=t=>colorVars(t)+";--venue:url(assets/floors/"+t.id+".webp)";
function art(a,p,t){
 return `<div class="folio-art">
 <div class="arena-print"></div><div class="arena-ink"></div>
 <div class="folio-mark">${crest(t)}</div>
 <b class="folio-id">${t.id}</b>${collectorShirt(p,t)}${photo(p,a.cfg.photos,true)}
 <div class="folio-number"><i>#</i>${no(p)}</div>
 <div class="folio-club">${crest(t)}<div>${t.city}${t.name}<small>${esc(VENUES[t.id].name)}</small></div></div>
 </div>`;
}
const lines=[["pts","得分"],["reb","篮板"],["ast","助攻"],["gp","出场"]];
function figures(p){
 return `<div class="folio-figures">${lines.map(([key,k],i)=>`<div><span>${i<3?"场均"+k:k+"场次"}</span><b>${val(p.snapshotStats?.[i])}</b></div>`).join("")}</div>`;
}
function about(a,p,t,detail){
 const pin=p.espn&&recordFor(p.espn);
 const bio=window.NBA_SNAPSHOT.details?.[p.espn];
 const order=directory.reduce((rank,q)=>rank+(q.ovr>p.ovr?1:0),1);
 return `<div class="folio-info">
  <div class="folio-identity"><div><div class="folio-kicker">${t.id}　/　${pos(p)}　·　#${no(p)}</div>
  <h2 class="${label(p).length>10?"compact":""}">${esc(label(p))}</h2>
  <p>${esc(leagueName(p))}</p></div><div class="folio-ovr"><b>${p.ovr}</b><span>OVR</span></div></div>
  <div class="folio-measure"><span>${age(p)}</span><span>${stature(p)}</span><span>${p.realSalary?"年薪":"估算年薪"}　${money(p.salary)}</span></div>
  <div class="folio-stat-title"><strong>常规赛</strong><i></i><span>2026–27</span></div>
  ${figures(p)}
  ${detail&&bio?profileDetails(bio):""}
  ${detail?skillGrid(p,bio):`<div class="folio-ranks"><div>${bar("进攻",p.off)+bar("防守",p.def)}</div>${pin&&!p.evolving?`<div class="league-place"><strong><i>#</i>${order}</strong><small>综合排名</small></div>`:""}</div>`}
  <div class="folio-ops">
   ${detail?click("shirt-view",icon("shirt",20)+"3D 球衣","compare-button","title=\"查看球衣 U\"")+(pin?go("set-cover",a.coverId===String(p.espn)?"恢复默认封面":"设为首页球星","pin-cover"):""):
     go("card:"+p.espn,"完整档案")+click("db-compare",icon("swap",19)+"对比","compare-button")}
  </div>
  ${detail?`<small class="source-note">NBA / ESPN　/　${rosterDate}　·　能力为游戏估算，统计缺项为 —。${p.evolving?"能力为当前王朝存档，常规赛数据为名单快照。":""}</small>`:""}
 </div>`;
}
function skillGrid(p,bio){
 const data=ability(p,bio);
 const title=data.current&&data.previous?`本季 ${data.current} 场　+　上季 ${data.previous} 场`:
   data.current?`本季 ${data.current} 场`:data.previous?`上季 ${data.previous} 场`:"缺少比赛样本，按位置与综合分估算";
 return `<section class="scouting"><header><strong>实名对局能力</strong><span>${title}</span></header>
   <div>${skills.map(([k,v])=>`<span class="${data[k]>=90?"elite":""}">${v}<b>${data[k]}</b><i style="--mark:${data[k]}%"></i></span>`).join("")}</div></section>`;
}
function profileDetails(d){
 const pc=n=>n==null?"—":n+"%";
 const extra=[["时间",d.mins],["抢断",d.stl],["盖帽",d.blk],["投篮",pc(d.fg)],["三分",pc(d.three)],["罚球",pc(d.ft)]];
 return `<section class="file-extra">
   <div><span>${d.dob} 出生</span><span>${d.kg?d.kg+" kg":"体重 —"}</span><span>${d.pro===0?"新秀":d.pro+" 年球龄"}</span></div>
   <dl>${extra.map(([k,v])=>`<div><dt>${k}</dt><dd>${val(v)}</dd></div>`).join("")}</dl></section>`;
}
export function playerView(a,p){
 const t=CLUB[p.teamId]||CLUB.GSW;
 return `<article class="modal-box player-file" style="${arenaStyle(t)}">
  <div class="fp-trim"><b>SCOUTING REPORT</b><span>球员档案</span>${ico("close","cross","关闭")}</div>
  <section class="folio-body">${art(a,p,t)}${about(a,p,t,true)}</section>
 </article>`;
}
function comparison(a,p,base){
 const padPlayer=q=>{
  const t=CLUB[q.teamId];
  return `<div class="compare-pair" style="${arenaStyle(t)}">
     <div class="compare-pair-cover">${crest(t)}${collectorShirt(q,t)}${photo(q,a.cfg.photos,true)}<b>${q.ovr}</b></div>
     <h3>${esc(label(q))}</h3><span>${t.name}　/　${pos(q)}　·　#${no(q)}</span>
  </div>`;
 };
 const metrics=[["ovr","综合"],["off","进攻"],["def","防守"],...lines.slice(0,3),["cm","身高"]];
 const cells=metrics.map(([key,name])=>{
   const x=sortValue(base,key),y=sortValue(p,key),max=Math.max(1,x,y),valid=x>=0&&y>=0;
   const show=(v,w)=>`<div class="compare-pair-val${valid&&v>w?" leading":""}"><b>${v<0?"—":v}</b><i><span style="width:${Math.max(0,v)/max*100}%"></span></i></div>`;
   return `<div class="compare-pair-row">${show(x,y)}<span>${name}</span>${show(y,x)}</div>`;
 }).join("");
 return `<div class="folio-compare-pair"><div class="compare-pair-title"><strong>球员对比</strong><span>2026–27　/　场均</span>${click("db-compare","结束对比 "+icon("cross",16),"compare-button")}</div>
  <div class="compare-pair-vs">${padPlayer(base)}<i>VS</i>${padPlayer(p)}</div>
  <div class="compare-pair-metrics">${cells}</div>
  <div class="compare-pair-more">${click("db-flip",icon("swap",17)+"固定右侧球员","compare-button")}${go("card:"+p.espn,"查看右侧档案")}</div>
 </div>`;
}
export function database(a){
 const clubs=CLUBS.map(t=>`<option value="${t.id}" ${t.id===a.dbClub?"selected":""}>${t.id}　${t.city}${t.name}</option>`).join("");
 return `<div class="archive">
   ${nav("球员档案","PLAYER INDEX",tools(a))}
   <div class="archive-line">
    <div class="index-search">${icon("search",20)}<input id="db-q" type="search" placeholder="搜球员、昵称、球队或 #号码" aria-label="搜索球员" value="${esc(a.query)}" autocomplete="off" spellcheck="false"></div>
    <select id="db-club" aria-label="选择球队"><option value="all" ${a.dbClub==="all"?"selected":""}>全联盟 · 30 队</option>${clubs}</select>
    <select id="db-sort" aria-label="排序">${sorts.map(([id,name])=>`<option value="${id}" ${a.sort===id?"selected":""}>按${name}</option>`).join("")}</select>
    <div class="db-tags">${categories.map(([id,label])=>click("db-group:"+id,label,"",`aria-pressed="${a.dbGroup===id}"`)).join("")}</div>
    <span id="db-total"></span>
   </div>
   <div class="archive-main">
    <section class="archive-rail">
     <header><span>序号</span><span>球员　/　球队</span><span id="db-sorthead">综合</span></header>
     <div id="db-scroll"><div id="db-list"></div></div>
    </section>
    <section id="db-focus" class="archive-focus" aria-label="当前球员"></section>
   </div>
   <footer class="archive-foot"><div>${hint("↑ ↓","切换球员")}${hint("X","对比")}${hint("Enter","查看档案")}</div><div>NBA + ESPN　/　${rosterDate}　·　能力值为游戏估算</div></footer>
 </div>`;
}
export function filtered(a){
 const q=fold(a.query);
 const sorted=directory.filter(p=>{
   if(a.dbGroup&&a.dbGroup!=="all"&&!p.pos.includes(a.dbGroup))return false;
   if(a.dbClub!=="all"&&p.teamId!==a.dbClub)return false;
   if(!q)return true;
   if(/^#?\d+$/.test(q))return q.replace("#","")===String(p.jersey);
   return searchCards.get(p).some(s=>s.includes(q));
 });
 const read=p=>sortValue(p,a.sort);
 sorted.sort((x,y)=>read(y)-read(x)||y.ovr-x.ovr||x.name.localeCompare(y.name));
 const title=sorts.find(r=>r[0]===a.sort)[2];
 return {list:sorted,title,html:sorted.length?sorted.map((p,i)=>{
   const t=CLUB[p.teamId],v=read(p);
   return click("card:"+p.espn,`<span class="ath-rank">${pad(i+1)}</span>
    <span class="ath-face"><strong>${t.id}</strong>${photo(p,a.cfg.photos)}</span>
    <span class="ath-data"><b>${esc(label(p))}</b><span>${esc(p.name)}</span><small>${t.name}　#${no(p)}　/　${esc(p.pos)}</small></span>
    <span class="ath-rate">${v<0?"—":a.sort==="salary"?money(v):v}</span>`,
     "db-card athlete-row",`style="${colorVars(t)}" data-row="${i}"`);
 }).join(""):`<div class="db-none">未找到球员${click("db-reset","清空筛选","compare-button")}</div>`};
}
export function recordStage(a,p){
 if(!p)return `<div class="empty-stage"><b>NO MATCH</b><p>试试球员姓氏、球队简称或号码</p>${a.compareId?click("db-compare","结束对比","compare-button"):""}</div>`;
 const t=CLUB[p.teamId],base=recordFor(a.compareId);
 if(base&&base!==p)return comparison(a,p,base);
 return `<div class="folio-body" style="${arenaStyle(t)}">
 ${art(a,p,t)}${about(a,p,t,false)}</div>`+
 (base?`<div class="compare-tip">已固定 ${esc(label(base))}，请选择另一位球员。${click("db-compare","结束对比","compare-button")}</div>`:"");
}
