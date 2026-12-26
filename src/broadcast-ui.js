import {cameras} from "./views.js";
import {VENUES} from "./venues.js";
import {crest} from "./crest.js";
import {click,icon,go,colorVars,hint,percent,choice} from "./kit.js";
import {padHint} from "./lobby.js";
import {clamp} from "./clubs.js";
import {clock} from "./simulation.js";

const teamName=t=>`<span class="tv-city">${t.city}</span><strong class="tv-team">${t.name}</strong>`;
const label=m=>m.timed?`${m.cfg.period/60} 分钟 × ${m.cfg.periods} 节`:`抢 ${m.cfg.to} 分`;
export function faceoff(a){
 const m=a.match,c=m.cfg;
 const club=(t,i)=>{
  const home=(c.homeSide||0)===i,who=c.players===0?(c.broadcast==="coach"&&!i?"主教练":"CPU"):i?(c.players===2?"P2":"CPU"):"P1";
  return `<div class="intro-club" style="${colorVars(t)}">
   <div class="intro-copy"><small>${who}　/　${home?"主场":"客场"}</small>${teamName(t)}</div>${crest(t)}
  </div>`;
 };
 return `<section id="match-intro" class="match-intro" hidden aria-label="本场对阵">
   <div class="intro-row"><div class="intro-now"><span>COURTLINE <em>27</em></span>${a.gmGame?a.gmGame.game.roundLabel:c.career?"生涯　/　第 "+c.career.year+" 赛季":c.broadcast==="watch"?"电脑对战":c.broadcast==="coach"?"临场执教":"快速比赛"}</div>
    <div class="intro-teams">${club(c.clubs[0],0)}<b class="intro-vs">VS</b>${club(c.clubs[1],1)}</div>
    <div class="intro-rule">${c.rosterSheets?"实名战术板　/　":""}${c.n} V ${c.n}　 /　${label(m)}　 /　${a.cfg.arena==="night"?"夜场":VENUES[c.clubs[c.homeSide||0].id].name}</div>
   </div>
   ${click("skip-intro",a.input.padActive?hint("菜单","跳过"):a.input.touch?`跳过 ${icon("next",15)}`:hint("Enter","跳过"),"skip-intro")}
 </section>`;
}
export function broadcastScore(a){
 const m=a.match;
 const team=(c,t)=>`<div class="score-team" style="${colorVars(c)}" id="score-team-${t}">
   <div class="score-abbr">${crest(c)}<span>${c.id}</span><i></i></div>
   <b id="score-${t}">${m.score[t]}</b>
   <small class="score-add" id="score-add-${t}" hidden></small>
 </div>`;
 return `<section class="scorebar tv-score" aria-label="本场比分">
  <div class="score-head"><b>COURTLINE <span>27</span></b>
   <strong id="team-bonus" class="team-bonus" hidden></strong>
   <span>${m.cfg.n} V ${m.cfg.n}　/　${a.gmGame?a.gmGame.game.roundLabel:m.cfg.career?"球员生涯":m.cfg.rosterSheets?"实名战术板":"快速比赛"}</span></div>
  <div class="score-body">${team(m.cfg.clubs[0],0)}${team(m.cfg.clubs[1],1)}
   <div class="clocks"><div><span id="game-period"></span><b id="game-clock"></b></div><strong id="shot-clock"></strong></div>
  </div>
 </section>`;
}
const arc="M14.78 126.61 A114 114 0 0 0 14.78 9.39";
export function shootingMeter(a,t){
 const mode=a.cfg.meter;
 if(mode==="off")return "";
 const markup=mode==="bar"?`<i id="green-${t}"></i><b id="needle-${t}"></b>`:
 `<svg viewBox="0 0 48 136" fill="none" aria-hidden="true">
    <path d="${arc}" stroke="#f9fcff" stroke-width="17" stroke-linecap="round"/>
    <path d="${arc}" stroke="#0a0e1b" stroke-width="14" stroke-linecap="round"/>
    <path d="${arc}" stroke="#364159" stroke-width="9.5" stroke-linecap="round"/>
    <path d="${arc}" class="arc-power" pathLength="100" stroke-width="9.5" id="power-${t}"/>
    <path d="${arc}" class="arc-window" pathLength="100" stroke-width="10" id="green-${t}"/>
    <path d="M-16 -5L-7 -2H9V2H-7L-16 5Z" fill="#fff" stroke="#080916" stroke-width="1.3" id="needle-${t}"/>
  </svg>`;
 return `<div class="${mode==="bar"?"meter":"arc-gauge"} meter-${t}" id="meter-${t}" hidden>${markup}</div>`;
}
// The indicator, green segment and simulation all consume the same per-attempt window.
// Release time on the final tick is retained briefly, even if possession changes.
export function paintMeter(hud,t,p,free){
 const {a}=hud,m=a.match,mode=a.cfg.meter;
 if(mode==="off")return;
 const get=id=>hud.node(id+"-"+t),meter=get("meter");
 const last=hud.released?.[t];
 const hold=last&&last.until>=m.elapsed;
 if(!p.charging&&!hold){meter.hidden=true;return}
 if(!p.charging&&hold)return;
 if(!p.window)return;
 meter.hidden=false;meter.classList.remove("perfect","miss");
 const head=a.view.project(p.x,p.height+(free?.93:1.05),p.z);
 positionMeter(hud,t,p,head,p.window,p.charge);
}
function positionMeter(hud,t,p,head,window,charge){
 const get=id=>hud.node(id+"-"+t),meter=get("meter");
 const green=get("green"),needle=get("needle");
 const unit=1/(window.optimal*1.54),fraction=clamp(charge*unit);
 const low=clamp((window.optimal-window.tolerance)*unit),length=clamp(window.tolerance*2*unit);
 if(hud.a.cfg.meter==="bar"){
   const extent=Math.min(150,Math.max(65,innerWidth*.06));
   meter.style.transform=`translate3d(${clamp(head.x,extent,innerWidth-extent)}px,${Math.max(28,head.y)}px,0) translateX(-50%)`;
   green.style.left=100*low+"%";green.style.width=100*length+"%";
   needle.style.left=100*fraction+"%";return;
 }
 const size=clamp(innerHeight*.165,69,171);
 // Put the gauge behind the shooting shoulder, away from the ball's path.
 const feet=hud.a.view.project(p.x,0,p.z);
 const height=Math.abs(feet.y-head.y);
 const offset=clamp(Math.max(size*.39,height*.196),31,innerWidth*.195);
 const release=hud.a.view.project(p.x+.37*Math.sin(p.angle),p.height+.475,p.z+.37*Math.cos(p.angle));
 let dx=offset*(Math.abs(release.x-head.x)>4?Math.sign(head.x-release.x):(t?1:-1));
 if(head.x+dx<size*.21||head.x+dx>innerWidth-size*.21)dx=-dx;
 const x=clamp(head.x+dx,size*.21,innerWidth-size*.21);
 const y=clamp(head.y+height*.31-size*.55,12,innerHeight-size-12);
 meter.style.transform=`translate3d(${Math.round(x)}px,${Math.round(y)}px,0) translateX(-50%)`;
 green.setAttribute("stroke-dasharray",`${length*100} 110`);
 green.setAttribute("stroke-dashoffset",-low*100);
 get("power").setAttribute("stroke-dasharray",`${fraction*100} 110`);
 const angle=.54-1.08*fraction;
 needle.setAttribute("transform",`translate(${-83+114*Math.cos(angle)} ${68+114*Math.sin(angle)}) rotate(${angle*180/Math.PI})`);
}
export function released(hud,e){
 if(!e.human||e.finish||hud.a.cfg.meter==="off")return;
 const meter=hud.node("meter-"+e.team),m=hud.a.match,p=m.ball.from;
 if(!meter||meter.hidden||!p?.window)return;
 const head=hud.a.view.project(p.x,p.height+(e.free?.93:1.05),p.z);
 positionMeter(hud,e.team,p,head,p.window,p.window.optimal+e.error);
 meter.classList.add(e.perfect?"perfect":"miss");
 (hud.released??={})[e.team]={until:m.elapsed+.37};
}

function tape(m,t){
 const c=m.cfg.clubs[t];
 return `<div class="tape-club" style="${colorVars(c)}">${crest(c)}
   <span><small>${c.id}　/　${(m.cfg.homeSide||0)===t?"主":"客"}</small>${c.name}</span>
   <b>${m.score[t]}</b></div>`;
}
function comparison(m){
 const stats=[m.summary(0),m.summary(1)];
 const line=(name,show,get=show)=>{
   const [a,b]=stats.map(get),sum=a+b;
   const width=sum?[100*a/sum,100*b/sum]:[0,0];
   return `<div class="duel">
    <strong>${show(stats[0])}</strong>
    <i style="--amount:${width[0]}%;${colorVars(m.cfg.clubs[0])}"></i>
    <span>${name}</span>
    <i style="--amount:${width[1]}%;${colorVars(m.cfg.clubs[1])}"></i>
    <strong>${show(stats[1])}</strong></div>`;
 };
 return `<div class="tape">${tape(m,0)}${tape(m,1)}</div>
  <div class="match-numbers">
   ${line("命中率",s=>percent(s.fgm,s.fga),s=>s.fgm/(s.fga||1))}
   ${line("三分球",s=>s.tpm+"/"+s.tpa,s=>s.tpm)}
   ${line("篮板",s=>s.reb)}${line("助攻",s=>s.ast)}${line("抢断",s=>s.stl)}${line("盖帽",s=>s.blk)}
  </div>`;
}
function trainingSummary(a,plot){
 const m=a.match,s=m.summary(0);
 return `<div class="training-read">
    <div><h3>${m.cfg.challenge?"三分挑战":"自由训练"}</h3>
      <strong>${m.cfg.challenge?m.score[0]+" / 30":percent(s.fgm,s.fga)}</strong>
      <span>${m.cfg.challenge?"当前得分":"投篮命中率"}</span>
      <strong>${s.fgm} / ${s.fga}</strong><span>命中 / 出手</span>
    </div>
    ${plot(m,0)}
 </div>`;
}
export function breakMenu(a,plot){
 const m=a.match,practice=m.cfg.practice,pad=a.input.padActive;
 const title=m.cfg.career?"生涯暂停":practice?"训练暂停":"比赛暂停",length=m.timed?clock(m.time):practice?"":("抢 "+m.cfg.to+" 分");
 const action=(id,glyph,label,attr)=>click(id,icon(glyph,19)+label,"pause-item",attr);
 return `<section class="modal-box timeout" aria-label="${title}">
   <header><div><span>COURTLINE <em>27</em>　 /　 PAUSED</span><h2>${title}</h2></div>
    <div class="timeout-clock"><b>${m.label}</b>${length}</div></header>
   <div class="timeout-content">
    <nav class="timeout-menu">
     ${go("resume",practice?"继续训练":"继续比赛")}
     ${!practice&&!m.cfg.career&&m.cfg.players!==2?action("direct","court",m.cfg.broadcast==="watch"?"观赛设置 · 接管":"场边指挥　 F"):""}
     ${m.rotations?action("rotation","swap","暂停换人"+(pad?"　RB":"　T")):""}
     ${action("stats","stats",practice?"训练数据":"比赛数据")}
     ${action("replay","replay","全场回放",a.frames.length<4?"disabled":"")}
     ${action("film-save","film","保存本场录像　 F2",a.tape?.length<4?"disabled":"")}
     ${a.highlights?.list.length?action("result:runs","play","精彩回放 · "+a.highlights.list.length):""}
     ${action("settings","settings","游戏设置")}
     ${action("help","pad","操作指南")}
     ${action("leave","exit",a.gmGame?"放弃比赛并返回王朝":practice?"结束训练":"退出本场")}
    </nav>
    <div class="timeout-data">
      ${practice?trainingSummary(a,plot):comparison(m)}
      ${choice("比赛镜头","camera-mode",a.cfg.camera,cameras,"instant-camera")}
    </div>
   </div>
   <div class="timeout-hints">${pad?padHint("A","确认")+padHint("B","返回")+padHint("X","数据")+padHint("Y","设置"):hint("↑ ↓","选择")+hint("Enter","确认")+hint("Esc","继续")}</div>
 </section>`;
}
