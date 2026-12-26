import {offenses,defenses} from "./coach.js";
import {crest} from "./crest.js";
import {label,photo,localText} from "./league.js";
import {esc,click,ico,go,nav,percent,choice,colorVars,icon} from "./kit.js";
import {clock} from "./simulation.js";

const who=p=>esc(label(p));
const activeRow=(p,i,focus,preferred,a)=>{
  const s=p.s;
  return click("seat:"+i,`<div class="desk-number">${photo(p,a.cfg.photos)}</div>
    <div class="desk-name"><b>${who(p)}</b><span>${esc(p.pos)}　${p.ovr} OVR ${preferred===p?"　★ 主攻":""}</span></div>
    <div class="energy ${p.energy<42?"low":""}"><i><b style="width:${p.energy.toFixed(1)}%"></b></i><small>${Math.round(p.energy)}%</small></div>
    <span>${s.pts}</span><span>${s.reb}</span><span>${s.ast}</span><span class="${s.pf>3?"warning":""}">${s.pf}</span>`,
    "desk-row "+(focus===i?"sel":""));
};
function tally(m){
  const club=(t)=>{
    const c=m.clubs[t];
    return `<div class="coach-abbr" style="${colorVars(c)}">${crest(c)}<b>${c.id}</b><span>${c.name}　·　${m.home===t?"主":"客"}</span></div>`;
  };
  return `<div class="coach-line">
    ${club(0)}
    <strong>${m.score[0]}</strong>
    <div class="coach-clock"><b>${m.done?"FINAL":m.label+"　"+clock(m.time)}</b>
      <small>${m.done?m.clubs[m.outcome].name+"获胜":m.clubs[m.poss].name+"球权"}</small>
    </div>
    <strong>${m.score[1]}</strong>
    ${club(1)}
  </div>`;
}
function commands(a,m){
  const prefs=m.prefer;
  const focused=m.active[0][a.focusPlayer];
  const action=(key,choices)=>choices.find(v=>v[0]===key)?.[1];
  return `<div class="coach-layout">
    <section class="desk-left panel-dark">
      <div class="desk-top"><h3>场上五人</h3>${click("restore","首发","text-btn")}${click("rotate","智能轮换","text-btn")}</div>
      <div class="desk-head"><span></span><span>选择席位</span><span>体力</span><span>分</span><span>板</span><span>助</span><span>犯</span></div>
      ${m.active[0].map((p,i)=>activeRow(p,i,a.focusPlayer,prefs,a)).join("")}
      <div class="desk-actions">${click("focus",icon("star",15)+(prefs===focused?"恢复均衡球权":"设为主攻手"),"outline")}${click("swap",icon("swap",16)+"换人","outline")}</div>
      <p class="fine">主攻手得到更多球权，消耗更多体力。体力下降会影响攻防表现。</p>
    </section>
    <section class="desk-plan panel-dark">
      <div class="desk-top"><h3>战术安排</h3></div>
      ${choice("进攻","offense",m.attacks[0],offenses)}
      ${choice("防守","defense",m.guards[0],defenses)}
      <div class="scouting">
        <small>下一回合　/　对手部署</small>
        <p>${action(m.attacks[1],offenses)}　·　${action(m.guards[1],defenses)}</p>
        <p class="fine">${{switch:"换防能限制挡拆，持球错位时可选择攻框。",drop:"对手收缩篮下，可以利用外线空位。",chase:"防守人紧贴射手，突破分球和空切更有效。",press:"紧逼容易制造失误，也会消耗对方体力。"}[m.guards[1]]}</p>
      </div>
    </section>
    ${feed(m)}
  </div>
  <div class="coach-controls"><div>${click("coach-stats",icon("stats",17)+" 技术统计","outline")}</div>
    ${click("advance:all","模拟至终场","outline")}
    ${click("advance:period","打完本节","outline")}
    ${click("advance:two","推进 2 分钟","outline")}
    ${go("advance:one","下一回合")}
  </div>`;
}
function feed(m){
  const lines=m.log.slice(-100).reverse();
  return `<section class="desk-feed panel-dark">
    <div class="desk-top"><h3>比赛实况</h3><span>${m.run[0]||m.run[1]?m.clubs[m.run[0]?0:1].id+" 连得 "+Math.max(...m.run)+" 分":"逐回合"}</span></div>
    <div class="desk-feed-scroll">${lines.map(e=>`<div style="${e.side>=0?colorVars(m.clubs[e.side]):""}">
      <div><span>${e.q<=4?"Q"+e.q:"OT "+(e.q-4)}　${e.clock}</span>${e.pts?`<b>${m.clubs[e.side].id}　+${e.pts}</b>`:""}<strong>${e.score.join(" – ")}</strong></div>
      <p>${esc(localText(e.text))}</p></div>`).join("")}</div>
  </section>`;
}
function report(a,m,t){
  const c=m.clubs[t],stats=m.stats(t);
  const row=(label,s)=>`<tr><td>${label}</td><td>${Math.floor(s.seconds/60)}</td><td>${s.pts}</td>
    <td>${s.reb}</td><td>${s.ast}</td><td>${s.stl}</td><td>${s.blk}</td><td>${s.tov}</td>
    <td>${s.pf}</td><td>${s.fgm}/${s.fga}</td><td>${s.tpm}/${s.tpa}</td><td>${s.ftm}/${s.fta}</td>
    <td>${s.plus>0?"+":""}${s.plus}</td></tr>`;
  const tab=(id,x)=>click("sheet:"+id,x,id===t?"selected":"");
  const summary=`<section class="panel-dark report-table" style="${colorVars(c)}">
    <div class="desk-top"><div class="result-tabs">${tab(0,m.clubs[0].name)}${tab(1,m.clubs[1].name)}</div>
      <span>投篮 ${percent(stats.fgm,stats.fga)}　/　三分 ${percent(stats.tpm,stats.tpa)}</span></div>
    <div class="report-scroll"><table><thead><tr>${["球员","分钟","得分","篮板","助攻","抢断","盖帽","失误","犯规","投篮","三分","罚球","正负"].map(x=>`<th>${x}</th>`).join("")}</tr></thead>
      <tbody>${m.players[t].filter(p=>p.s.seconds).sort((x,y)=>y.s.pts-x.s.pts||y.s.seconds-x.s.seconds)
      .map(p=>row(who(p),p.s)).join("")}${row("全队",{...stats,plus:m.score[t]-m.score[1-t]})}</tbody></table></div>
    <div class="splits">${m.splits.map(s=>`<span>${s.q<=4?"Q"+s.q:"OT"+(s.q-4)}　<b>${s.pts.join(" - ")}</b></span>`).join("")}</div>
  </section>`;
  const p=m.mvp;
  return `<div class="report-body">${summary}${m.done?`<section class="desk-mvp panel-dark" style="${colorVars(m.clubs[p.team])}">
    <div class="mvp-pic">${photo(p,a.cfg.photos,true)}</div><div class="mvp-copy">
    <div class="section-tag">PLAYER OF THE GAME</div>
    <h2>${who(p)}</h2><p>${p.s.pts} 得分　${p.s.reb} 篮板　${p.s.ast} 助攻</p></div></section>`:feed(m)}</div>
    <div class="coach-controls"><p class="fine">${m.done&&a.gmGame?(a.gmError?"赛程写入失败":"已计入王朝战绩"):"数据为当前执教局的模拟结果。"}</p>
      ${m.done?click("coach-feed","得分回顾","outline"):""}
      ${go(m.done?"end-desk":"coach-stats",m.done?(a.gmGame?"返回王朝":"返回选队"):"继续执教")}</div>`;
}
export function coaching(a){
  const m=a.desk;
  return `<div class="page layout coaching" style="${colorVars(m.clubs[0])}">
    ${nav(m.done?"赛后统计":"战术执教","COACH MODE",ico("full","full","全屏"))}
    ${tally(m)}
    ${a.sheet>=0?report(a,m,a.sheet):commands(a,m)}
  </div>`;
}
export function bench(a){
  const m=a.desk,p=m.active[0][a.focusPlayer];
  const choices=m.bench(0);
  return `<div class="modal-box swap-desk"><div class="dialog-title"><h2>换下 ${who(p)}</h2>${ico("close","cross","关闭")}</div>
    <div class="bench-list">${choices.map((p,i)=>click("sub:"+i,`${photo(p,a.cfg.photos)}<b>${who(p)}</b><span>${p.pos}</span>
    <span>体力 ${Math.round(p.energy)}%</span><strong>${p.ovr}</strong>`,"bench-item",m.eligible(p)?"":"disabled")).join("")||"暂无可用替补"}</div>
  </div>`;
}
export function coachExit(a){
  return `<div class="modal-box prompt"><h2>退出执教？</h2><p>当前比赛未结束，退出后不记入战绩。</p>
    <div>${click("close","继续执教","outline")}${go("end-desk","确认退出")}</div></div>`;
}
export function coachFeed(a){
  return `<div class="modal-box swap-desk"><div class="dialog-title"><h2>得分回顾</h2>${ico("close","cross","关闭")}</div>
    <div class="bench-list">${a.desk.log.filter(x=>x.pts).map(x=>`<p>${x.q>4?"OT "+(x.q-4):"Q"+x.q}　${x.clock}　${esc(localText(x.text))}　<b>${x.score.join(" – ")}</b></p>`).join("")}</div></div>`;
}
