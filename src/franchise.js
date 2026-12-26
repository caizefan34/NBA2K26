import {CLUB,clamp} from "./clubs.js";
import {el,click,go,ico,icon,pad,esc,colorVars} from "./kit.js";
import {arenaStyle,collectorShirt} from "./records.js";
import {VENUES,titles} from "./venues.js";
import {starters,clubStrength,pool,label,photo} from "./league.js";
import {crest} from "./crest.js";
import {upcoming} from "./report.js";
const path={
 dashboard:"M3 4h8v9H3zM15 4h6v5h-6zM3 17h8v3H3zM15 13h6v7h-6z",
 roster:"M10 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8ZM3 21v-2q0-5 7-5t7 5v2M17 4q6 3 0 6M19 15q3 1 3 5",
 chemistry:"M8 13q5 4 9 0l3-3a5 5 0 0 0-7-7l-2 2M16 11q-5-4-9 0l-3 3a5 5 0 0 0 7 7l2-2",
 finance:"M3 6h17v14H3V6l13-3v3M20 10h-6v6h6M16 13h1",
 trades:"M3 7h17l-4-4m4 14H3l4 4",
 freeagency:"M8 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8ZM2 21v-2q0-5 6-5t6 5v2M15 9h7m-3.5-3.5v7",
 draft:"M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z",
 arena:"M3 8q9-7 18 0l-3 12H6L3 8q9 5 18 0M9 12l1 7m4 0 1-7",
 staff:"M6 5h12v15H6zM10 5V3h4v2M9 10h6m-6 4h4",
 playoffs:"M6 3h12v5a6 6 0 0 1-12 0zM5 5H2v2q0 5 5 5M18 5h4v2q0 5-5 5M12 14v6M7 21h10",
 league:"M2 20h20M5 16v-4m7 4V4m7 12V8"
};
const areas={dashboard:"总览",roster:"阵容",chemistry:"化学反应",finance:"财务",trades:"交易",freeagency:"自由市场",draft:"选秀",arena:"球馆",staff:"教练组",playoffs:"季后赛",league:"联盟"};
const unit=(value,name)=>`<div><strong>${value}</strong><small>${name}</small></div>`;
const number=p=>p.jersey==null||p.jersey===""?"—":esc(p.jersey);
function starterArt(a,p,team){
 return `<div class="f-head"><b>#${number(p)}</b>${photo(p,a.cfg.photos)}</div>`;
}
function squad(a,team,line,initial=false){
 return line.map(p=>`<button class="starter-thumb" ${initial?`data-do="card:${p.espn}"`:`data-active="${esc(p.id)}"`} style="${colorVars(team)}" title="${esc(label(p))}　/　${p.ovr}">
  ${starterArt(a,p,team)}<b>${esc(label(p).split("·").pop())}</b><span>${esc(p.pos)}　<i>${p.ovr}</i></span>
 </button>`).join("");
}
export function init(a,ui){
 const tabs=el("screen-game").querySelectorAll(".nav-tab");
 tabs.forEach(b=>{
   const k=b.dataset.tab;
   b.title=areas[k];
   b.innerHTML=`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path[k]}"/></svg><span>${areas[k]}</span>${k==="dashboard"?'<b id="office-inbox" hidden></b>':""}`;
 });
 el("show-slots").onclick=()=>{
   el("slot-index").scrollIntoView({block:"start"});
   (el("save-slots-start").querySelector("button")||el("gm-import")).focus({preventScroll:true});
 };
 el("gm-import").onclick=()=>el("start-import").click();
 el("gm-edit").onclick=()=>a.rotation(ui.engine);
 el("gm-order").onchange=()=>ui.renderRoster();
 el("manager").addEventListener("click",e=>{
   const player=e.target.closest("[data-active]");
   if(player&&ui.engine)a.gmCard(ui.engine,player.dataset.active);
   const filter=e.target.closest("[data-pool]");
   if(filter){ui.poolKey=filter.dataset.pool;ui.renderRoster()}
   const next=e.target.closest("[data-scout]");
   if(next)scouting(a,ui.engine,+next.dataset.scout);
   const jump=e.target.closest("[data-jump]");
   if(jump)el("manager").querySelector('[data-tab="'+jump.dataset.jump+'"]')?.click();
 });
}
export function picker(a,ui,teams){
 const available=teams.map(t=>t.id);
 const last=available.includes(ui.selectedTeam)?ui.selectedTeam:available.includes(a.sides[0])?a.sides[0]:available[0];
 const box=el("team-picker");
 box.innerHTML=teams.map(({id})=>{
   const t=CLUB[id];
   return `<button class="team-card" data-id="${id}" style="${colorVars(t)}" title="${t.city}${t.name}">
     <div class="mark-pool">${crest(t)}</div><span class="name">${t.name}</span><span class="club-code">${id}</span>
   </button>`;
 }).join("");
 const show=id=>{
   ui.selectedTeam=id;
   const team=CLUB[id],line=starters(pool[id],[],5);
   const data=clubStrength(team,line);
   const conf=teams.find(t=>t.id===id).conf==="East"?"东部":"西部";
   for(const b of box.children){
     b.classList.toggle("selected",b.dataset.id===id);
     b.setAttribute("aria-pressed",b.dataset.id===id);
   }
   const wrap=el("team-brief");
   wrap.style.cssText=arenaStyle(team);
   el("screen-start").style.cssText=arenaStyle(team);
   wrap.innerHTML=`<div class="franchise-banner">
      <div class="gm-strokes"></div><div class="gm-nameplate">${crest(team)}
       <div><small>${conf}　/　${team.market}</small><h2>${team.city}${team.name}</h2><span>${esc(VENUES[id].name)}</span></div></div>
     <strong class="gm-abbr">${id}</strong>
   </div>
   <div class="club-facts">${unit(data.ovr,"首发综合")}${unit(data.shoot,"进攻")}${unit(data.def,"防守")}${unit(titles[id]?.length||0,"队史冠军")}</div>
   <div class="gm-toolbar"><h3>预计首发</h3><small>${pool[id].length} 人名单</small></div>
   <div class="preview-line">${squad(a,team,line,true)}</div>`;
   el("btn-start-game").disabled=false;
   el("btn-start-game").innerHTML=`<span>执掌${team.name}　·　开启新王朝</span>${icon("next")}`;
 };
 for(const b of box.children){
   b.onclick=()=>{if(ui.selectedTeam!==b.dataset.id)show(b.dataset.id)};
   b.onfocus=b.onclick;
 }
 show(last);
}
export function recordHead(ui,rotation){
 const t=ui.engine.userTeam(),team=CLUB[t.id];
 const list=starters(t.roster,t.rotation,5);
 const key=ui.poolKey||"all",order=el("gm-order").value;
 const healthy=t.roster.filter(p=>!p.injury);
 el("gm-pool").innerHTML=[["all","全部",t.roster.length],["first","首发",list.length],["bench","替补",healthy.length-list.length],["hurt","伤停",t.roster.length-healthy.length]]
  .map(([k,label,n])=>`<button data-pool="${k}" aria-pressed="${k===key}">${label}　${n}</button>`).join("");
 const target=el("gm-line");
 target.innerHTML=list.map(p=>`<button class="starter-photo" style="${arenaStyle(team)}" data-active="${esc(p.id)}">
   <div>${crest(team)}${collectorShirt(p,team)}${photo(p,window.Courtline.cfg.photos)}
   <strong>${p.ovr}</strong><span>${esc(p.pos)}</span></div>
   <b>${esc(label(p))}</b>
 </button>`).join("");
 const rows=t.roster.filter(p=>key==="hurt"?p.injury:key==="bench"?!p.injury&&!rotation.includes(p.id):key==="first"?rotation.includes(p.id):true)
   .sort((p,q)=>(order==="age"?1:-1)*(p[order]-q[order])||q.ovr-p.ovr);
 return rows;
}
const opponent=(t,g)=>t===g.home?g.away:g.home;
const idName=id=>CLUB[id].city+CLUB[id].name;
function matchup(engine,game){
 const s=engine.state,host=CLUB[game?.home||s.userTeamId],home=host.id,away=game?.away;
 if(!game)return `<div class="idle-season">${crest(host)}<h2>等待下一场</h2><p>查看联盟进度，或模拟至下个比赛日</p></div>`;
 const badge=(id,side)=>{
   const t=engine.getTeam(id),c=CLUB[id];
   return `<div class="next-team" style="${colorVars(c)}"><div>${crest(c)}</div>
    <b>${c.name}</b><span>${side}　<i>${t.wins} – ${t.losses}</i></span></div>`;
 };
 return `<header><b>下一场</b><span>${esc(game.roundLabel)}　/　第 ${game.gameNum} 场</span><strong>${esc(game.date)}</strong></header>
  <div class="match-poster">
   <div class="score-brush" style="--a:${host.color};--b:${CLUB[away].color}"></div>
   ${badge(home,"主场")}<i class="gm-vs">VS</i>${badge(away,"客场")}
  </div><div id="gm-next"><span>${esc(VENUES[home].name)}　/　${esc(VENUES[home].city)}</span>
  <button class="gm-minor" data-scout="0">赛前报告 ${icon("right",15)}</button></div>`;
}
export function dashboard(a,ui){
 const engine=ui.engine,s=engine.state,game=engine.nextGame(),t=engine.userTeam(),uid=t.id,host=CLUB[game?.home||uid];
 el("gm-match").style.cssText=arenaStyle(host);el("gm-match").innerHTML=matchup(engine,game);
 el("screen-game").style.cssText=arenaStyle(CLUB[uid]);
 el("gm-five").innerHTML=squad(a,CLUB[uid],starters(t.roster,t.rotation,5));
 const cur=upcoming(engine,uid);
 const results=s.book.slice(-Math.max(1,5-cur.length));
 const outcomes=results.map((g,i)=>{
   const home=g.homeId===uid,id=home?g.awayId:g.homeId;
   const [us,them]=home?[g.homeScore,g.awayScore]:[g.awayScore,g.homeScore];
   return click("book:game:"+(s.book.length-results.length+i),`<small>${esc(g.date.slice(5))}　/　${home?"主":"客"}</small><div>${crest(CLUB[id])}${id}</div><b class="${us>them?"good":"bad"}">${us>them?"胜":"负"}　${us}–${them}</b>`,"gm-fixture played");
 }).join("");
 const dates=cur.slice(0,5-results.length).map((g,i)=>{
   const id=opponent(uid,g),c=CLUB[id];
   return `<button data-scout="${i}" style="${colorVars(c)}" class="gm-fixture${i?"":" current"}">
     <small>${esc(g.date.slice(5))}　/　${g.home===uid?"主":"客"}</small>
     <div>${crest(c)}${id}</div>
     <b>${i?c.name:"下一场"}</b>
   </button>`;
 }).join("");
 el("gm-dates").innerHTML=outcomes+dates||'<p class="hint">暂无赛程</p>';
 const win=t.wins+t.losses?Math.round(100*t.wins/(t.wins+t.losses))+"%":"—";
 el("gm-seed").innerHTML=`<div>${win}</div><small>常规赛胜率</small>`;
 const todo=s.decisions?.length||0;
 const inbox=el("dash-decisions").parentElement;
 inbox.querySelector("h3").textContent=`管理层待办　${todo}`;
 const badge=el("office-inbox");
 if(badge){badge.hidden=!todo;badge.textContent=todo}
}
function scouting(a,engine,i){
 const s=engine.state,uid=s.userTeamId,g=upcoming(engine,uid)[i];
 if(!g)return;
 const ids=[uid,opponent(uid,g)],r=ids.map(id=>engine.teamRating(id));
 const side=(id)=>{
   const t=engine.getTeam(id),club=CLUB[id],line=starters(t.roster,t.rotation,5);
   return `<section style="${arenaStyle(club)}">
    <header>${crest(club)}<div><b>${idName(id)}</b><p>${id===g.home?"主场":"客场"}　·　${t.wins} 胜 ${t.losses} 负</p></div></header>
    <div>${line.map(p=>`<div class="scout-player"><span>${esc(p.pos)}</span><b>${esc(label(p))}</b><strong>${p.ovr}</strong></div>`).join("")}</div>
   </section>`;
 };
 const metrics=[["ovr","综合"],["off","进攻"],["def","防守"],["chem","默契"]].map(([key,name])=>{
   const x=r[0][key],y=r[1][key],top=Math.max(x,y,1);
   const score=(p,q)=>`<div class="compare-pair-val${p>q?" leading":""}"><b>${p}</b><i><span style="width:${100*clamp(p/top)}%"></span></i></div>`;
   return `<div class="compare-pair-row">${score(x,y)}<span>${name}</span>${score(y,x)}</div>`;
 }).join("");
 a.showModal("scouting",`<div class="modal-box scout-sheet">
  <div class="fp-trim"><b>GAME ${pad(g.gameNum)}</b><span>赛前报告</span>${ico("close","cross","关闭")}</div>
  <div class="scout-panel">
    <div class="scout-lead">${esc(g.date)}　/　${esc(g.roundLabel)}　·　${esc(VENUES[g.home].name)}</div>
    <div class="scout-group">${ids.map(side).join("")}</div>
    <div class="scout-metrics">${metrics}</div>
    <footer>${click("close","返回赛程","compare-button")}${go("scout-rotate","调整首发")}</footer>
  </div>
 </div>`,"close");
}


// Use the current save to show actual contracts, rather than the league snapshot.
export function finances(a,team){
 const sorted=team.roster.slice().sort((x,y)=>y.salary-x.salary);
 const total=sorted.reduce((s,p)=>s+p.salary,0),spend=sorted.slice(0,5).reduce((s,p)=>s+p.salary,0);
 const share=v=>Math.round(100*v/Math.max(.01,total));
 const rows=sorted.slice(0,5).map(p=>`<button data-active="${esc(p.id)}">
   <span>${esc(label(p))}</span><i><b style="width:${Math.round(100*p.salary/Math.max(.01,sorted[0].salary))}%"></b></i>
   <strong>$${p.salary.toFixed(1)}M${p.realSalary?"":"*"}</strong><small>${share(p.salary)}%</small></button>`).join("");
 return `<section class="gm-books">
  <div><small>薪资前五合计</small><h3>$${spend.toFixed(1)}M</h3><b>占球员薪资 ${share(spend)}%</b></div>
  <div>${rows}</div></section>`;
}
export function chemistry(a,t,p,q){
 return `<div class="chem-portraits">${[p,q].map(x=>`<button data-active="${esc(x.id)}">${starterArt(a,x,CLUB[t.id])}<b>${esc(label(x))}</b></button>`).join("")}</div>`;
}
export function staffCard(coach,team,active){
 const skills=[["off","进攻"],["def","防守"],["morale","士气"],["dev","成长"]].filter(([k])=>coach.bonus[k]);
 return `<section class="coach-row${active?" in-charge":""}">
   <div>${active?crest(CLUB[team.id]):""}<div><small>${active?"现任主教练　/　":""}${esc(coach.style)}体系</small>
    <b>${esc(coach.name)}</b></div></div>
   <div class="coach-skills">${skills.map(([k,label])=>`<span>${label} +${coach.bonus[k]}</span>`).join("")}</div>
   <strong>$${coach.salary}M</strong>
   ${active?"":`<button class="btn-secondary hire-coach" data-name="${esc(coach.name)}" ${coach.salary>team.cash?'disabled title="球队现金不足"':""}>聘请</button>`}
 </section>`;
}
