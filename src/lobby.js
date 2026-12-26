import {CLUB} from "./clubs.js";
import {label,photo,rosterDate} from "./league.js";
import {click,ico,icon,logo,hint,pad,esc,colorVars,platform} from "./kit.js";
import stroke from "../assets/arena/brush.webp";

// One navigation model drives mouse, keyboard, gamepad and touch.
// Changing a selection does not reload the featured headshot.
export const brushURL=stroke;
const entries=[
 {id:"quick",title:"快速比赛",en:"PLAY NOW",art:"ball",tint:"#fa3422",cta:"选择球队",
   intro:"从单挑到全场五对五，挑战电脑或与好友同屏对决。"},
 {id:"gm",title:"王朝经理",en:"DYNASTY",art:"trophy",tint:"#eaa643",cta:"管理球队",
   intro:"组建阵容，谈判交易，带领球队走过 82 场常规赛。"},
 {id:"rosters",title:"球员档案",en:"ROSTERS",art:"jersey",tint:"#438aff",cta:"浏览球员",
   intro:"查看 30 支球队的球员名单、能力值与本赛季表现。"},
 {id:"practice",title:"训练馆",en:"TRAINING",art:"rim",tint:"#27c7c6",cta:"进入训练馆",
   intro:"练习突破和出手节奏，或挑战五点三分球纪录。"},
 {id:"career",title:"球员生涯",en:"PRO RUN",art:"pro",tint:"#b4df76",cta:"开启生涯",
   intro:"锁定一名原创球员，跑位要球、训练成长，带队冲击冠军。"}
];
export const modes=entries.map(e=>e.id);
export const padHint=(symbol,text)=>`<span class="hint-key"><kbd class="pad-key key-${symbol}">${symbol}</kbd>${text}</span>`;
export function tools(a){
 return ico("sound",a.cfg.volume>0?"audio":"muted",a.cfg.volume>0?"静音":"打开声音")+
   ico("help","pad","操作指南")+ico("settings","settings","游戏设置")+ico("full","full","全屏 · F11")+(platform?ico("quit","exit","退出游戏"):"");
}
function tile(e,i,current){
 return click(e.id,`<span class="tile-art"><i></i><img src="assets/arena/${e.art}.webp" alt="" draggable="false"></span>
    <span class="tile-index">${pad(i+1)}</span>
    <span class="tile-title"><strong>${e.title}</strong><small>${e.en}</small></span>
    <span class="tile-enter">${icon("next",18)}</span>`,"mode"+(i===current?" active":""),
    `style="--wash:${e.tint}" data-mode="${i}" aria-pressed="${i===current}" aria-label="${e.title}"`);
}
export function selectMode(root,i){
 const e=entries[i],hub=root.querySelector(".hub");
 if(!hub||!e||+hub.dataset.active===i)return;
 hub.dataset.active=i;hub.style.setProperty("--accent",e.tint);
 for(const node of root.querySelectorAll("[data-mode]")){
   const selected=+node.dataset.mode===i;
   node.classList.toggle("active",selected);node.setAttribute("aria-pressed",selected);
 }
 for(const [sel,value] of [["#mode-title",e.title],["#menu-detail",e.intro],["#mode-en",e.en],["#mode-action",e.cta],["#mode-index",pad(i+1)]])
  root.querySelector(sel).textContent=value;
 if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
  root.querySelector("#mode-title").animate([{translate:"-18px 0",opacity:.42},{translate:"0 0",opacity:1}],
    {duration:142,easing:"cubic-bezier(.12,.7,.22,1)"});
 }
}
function hero(a){
 const e=entries[a.sel];
 const active=a.savedDynasty;
 const team=active&&CLUB[active.teamId];
 const resume=team?click("continue-save",`${icon("play",17)} <span>继续王朝<small>${team.id}　${esc(active.record)}</small></span>`,"resume-save",
   `title="读取本地王朝自动存档 · ${esc(active.season)}"`):"";
 return `<div class="billboard">
    <div class="billboard-kicker"><i></i><b id="mode-en">${e.en}</b><span>/</span><span id="mode-index">${String(a.sel+1).padStart(2,"0")}</span></div>
    <h1 id="mode-title" aria-live="polite">${e.title}</h1>
    <p id="menu-detail">${e.intro}</p>
    <div class="billboard-actions">${click("launch",`<span id="mode-action">${e.cta}</span>${icon("next",24)}`,"launch")}${resume}</div>
  </div>`;
}

export function home(a){
 const gallery=a.gallery,p=gallery[a.spot],club=CLUB[p.teamId],r=a.record,gamepad=a.input.padActive;
 const names=p.name.toUpperCase().split(" ");
 const suffix=names.length>2&&/^(I{2,3}|IV|JR\.?|SR\.?)$/.test(names.at(-1))?" "+names.pop():"";
 const surname=names.pop()+suffix,first=names.join(" ");
 const nameScale=Math.min(1,9.37/surname.length);
 const firstScale=Math.min(1,17/Math.max(1,first.length));
 const toggle=(id,dir,text)=>ico(id,dir,text,"gallery-button");
 return `<div class="hub page" style="${colorVars(club)};--accent:${entries[a.sel].tint}" data-active="${a.sel}">
    <div class="hub-back" aria-hidden="true"><div class="hall"></div><div class="team-wash"></div>
      <div class="team-stripes"></div><div class="star-size">${esc(p.jersey)}</div><div class="light-bar"></div>
      <div class="portrait-stage">
        <div class="local-art"><img src="assets/arena/ball.webp" alt=""></div>
        ${photo(p,a.cfg.photos,true)}
      </div>
      <div class="ink-base"></div>
    </div>
    <header class="hub-top">
      <div class="hub-brand">${logo}<span>巅峰球场</span></div>
      <div class="hub-separator"></div>
      <div class="hub-identity">${icon(gamepad?"pad":"key",21)}<b>P1</b><i></i><span>${r.games?`${r.wins} 胜　${r.games-r.wins} 负`:"本地玩家"}</span></div>
      <div class="tools">${click("films",icon("film",20)+"<span>录像室</span>","film-link",'title="本地录像室 F2" aria-label="本地录像室"')}${tools(a)}</div>
    </header>
    <main class="hub-body">
      ${hero(a)}
      <aside class="featured" aria-label="球星档案">
        ${click("featured",`<span class="star-rating"><b>${p.ovr}</b><span>OVR</span></span>
          <span class="star-letter" style="--last:${nameScale};--first:${firstScale}"><small>${esc(first)}</small><b>${esc(surname)}</b></span>`,"star-name",`aria-label="查看${esc(label(p))}的档案"`)}
        <div class="star-info"><b>${esc(label(p))}</b><i></i><span>${club.id}　#${esc(p.jersey)}</span></div>
        <div class="browse-star">
         ${toggle("prev-star","left","上一位球星")}
         <div>${gallery.map((s,i)=>click("spot:"+i,"",a.spot===i?"on":"",`title="${esc(label(s))}" aria-label="${esc(label(s))}" aria-pressed="${a.spot===i}"`)).join("")}</div>
         ${toggle("next-star","right","下一位球星")}
        </div>
      </aside>
    </main>
    <nav class="shelf" aria-label="游戏模式">${entries.map((t,i)=>tile(t,i,a.sel)).join("")}</nav>
    <footer class="hub-bottom">
     <div>${gamepad?padHint("A","进入")+padHint("LB","上一模式")+padHint("RB","下一模式")+padHint("X","球星档案")+padHint("Y","设置"):
       hint("← →","切换模式")+hint("Enter","进入")+hint("Q / E","切换球星")+hint("F11","全屏")}</div>
     <span><b>26 — 27</b><i></i>球队名单　${rosterDate}</span>
    </footer>
  </div>`;
}
