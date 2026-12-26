import {clamp} from "./clubs.js";
import {clock,range,RACKS,RACK_SIZE,SHOTS} from "./simulation.js";
import {el,ico,click,go,hint,percent,colorVars,icon} from "./kit.js";

const txt=(node,v)=>{if(node&&node.textContent!==String(v))node.textContent=v};
const container=()=>el("hud");
const timeLabel=s=>s>0&&s<10?s.toFixed(1):clock(s);
const attackHints=(touch,pad,practice)=>{
  if(touch)return "";
  const item=(k,g,s)=>hint(pad?g:k,s);
  return item("空格","X","按住投篮")+item("Shift","RT","加速")+item("K","B","变向")+
    (practice?item("Shift + 空格","RT + X","近框终结"):item("J","A","传球")+item("L","LB","挡拆"));
};
const defenseHints=(touch,pad)=>touch?"":hint(pad?"X":"空格","封盖")+hint(pad?"A":"J","切人")+
  hint(pad?"B":"K","抢断")+hint(pad?"LB":"L","跟防");

function scorebar(a){
  const m=a.match;
  if(m.cfg.challenge)return `<section class="practice-score contest-live">
    <div class="practice-legend"><b>3PT</b><span>三分挑战</span></div>
    <div class="rack"><span id="rack-name"></span><div>${Array.from({length:RACK_SIZE},(_,i)=>`<i id="spot-${i}">${i===RACK_SIZE-1?2:1}</i>`).join("")}</div></div>
    <div><span>得分</span><b id="rack-points"></b></div>
    <div><span>倒计时</span><b id="rack-time"></b></div></section>`;
  if(m.cfg.practice)return `<section class="practice-score">
    <div class="practice-legend"><b>FREE SHOOT</b><span>自由训练</span></div>
    <div><span>命中 / 出手</span><b id="shoot-count"></b></div>
    <div><span>命中率</span><b id="shoot-pct"></b></div>
    <div><span>连续命中</span><b id="shoot-streak">0</b></div>
  </section>`;
  const team=(club,t)=>`<div class="score-team" style="${colorVars(club)}" id="score-team-${t}">
    <div class="score-abbr">${club.id}<i></i></div>
    <b id="score-${t}">${m.score[t]}</b></div>`;
  return `<section class="scorebar">
    <div class="score-head"><b>CL<span>27</span></b>　<span>${m.cfg.n} V ${m.cfg.n}　/　${a.gmGame?a.gmGame.game.roundLabel:"快速比赛"}</span></div>
    <div class="score-body">${team(m.cfg.clubs[0],0)}${team(m.cfg.clubs[1],1)}
      <div class="clocks"><div><span id="game-period">${m.label}</span><b id="game-clock"></b></div><strong id="shot-clock"></strong></div>
    </div>
  </section>`;
}
export class MatchHud {
  constructor(a){
    this.a=a;this.root=container();this.nodes=new Map();this.refresh();
  }
  node(id){let v=this.nodes.get(id);if(!v){v=el(id);this.nodes.set(id,v)}return v}
  refresh(){
    const {a}=this,m=a.match,c=m.cfg;
    this.touch=a.cfg.touch==="on"||a.cfg.touch==="auto"&&a.input.touch;
    this.offense=attackHints(this.touch,a.input.padActive,c.practice);
    this.defense=defenseHints(this.touch,a.input.padActive);
    this.nodes.clear();
    const meter=t=>`<div class="control-id who-${t}" id="control-${t}" hidden>
      <span class="number" id="number-${t}"></span><b id="pos-${t}"></b><span class="dir">${t?"◀":"▶"}</span></div>
      <div class="meter meter-${t}" id="meter-${t}" hidden><i id="green-${t}"></i><b id="needle-${t}"></b></div>`;
    this.root.innerHTML=`<div class="play-ui ${this.touch?"touch-screen":""}">
      <div class="in-game">
        <div class="situation"><b id="situation"></b><span id="location"></span></div>
        <div class="tools">${ico("camera","camera","镜头 C")}${ico("replay","replay","即时回放 R")}${ico("pause","pause","暂停 Esc")}</div>
      </div>
      <div class="event-box" id="event-box" hidden><b id="event-lead"></b><span id="event-sub"></span></div>
      <div class="hud-banner" id="hud-banner" hidden><span id="banner-small"></span><strong id="banner-title"></strong></div>
      ${[0,1].slice(0,c.players).map(meter).join("")}
      <div class="live-hints" id="live-hints" ${!a.cfg.hints||this.touch?"hidden":""}></div>
      ${scorebar(a)}
      ${!this.touch?"":`<div class="stick"><i></i></div><div class="buttons-pad">${[["shoot","投"],["pass","传"],["move","变向"],["screen","挡拆"],["sprint","加速"]].map(([k,txt])=>
        `<button data-pad="${k}" id="pad-${k}">${txt}</button>`).join("")}</div>`}
    </div>`;
    this.ui=this.root.querySelector(".play-ui");this.left=false;
    if(this.touch)a.input.touchZone(this.root);
    this.poss=-1;this.update(true);
  }
  event(e){
    const m=this.a.match;
    const club=m.cfg.clubs[e.team]?.id||"";
    const set=(title,sub="",quality="",duration=1.2)=>{
      const box=this.node("event-box");box.hidden=false;
      box.className="event-box "+quality;
      txt(this.node("event-lead"),title);txt(this.node("event-sub"),sub);
      this.until=m.elapsed+duration;
    };
    switch(e.type){
      case "foul":set("投篮犯规",e.player+"　·　"+(e.attempts===1?"加罚 1 球":e.attempts+" 次罚球"),"red",1.9);break;
      case "line":set("罚球 "+e.current+" / "+e.total,club+"　·　"+e.player);break;
      case "shot":
        if(e.human){
          const timing=e.finish?"":(e.error<0?"早 ":"晚 ")+Math.round(Math.abs(e.error)*1000)+" ms　·　";
          const cover=e.free?"罚球":e.pressure<.10?"大空位":"干扰 "+Math.round(e.pressure*100)+"%";
          set(e.kind,`${timing}${e.distance.toFixed(1)} m　·　${cover}`,e.perfect?"green":"",1.7);
        }
        break;
      case "score":
        if(m.cfg.challenge){set(e.points===2?"双倍球　+2":"命中　+1",RACKS[m.rack][2],"green",.65);break}
        set(`${club}　+${e.points}`,(e.free?"罚球命中":e.dunk?"暴扣":e.great?"完美出手":e.points===3?"三分命中":"进球")+
          (e.assist?"　·　"+e.assist+"助攻":m.run[e.team]>=6&&!m.cfg.practice?"　·　连得 "+m.run[e.team]+" 分":""),"green",1.58);break;
      case "turnover":set(e.reason,club+"　交换球权","red");break;
      case "block":set("封盖",club+"　·　"+e.player,"green");break;
      case "steal":set("抢断",club+"　·　"+e.player,"green");break;
      case "screen":set("挡拆",e.player+"上提掩护");break;
      case "fake":set("投篮假动作","按住投篮，进入绿区松开");break;
      case "rebound":if(!m.cfg.practice)set(e.offensive?"进攻篮板":"防守篮板",club+"　·　"+e.player);break;
      case "period":case "start":this.node("event-box").hidden=true;break;
    }
  }
  update(skipProject=false){
    const {a}=this,m=a.match,c=m.cfg,v=a.view;
    const get=id=>this.node(id);
    const player=m.units[0];
    const free=m.phase==="free",mode=c.challenge?"rack"+m.currentShot:free?"ft"+m.trip.turn:m.poss;
    if(this.poss!==mode){
      this.poss=mode;
      const off=m.poss===0;
      get("live-hints").innerHTML=free?hint(a.input.padActive?"X":"空格","按住投篮，进入绿区松开"):off?this.offense:this.defense;
      txt(get("situation"),c.practice?"瞄准右侧篮筐　→":(off?"P1　进攻　→":"←　"+(c.players===2?"P2":"CPU")+"　进攻"));
      if(free)txt(get("situation"),`${c.clubs[m.poss].id}　罚球 ${m.trip.turn} / ${m.trip.total}`);
      if(c.challenge){
        const key=this.touch?"投":a.input.padActive?"X":"空格";
        txt(get("situation"),`三分挑战　/　${m.currentShot+1} · ${SHOTS}`);
        get("live-hints").innerHTML=hint(key,"绿区松开得分　·　每组第 5 球双倍");
        if(this.touch){
          for(const n of this.root.querySelectorAll('.stick,[data-pad]:not([data-pad="shoot"])'))n.hidden=true;
        }
      }
      if(this.touch)for(const [k,x,y] of [["shoot","投","盖"],["pass","传","切"],["move","变向","抢断"],["screen","挡拆","跟防"]])txt(get("pad-"+k),off?x:y);
      if(!c.practice)for(let t=0;t<2;t++)get("score-team-"+t).classList.toggle("has-ball",m.poss===t);
    }
    txt(get("location"),m.poss===0?`${player.name}　·　距离 ${range(player).toFixed(1)} m`:m.owner?`防守　·　${player.name}`:"争夺球权");
    if(c.challenge){
      txt(get("location"),RACKS[m.rack][2]+(m.currentShot%RACK_SIZE===4?"　·　双倍球":""));
      txt(get("rack-time"),timeLabel(m.time));
      get("rack-time").classList.toggle("urgent",m.time<10);
      txt(get("rack-points"),m.score[0]);
      txt(get("rack-name"),`第 ${m.rack+1} 组　/　${RACKS.length}`);
      for(let i=0;i<RACK_SIZE;i++){
        const j=m.rack*RACK_SIZE+i,shot=m.shots[j];
        const state=shot&&(m.ball.type!=="shot"||j<m.currentShot)?(shot.made?"made":"missed"):j===m.currentShot?"next":"";
        if(get("spot-"+i).className!==state)get("spot-"+i).className=state;
      }
    }else if(c.practice){
      const s=player.stats;
      txt(get("shoot-count"),s.fgm+" / "+s.fga);txt(get("shoot-pct"),percent(s.fgm,s.fga));
      let streak=0;
      for(let i=m.shots.length-1-(m.ball.type==="shot"?1:0);i>=0&&m.shots[i].made;i--)streak++;
      txt(get("shoot-streak"),streak);
    }else{
      for(let t=0;t<2;t++)txt(get("score-"+t),m.score[t]);
      txt(get("game-period"),m.label);
      txt(get("game-clock"),m.timed?timeLabel(m.time):"抢分");
      const shot=get("shot-clock"),s=m.clock;
      txt(shot,free?"FT":m.timed&&s>=m.time?"—":s<5?s.toFixed(1):Math.ceil(s));
      shot.classList.toggle("urgent",!free&&s<5&&(!m.timed||s<m.time));
    }
    if(m.elapsed>this.until)get("event-box").hidden=true;
    const banner=get("hud-banner");
    banner.hidden=m.phase!=="period"&&!(a.ready>0);
    if(!banner.hidden){
      txt(get("banner-small"),a.ready>0?`${c.clubs[0].id}　/　${c.practice?"TRAINING":c.clubs[1].id}`:m.score.join("　—　"));
      txt(get("banner-title"),a.ready>0?(c.challenge?"三分挑战":c.practice?"自由训练":"准备开球"):m.period>=c.periods?"加时赛":m.label+" 结束");
    }
    if(skipProject)return;
    if(!this.touch){
      const p=m.units[m.poss===1&&c.players===2?1:0];
      const point=v.project(p.x,0,p.z+.75);
      const overlaps=point.x>innerWidth*(this.left?.51:.59)&&point.y>innerHeight*(this.left?.74:.81);
      const left=c.challenge?p.z>3:overlaps;
      if(this.left!==left){this.left=left;this.ui.classList.toggle("score-left",left)}
    }
    for(let t=0;t<c.players;t++){
      const p=m.units[t],pos=v.project(p.x,0,p.z+0.77);
      const id=get("control-"+t);
      id.hidden=c.challenge||free&&t!==m.poss||pos.depth>1||pos.y>innerHeight-8||a.ready>0;
      if(!id.hidden){
        id.style.transform=`translate3d(${Math.round(clamp(pos.x,46,innerWidth-46))}px,${Math.round(Math.min(pos.y,innerHeight-32))}px,0) translateX(-50%)`;
        txt(get("number-"+t),c.players===2?"P"+(t+1):p.index+1);txt(get("pos-"+t),p.name);
      }
      const gauge=get("meter-"+t);
      gauge.hidden=!p.charging;
      if(!gauge.hidden){
        const head=v.project(p.x,p.height+(free?.93:1.05),p.z);
        gauge.style.transform=`translate3d(${clamp(head.x,85,innerWidth-85)}px,${Math.max(35,head.y)}px,0) translateX(-50%)`;
        const ratio=100/(p.window.optimal*1.54),green=get("green-"+t);
        green.style.left=(p.window.optimal-p.window.tolerance)*ratio+"%";
        green.style.width=2*p.window.tolerance*ratio+"%";
        get("needle-"+t).style.left=clamp(p.charge*ratio,0,100)+"%";
      }
    }
  }
}

export function paused(a){
  const m=a.match,practice=m.cfg.practice;
  const title=practice?"训练暂停":"比赛暂停";
  return `<div class="modal-box paused">
    <div class="section-tag">PAUSED　/　${m.label} ${m.timed?"　"+timeLabel(m.time):""}</div>
    <h2>${title}</h2>
    <p>${practice?`命中 ${m.summary(0).fgm} 球　/　${m.summary(0).fga} 次出手`:`${m.cfg.clubs[0].id}　${m.score[0]}　—　${m.score[1]}　${m.cfg.clubs[1].id}`}</p>
    ${go("resume","继续"+(practice?"训练":"比赛"))}
    <div class="pause-menu">
      ${click("stats",icon("stats")+"比赛数据","outline")}
      ${click("replay",icon("replay")+"即时回放","outline",a.frames.length<4?"disabled":"")}
      ${click("settings",icon("settings")+"游戏设置","outline")}
      ${click("help",icon("pad")+"操作指南","outline")}
    </div>
    ${click("leave",a.gmGame?"放弃比赛并返回王朝":practice?"结束训练":"退出本场","quit-game")}
  </div>`;
}
export function leavePrompt(a){
  return `<div class="modal-box prompt"><h2>结束本场比赛？</h2><p>${a.gmGame?"当前比分不会写入王朝战绩，赛程保持不变。":"本场比赛进度会丢失。"}</p>
    <div>${click("pause","继续暂停","outline")}${go("confirm-leave","确认退出")}</div></div>`;
}
export function replayHud(a){
  return `<div class="replay-hud">
    <header><b>${icon("replay")} REPLAY　<span>${a.match.cfg.clubs[0].id}</span></b>
      <span>空格 暂停　 /　 ← → 逐帧　 /　 ↑ ↓ 调速　 /　 C 镜头</span>
      ${click("stop-replay","结束回放 "+icon("cross",16),"outline")}</header>
    <div class="replay-time">
      ${click("playback:accept","暂停","outline",'id="replay-toggle"')}
      ${click("playback:up","0.6×","outline",'id="replay-rate"')}
      ${ico("playback:left","left","后退")}
      <input type="range" id="replay-slider" min="0" max="${a.replay.end}" step="1" value="0" aria-label="回放进度">
      ${ico("playback:right","right","前进")}
      <output id="replay-time">0.00 s</output>
      ${click("playback:camera","环绕","outline",'id="replay-camera"')}
    </div></div>`;
}
function statsRows(m,t){
  const team=m.cfg.clubs[t];
  const all=m.summary(t);
  const row=(name,s)=>`<tr><td>${name}</td><td>${s.pts}</td><td>${s.reb}</td><td>${s.ast}</td><td>${s.stl}</td><td>${s.blk}</td><td>${s.tov}</td><td>${s.fgm}/${s.fga}</td><td>${s.tpm}/${s.tpa}</td>${m.timed&&m.cfg.n===5?`<td>${s.ftm}/${s.fta}</td><td>${s.pf}</td>`:""}</tr>`;
  return `<div class="box-detail" style="${colorVars(team)}">
    <div class="box-caption"><b>${team.id}　${team.city}${team.name}</b><span>命中率　${percent(all.fgm,all.fga)}</span></div>
    <table><thead><tr>${["位置","得分","篮板","助攻","抢断","盖帽","失误","投篮","三分",...(m.timed&&m.cfg.n===5?["罚球","犯规"]:[])].map(s=>`<th>${s}</th>`).join("")}</tr></thead>
    <tbody>${m.teams[t].map(p=>row(p.name,p.stats)).join("")}${row("全队",all)}</tbody></table>
  </div>`;
}
// Both teams’ attempts are oriented to the same basket for direct comparison.
export function shotPlot(m,t){
  const team=m.cfg.clubs[t],shots=m.shots.filter(e=>e.team===t&&!e.free);
  const deep=shots.filter(e=>e.pts===3);
  const marks=shots.map(e=>{
    const x=80+e.z*10*(t?1:-1),y=143.2-e.x*10*(t?-1:1);
    const title=`<title>${e.made?"命中":"未中"}　${e.pts} 分</title>`;
    return e.made?`<circle cx="${x}" cy="${y}" r="2.38" fill="#bcff62" stroke="#16230e" stroke-width=".52">${title}</circle>`:
      `<path transform="translate(${x},${y})" d="M-2 -2L2 2M-2 2L2 -2" stroke="#ff674a" stroke-width="1.25">${title}</path>`;
  }).join("");
  const stat=v=>`${v.filter(e=>e.made).length} / ${v.length}`;
  const length=shots.some(e=>e.x*(t?-1:1)<-0.2)?290:153;
  return `<div class="shot-chart" style="${colorVars(team)}">
    <div class="box-caption"><b>${team.id}　${team.name}</b><span>三分　${stat(deep)}</span></div>
    <svg viewBox="0 -4 160 ${length+8}" fill="none" aria-label="${team.name} 出手图">
      <g stroke="#747984" stroke-width=".65">
        <path d="M4 0h152v286H4zM4 143h152M55 0v58h50V0M13 0v44A72.3 72.3 0 0 0 147 44V0M71 12h18"/>
        <circle cx="80" cy="16.7" r="2.3" stroke="#f5f0de" stroke-width=".9"/>
        <circle cx="80" cy="58" r="18.3"/><circle cx="80" cy="143" r="18"/>
        <path d="M68 15v2a12 12 0 0 0 24 0v-2"/>
      </g>${marks}
    </svg>
    <div class="plot-legend"><b>● 命中</b><i>× 未中</i><span>投篮　${stat(shots)}</span></div>
  </div>`;
}
function rackReport(m){
  return `<div class="rack-report">${RACKS.map((r,i)=>{
    const shots=m.shots.slice(i*RACK_SIZE,(i+1)*RACK_SIZE);
    const points=shots.reduce((sum,s)=>sum+(s.made?s.value:0),0);
    const spots=Array.from({length:RACK_SIZE},(_,j)=>{
      const shot=shots[j];
      return `<i class="${!shot?"":shot.made?"made":"missed"}">${!shot?"·":shot.made?"+"+shot.value:"×"}</i>`;
    });
    return `<div><b>0${i+1}　${r[2]}</b><div>${spots.join("")}</div><span>${points} / 6</span></div>`;
  }).join("")}</div>`;
}
function resultBody(a){
  const m=a.match,practice=m.cfg.practice,pair=practice?[0]:[0,1];
  if(m.cfg.challenge&&a.resultTab==="box")return rackReport(m);
  if(a.resultTab==="chart")return `<div class="result-flex plots">${pair.map(t=>shotPlot(m,t)).join("")}</div>`;
  if(a.resultTab==="runs")return `<div class="timeline">${m.history.slice().reverse().map(s=>`<div style="${colorVars(m.cfg.clubs[s.team])}"><i>${m.timed?`${s.period<=4?"Q"+s.period:"OT"+(s.period-4)}　${timeLabel(s.time)}`:"+"+s.points}</i><b>${m.cfg.clubs[s.team].id}</b>
      <span>${s.player}　${m.cfg.challenge?(s.points===2?"双倍球":"三分命中"):s.free?"罚球命中":s.dunk?"扣篮":s.kind==="上篮"?"上篮":s.points===3?"三分命中":"两分命中"}${s.assist?"　·　"+s.assist+"助攻":""}</span>
      <strong>${s.score.join(" — ")}</strong></div>`).join("")||"<p>暂无得分记录</p>"}</div>`;
  return `<div class="result-flex">${pair.map(t=>statsRows(m,t)).join("")}</div>`;
}
export function results(a){
  const m=a.match,done=m.phase==="final",club=m.cfg.clubs,practice=m.cfg.practice;
  const top=m.cfg.challenge?(done?(a.personalBest?"刷新纪录":"挑战结束"):"三分挑战"):done?(m.cfg.players===2?"P"+(m.outcome+1)+" 获胜":m.outcome?"惜败":"胜利"):practice?"自由训练":"比赛数据";
  const button=t=>click("result:"+t[0],t[1],a.resultTab===t[0]?"selected":"");
  return `<div class="modal-box postgame">
    <div class="result-title"><span>${done?"FINAL":"STATS"}　 /　 ${m.label}</span><h2>${top}</h2>
      <span>${m.cfg.challenge?"本机最佳　"+a.bestThree+" / 30":done?a.gmGame?(a.gmError?"赛程写入失败":"王朝战绩已更新"):"快速比赛":m.timed?timeLabel(m.time):""}</span></div>
    <div class="final-line">${m.cfg.challenge?`<b>${m.score[0]} / 30 分　·　命中 ${m.summary(0).fgm} / ${m.summary(0).fga}</b>`:practice?`<b>${club[0].name}　·　命中 ${m.summary(0).fgm} / ${m.summary(0).fga}</b>`:
      `<span style="${colorVars(club[0])}">${club[0].id}　${club[0].name}</span>
      <b>${m.score[0]} <i>—</i> ${m.score[1]}</b>
      <span style="${colorVars(club[1])}">${club[1].name}　${club[1].id}</span>`}</div>
    ${m.splits.length?`<div class="splits">${m.splits.map(g=>`<span>${g.label}　<b>${g.pts.join(" - ")}</b></span>`).join("")}</div>`:""}
    <div class="result-tabs">${[["box",m.cfg.challenge?"各点得分":"技术统计"],["chart","出手分布"],["runs","得分记录"]].map(button).join("")}</div>
    <div class="result-scroll">${resultBody(a)}</div>
    <div class="after-actions">
      ${click("replay",icon("replay",18)+" 回放","outline",a.frames.length<4?"disabled":"")}
      ${done&&!a.gmGame?click("again","再来一场","outline"):""}
      ${go(done?"confirm-leave":"pause",done?a.gmGame?"返回王朝":practice?"返回训练馆":"返回选队":"返回暂停")}
    </div>
  </div>`;
}
