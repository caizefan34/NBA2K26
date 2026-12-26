import {boxPlayers} from "./rotation.js";
import {CLUB} from "./clubs.js";
import {label,photo} from "./league.js";
import {esc,click,ico,icon,percent,colorVars} from "./kit.js";

// Only statistical rosters carry league identities. Pickup games
// record the uniform and team line separately from the season averages.
export function gameRecap(m){
  const h=m.cfg.homeSide||0,a=1-h;
  const ids=m.cfg.clubs.map(c=>c.id);
  const rows=[0,1].flatMap(t=>boxPlayers(m,t).map(p=>[p.uid,{name:p.fullName||p.name,espn:p.espn||null,team:ids[t],seconds:p.seconds,plus:p.plus,number:p.number,...p.stats}]));
  return {totalH:m.score[h],totalA:m.score[a],homeId:ids[h],awayId:ids[a],
    quarters:m.splits.map((s,i)=>({q:i+1,home:s.pts[h],away:s.pts[a]})),boxScore:Object.fromEntries(rows)};
}

const club=(id)=>CLUB[id]?.name||esc(id);
const side=(game,user)=>game.homeId===user?0:1;
const result=g=>g.homeScore>g.awayScore?0:1;
const selected=(id,key)=>id===key?"selected":"";
const column=(index,rows)=>rows.reduce((sum,r)=>sum+(r[index]||0),0);
const average=(v,n)=>n?(v/n).toFixed(1):"—";
function identity(a,p,anonymous=false){
  return `<div class="book-person">${anonymous?"":photo(p,a.cfg.photos)}<b>${esc(label(p))}</b></div>`;
}
function table(columns,body){
  return `<div class="book-table"><table><thead><tr>${columns.map(c=>`<th>${c}</th>`).join("")}</tr></thead>
    <tbody>${body}</tbody></table></div>`;
}
function section(a,book,team,post){
  const games=book.filter(g=>g.post===post);
  const confirmed=games.filter(g=>g.source!=="实战"&&g.players[side(g,team)].length);
  const rows=new Map();
  for(const g of confirmed)for(const p of g.players[side(g,team)]){
    const [name,espn]=p,id=espn||name;
    if(!rows.has(id))rows.set(id,{name,espn,rows:[]});
    rows.get(id).rows.push(p);
  }
  const teamWins=games.filter(g=>result(g)===side(g,team)).length;
  const scoring=confirmed.reduce((s,g)=>s+(side(g,team)?g.awayScore:g.homeScore),0);
  const leaders=[...rows.values()].map(p=>({...p,gp:p.rows.length,
    pts:column(2,p.rows)/p.rows.length,reb:column(3,p.rows),ast:column(4,p.rows),
    fgm:column(5,p.rows),fga:column(6,p.rows),three:column(7,p.rows)})).sort((x,y)=>y.pts-x.pts||y.gp-x.gp);
  const row=p=>`<tr><td>${identity(a,p)}</td><td>${p.gp}</td><td>${p.pts.toFixed(1)}</td>
    <td>${average(p.reb,p.gp)}</td><td>${average(p.ast,p.gp)}</td><td>${average(p.three,p.gp)}</td>
    <td>${average(p.fgm,p.gp)} / ${average(p.fga,p.gp)}</td><td>${percent(p.fgm,p.fga)}</td></tr>`;
  const info=(s,t)=>`<div><span>${s}</span><b>${t}</b></div>`;
  return `<div class="book-head">
      ${info("已记录战绩",teamWins+" 胜 "+(games.length-teamWins)+" 负")}${info("实名场次",confirmed.length+" 场")}
      ${info("实名场均得分",average(scoring,confirmed.length))}
      ${info("场均得分王",leaders[0]?esc(label(leaders[0])):"—")}
    </div>
    <p class="fine">场均统计包括实名战术板、执教、解说和模拟。3D 实战计入战绩，单场可按球衣号码查看。</p>
    ${leaders.length?table(["球员","出场","得分","篮板","助攻","三分命中","投篮","命中率"],leaders.map(row).join("")):
      `<div class="report-empty">暂无实名出场。打一场实名战术板、执教或模拟即可查看。${click("book:fixtures","查看赛程","outline")}</div>`}`;
}
export function upcoming(engine,team){
  const s=engine.state,future=[];
  if(s.phase==="regular"){
    for(let j=s.gamesPlayed;j<Math.min(s.gamesPlayed+5,82);j++){
      const g=engine.fixtures(j).find(g=>[g.home,g.away].includes(team));
      const day=engine.addDays(`${s.season}-10-20`,Math.floor(j*2.2));
      future.push({...g,date:day,roundLabel:"常规赛"});
    }
  }else{
    const game=engine.nextGame();if(game)future.push(game);
  }
  return future;
}
function calendar(engine,team){
  const s=engine.state;
  const games=s.book.map((g,i)=>{
    const home=g.homeId===team,w=result(g)===side(g,team);
    const score=home?[g.homeScore,g.awayScore]:[g.awayScore,g.homeScore];
    const opponent=home?g.awayId:g.homeId;
    return click("book:game:"+i,`<small>${esc(g.date)}</small><b>${esc(g.round)}　${g.num}</b>
      <span>${home?"主":"客"}　${club(opponent)}</span><em class="${w?"win":"loss"}">${w?"胜":"负"}</em>
      <strong>${score.join(" – ")}</strong><span>${esc(g.source)}</span>${icon("right",15)}`,"book-day");
  }).reverse();
  const future=upcoming(engine,team);
  const tiles=future.map(g=>`<div style="${colorVars(CLUB[g.home===team?g.away:g.home])}">
    <small>${esc(g.date.slice(5))}　·　${g.home===team?"主场":"客场"}</small>
    <b>${club(g.home===team?g.away:g.home)}</b></div>`).join("");
  return `<h3>接下来</h3>${tiles?`<div class="book-future">${tiles}</div>`:"<p>本轮没有待赛场次。</p>"}
    <h3>完赛记录　<span>本队比分在前，选择一场查看技术统计</span></h3>
    ${games.join("")||'<p class="report-empty">赛季首战尚未结束。</p>'}`;
}
function summary(a,g,team){
  if(!g)return '<div class="report-empty">还没有已完成的比赛。</div>';
  const h=side(g,team),opp=h?g.homeId:g.awayId;
  const line=[g.homeScore,g.awayScore],anonymous=g.source==="实战";
  const sheets=[h,1-h].map(t=>{
    const id=t?g.awayId:g.homeId, players=g.players[t];
    const showMinutes=players.some(p=>p[10]!=null),details=players.some(p=>p[11]!=null);
    const row=([name,espn,pts,reb,ast,made,fg,three,ftm,fta,seconds,plus,stl,blk,tov,pf])=>`<tr><td>${identity(a,{name,espn},anonymous)}</td>
       ${showMinutes?"<td>"+(seconds==null?"—":Math.floor((seconds+1e-6)/60)+":"+String(Math.floor((seconds+1e-6)%60)).padStart(2,"0"))+"</td>":""}
       <td>${pts}</td><td>${reb}</td><td>${ast}</td><td>${made} / ${fg}</td><td>${three}</td>
       <td>${ftm==null?"—":ftm+" / "+fta}</td>
       ${details?[stl,blk,tov,pf,plus>0?"+"+plus:plus].map(x=>`<td>${esc(x??"—")}</td>`).join(""):""}</tr>`;
    return `<div class="book-club" style="${colorVars(CLUB[id])}">
      <h3>${id}　${club(id)}<span>${t?"客场":"主场"}　·　${line[t]} 分</span></h3>
      ${players.length?table([anonymous?"场上球员":"球员",...(showMinutes?["时间"]:[]),"得分","篮板","助攻","投篮","三分命中","罚球",...(details?["抢断","盖帽","失误","犯规","+/-"]:[])],
        players.slice().sort((a,b)=>b[2]-a[2]).map(row).join("")):"<p>此场只记录了比分。</p>"}</div>`;
  });
  return `<div class="book-top"><span>${esc(g.date)}　/　${esc(g.round)}　·　${esc(g.source)}</span>
    <b>${team}　${line[h]} – ${line[1-h]}　${opp}</b>${click("book:fixtures","全部赛程","outline")}</div>
    <div class="splits">${g.periods.map((p,i)=>`<span>${i<4?"Q"+(i+1):"OT"+(i-3)}　<b>${p[h]} – ${p[1-h]}</b></span>`).join("")}</div>
    ${sheets.join("")}`;
}
export function seasonBook(a,engine,key,index){
  const s=engine.state,b=s.book,t=s.userTeamId,year=b[0]?.season||s.season;
  const buttons=[["season","常规赛"],["post","季后赛"],["fixtures","赛程"],["game","单场战报"]];
  const selectedGame=b[Number.isInteger(index)?index:b.length-1];
  const body=key==="fixtures"?calendar(engine,t):key==="game"?summary(a,selectedGame,t):section(a,b,t,key==="post");
  return `<div class="modal-box season-book" style="${colorVars(CLUB[t])}">
    <div class="dialog-title"><div><div class="section-tag">${year} – ${(year+1)%100}　/　${t}</div>
      <h2>${club(t)}　赛季数据</h2></div>${ico("close","cross","关闭")}</div>
    <div class="result-tabs">${buttons.map(([id,title])=>click("book:"+id,title,selected(key,id))).join("")}</div>
    <div class="book-page">${body}</div><div class="after-actions"><p class="fine">王朝存档内的比赛数据　·　新赛季首战后重置</p>
    ${click("close","返回王朝","outline")}</div></div>`;
}