import {CLUBS,CLUB,clamp} from "./clubs.js";
import {click,ico,icon,nav,key,hint,logo,go,bar,esc,pad,choice,colorVars,money,platform} from "./kit.js";
import {aliases,label,starters,clubStrength,rosterDate,profileName,pool,directory,photo,gallery,positionNames} from "./league.js";

const homeModes=[
  ["quick","快速比赛","PLAY NOW","挑选主客队与首发，单人或同屏对战。"],
  ["gm","王朝经理","DYNASTY","掌控阵容、交易与薪资，冲击总冠军。"],
  ["rosters","球员档案","ROSTERS","查询 30 队名单和本季球员数据。"],
  ["practice","训练馆","PRACTICE","参加三分挑战，练习投篮和突破，或查看 3D 造型。"],
];
export const modes=homeModes.map(m=>m[0]);
export const modeText=i=>homeModes[i]?.[3]||"";
function tools(a){
  return ico("sound",a.cfg.volume>0?"audio":"muted",a.cfg.volume>0?"静音":"打开声音")+
    ico("help","pad","操作指南")+ico("settings","settings","设置")+ico("full","full","全屏 · F11")+(platform?ico("quit","exit","退出游戏"):"");
}

export function home(a){
  const p=gallery[a.spot],t=CLUB[p.teamId];
  return `<div class="home page" style="${colorVars(t)}">
    <div class="poster" aria-label="${esc(p.name)} 静态球员资料照">
      <div class="wash"></div><div class="spin-lines"></div>
      <div class="cover-number">${p.jersey}</div>
      <div class="halftone"></div><div class="poster-bands"></div>
      <div class="cover-ball"><i></i><i></i><i></i></div>
      ${photo(p,a.cfg.photos,true)}
      <div class="ink-shade"></div><div class="poster-grain"></div>
    </div>
    <header class="top"><div class="lockup">${logo}<span class="brand-cn">巅峰球场</span></div>
      <div class="tools">${tools(a)}</div></header>
    <div class="home-content">
      <div class="kicker"><i></i>2026 — 27　 /　赛季主场</div>
      <div class="hero-title"><b>COURTLINE</b><em>27</em></div>
      <nav class="modes" aria-label="游戏模式">${homeModes.map(([id,txt,eng],i)=>click(id,
        `<span class="sequence">${pad(i+1)}</span><strong>${txt}</strong><small>${eng}</small>${icon("next",26)}`,
        "mode "+(i===a.sel?"active":""),`data-mode="${i}"`)).join("")}</nav>
      <p id="menu-detail">${modeText(a.sel)}</p>
    </div>
    <aside class="spotlight">
      <div class="cover-club"><span>${t.id}</span>　${t.city}${t.name}　 /　#${p.jersey}</div>
      ${click("featured",esc(p.name.toUpperCase()),"spot-name")}
      <div class="cover-sub"><span>${esc(label(p))}</span><i></i>${p.ovr} <b>OVR</b></div>
      <div class="cover-pager">${ico("prev-star","left","上一位球员")}<div><b>${pad(a.spot+1)}</b> / ${pad(gallery.length)}</div>${ico("next-star","right","下一位球员")}</div>
    </aside>
    <div class="grit"></div>
    <footer class="game-foot">
      <div>${a.input.padActive?hint("十字键","选择")+hint("A","确认"):hint("↑ ↓","选择")+hint("Enter","确认")+hint("F11","全屏")}</div>
      <div class="session">${a.record.games?`<b>${a.record.wins} 胜　${a.record.games-a.record.wins} 负</b>　/　`:""}名单 ${rosterDate}　 <i></i> 本地存档</div>
    </footer>
  </div>`;
}
function playerStrip(p,a,disabled=false){
  return `<div class="strip-player">${photo(p,a.cfg.photos)}
    <div><b>${esc(label(p))}</b><span>${esc(p.pos)} · #${esc(p.jersey||"—")}</span></div><strong>${p.ovr}</strong></div>`;
}
export function sidePanel(a,t){
  const club=CLUB[a.sides[t]], roster=a.roster(club.id), picks=a.starting(club.id), team=a.strength(club.id);
  const main=picks[0]||roster[0];
  const name=club.name;
  const side=a.gmGame?(t===(a.gmGame.userHome?0:1)?"主场":"客场"):(t===0?"主场":"客场");
  return `<section class="side side-${t}" style="${colorVars(club)}">
   <div class="side-head">
    <div>${t===0?"P1":a.setup.versus?"P2":"CPU"}　/　${side}</div>
    <div class="muted">${club.id}　·　${window.NBA_SNAPSHOT.coaches[club.id]}</div>
   </div>
   <div class="team-art">
     <div class="club-print">${club.id}</div>
     ${photo(main,a.cfg.photos,true)}
     <div class="team-name"><span>${club.city}</span><h2>${name}</h2></div>
     <div class="overall"><strong>${team.ovr}</strong><small>OVR</small></div>
   </div>
   <div class="team-toggle">
    ${a.gmGame?`<b>${profileName(club.id)}</b>`:
      ico("team-prev:"+t,"left","上一队")+click("choose:"+t,`${profileName(club.id)} ${icon("down",16)}`,"select-team")+ico("team-next:"+t,"right","下一队")}
   </div>
   <div class="side-rating">${bar("进攻",team.shoot)+bar("防守",team.def)+bar("速度",team.speed)}</div>
   <div class="first-line"><strong>出场阵容</strong>${(!a.gmGame||t===0)?click("lineup:"+t,`${icon("swap",16)} 调整阵容`,"text-btn"):""}</div>
   <div class="squad">${picks.map((p,i)=>click(`athlete:${t}:${i}`,playerStrip(p,a),"starter")).join("")}</div>
  </section>`;
}
export function matchSetup(a){
  const s=a.setup, gm=a.gmGame,coach=s.n===5&&s.coach;
  return `<div class="page setup layout">
    ${nav(gm?"王朝比赛":"快速比赛",gm?gm.game.roundLabel+"  /  G"+gm.game.gameNum:"PLAY NOW",tools(a))}
    <div class="matchups">${sidePanel(a,0)}<div class="vs-block">
      <b class="versus">VS</b>
      ${gm?`<span class="round-line">${gm.game.date}</span>`:click("random",icon("shuffle",17)+" 随机对阵","random")}
      <div class="match-options">
        ${gm?"":choice("比赛人数","size",s.n,[[5,"5V5"],[3,"3V3"],[1,"1V1"]])}
        ${choice("比赛方式","playstyle",coach?2:+s.versus,gm?[[0,"亲自上场"],[2,"战术执教"]]:
          s.n===5?[[0,"单人实战"],[1,"本地双人"],[2,"战术执教"]]:[[0,"单人实战"],[1,"本地双人"]])}
        ${coach?`<section class="coach-note"><strong>每节 12 分钟　/　共四节</strong><p>用所选首发逐回合执教。指定主攻手，调整打法，随时从替补席换人。</p></section>`:s.n===5?choice("每节时长 · 共四节","period",s.period,[[60,"1 分"],[120,"2 分"],[300,"5 分"]]):
          choice("率先得分","to",s.to,[[7,"7 分"],[11,"11 分"],[21,"21 分"]])}
        ${choice("电脑难度","level",a.cfg.level,[[0,"新秀"],[1,"职业"],[2,"全明星"]])}
        ${coach?"":choice("球场","arena",a.cfg.arena,[["main","主场馆"],["night","夜场"]])}
      </div>
      ${go("tip",coach?"开始执教":"开始比赛","main-action")}
      <p class="fine">${coach?"以文字和技术统计呈现比赛。球员资料照为静态图片。":"首发决定全队攻防和速度。场上模型按球队与位置区分，不对应真人肖像。"}</p>
    </div>${sidePanel(a,1)}</div>
    <footer class="game-foot"><div>${hint("Esc","返回")+hint("Enter","开始比赛")}</div><div>${coach?"每回合均按球员能力、体力和战术计算":s.versus?"P1　WASD　/　P2　方向键　·　一只手柄默认控制 P2":"按住空格蓄力，在绿色区域松手投篮"}</div></footer>
  </div>`;
}

export function teamSelect(a,side){
  const list=CLUBS.filter(t=>t.id!==a.sides[1-side]);
  return `<div class="modal-box broad">
    <div class="dialog-title"><h2>选择${side?"客":"主"}队</h2>${ico("close","cross","关闭")}</div>
    <div class="club-grid">${list.map(t=>click(`team:${side}:${t.id}`,`<b>${t.id}</b><span>${t.city}${t.name}</span>`,
    "team-cell "+(t.id===a.sides[side]?"current":""),`style="${colorVars(t)}"`)).join("")}</div>
  </div>`;
}

export function lineupView(a){
  const ctx=a.editing;
  const {team,roster,selected,n}=ctx;
  const seats=selected.map(id=>roster.find(p=>p.id===id)).filter(Boolean);
  const power=clubStrength(team,seats);
  const row=p=>`<span class="onoff">${selected.includes(p.id)?icon("check",16):"+"}</span>
    ${photo(p,a.cfg.photos)}<div class="f-name"><strong>${esc(label(p))}</strong><small>${esc(p.name)}</small></div>
    <span>${esc(p.pos)}</span><span>${p.cm||"—"}</span><span>${p.snapshotStats?.[0]??"—"}</span><span>${p.off}</span><span>${p.def}</span><b>${p.ovr}</b>`;
  return `<div class="page layout lineup" style="${colorVars(team)}">
    ${nav("调整阵容",profileName(team.id),click("auto-lineup","推荐阵容","outline"))}
    <div class="lineup-grid">
      <section class="panel-dark player-pool">
        <div class="table-top"><h3>可用名单</h3><span>点击球员替换选中的出场席位</span></div>
        <div class="pool-head"><span></span><span></span><span>球员</span><span>位置</span><span>身高</span><span>场均分</span><span>进攻</span><span>防守</span><span>综合</span></div>
        <div class="pool-scroll" id="pool-scroll">${roster.slice().sort((x,y)=>y.ovr-x.ovr).map((p,i)=>click("pick-player:"+roster.indexOf(p),row(p),"pool-row "+(selected.includes(p.id)?"picked":""),p.injury?"disabled title='伤病中'":"")).join("")}</div>
      </section>
      <section class="lineup-focus panel-dark">
        <div class="section-tag">STARTING　/　${n} 人</div>
        <h2>${team.city}${team.name}</h2>
        <div class="side-rating">${bar("进攻",power.shoot)+bar("防守",power.def)+bar("速度",power.speed)}</div>
        <div class="chosen-lineup">${seats.map((p,i)=>click("choose-slot:"+i,playerStrip(p,a),"starter "+(ctx.slot===i?"choose-slot":""))).join("")}</div>
        <p class="fine">先点一个出场席位，再从名单选择替补。绿色勾号表示已在阵中。</p>
        ${go("apply-lineup","确定阵容")}
      </section>
    </div>
  </div>`;
}

export function playerView(a,p){
  const team=CLUB[p.teamId]||CLUB.GSW;
  const [pts,reb,ast,gp]=p.snapshotStats||[];
  const stats=[["场均得分",pts],["篮板",reb],["助攻",ast],["出场",gp]];
  return `<div class="modal-box dossier" style="${colorVars(team)}">
    <div class="profile-cover">
      <div class="club-print">${team.id}</div>${photo(p,a.cfg.photos,true)}
      <div class="profile-no">#${esc(p.jersey||"—")}</div>
    </div>
    <div class="profile-copy">
      <div class="dialog-title"><div class="section-tag">${team.city}${team.name} / ${esc(positionNames[p.pos]||p.pos)}</div>${ico("close","cross","关闭")}</div>
      <h2>${esc(label(p))}</h2>
      <span class="subline">${esc(p.name)}　 /　${p.age} 岁　 /　${p.cm||"—"} cm</span>
      <div class="rating-rows">${bar("综合",p.ovr)+bar("进攻",p.off)+bar("防守",p.def)}</div>
      <p class="section-tag">2026–27　 /　 常规赛快照</p>
      <div class="numbers">${stats.map(([title,val])=>`<div><b>${val??"—"}</b><span>${title}</span></div>`).join("")}</div>
      <div class="profile-note">年薪 ${money(p.salary)}${p.salary&&!p.realSalary?"（估算）":""}</div>
      <p class="fine">数据源 ESPN　·　${rosterDate} 。能力值按比赛数据折算，缺失统计以横线表示。${a.cfg.photos?"照片需联网加载。":""}</p>
    </div>
  </div>`;
}


export function database(a){
  const clubs=CLUBS.map(t=>`<option value="${t.id}" ${t.id===a.dbClub?"selected":""}>${t.id}　${t.city}${t.name}</option>`).join("");
  return `<div class="page layout database">
    ${nav("球员档案","ROSTERS",tools(a))}
    <div class="db-filter">
      <select id="db-club" aria-label="选择球队"><option value="all" ${a.dbClub==="all"?"selected":""}>全联盟 · 30 队</option>${clubs}</select>
      <div class="search-wrap">${icon("search",19)}<input id="db-q" type="search" placeholder="全联盟搜索　姓名 / 球队 / 号码" aria-label="搜索球员" value="${esc(a.query)}" autocomplete="off" spellcheck="false"></div>
      <select id="db-sort" aria-label="排序">${[["ovr","综合能力"],["pts","场均得分"],["reb","场均篮板"],["ast","场均助攻"],["cm","身高"],["salary","年薪"]].map(([id,name])=>`<option value="${id}" ${a.sort===id?"selected":""}>按${name}</option>`).join("")}</select>
      <span id="db-total"></span>
    </div>
    <div class="db-scroll" id="db-scroll"><div id="db-list" class="db-list"></div></div>
    <footer class="game-foot"><div>${hint("Esc","返回")} 选择球员查看详情</div><div>ESPN　/　${rosterDate}　·　能力值由游戏估算</div></footer>
  </div>`;
}
export function filtered(a){
  const fold=v=>String(v).toLowerCase().normalize("NFD").replace(/[\s.'’·\-\u0300-\u036f]/g,"");
  const q=fold(a.query);
  const sorted=directory.filter(p=>{
    if(!q)return a.dbClub==="all"||p.teamId===a.dbClub;
    if(/^#?\d+$/.test(q))return q.replace("#","")===String(p.jersey);
    return [label(p),p.name,aliases(p),profileName(p.teamId),p.teamId].some(s=>fold(s).includes(q));
  });
  const idx=["pts","reb","ast"].indexOf(a.sort);
  const read=p=>(idx>-1?p.snapshotStats?.[idx]:p[a.sort])??-1;
  sorted.sort((x,y)=>read(y)-read(x)||y.ovr-x.ovr||x.name.localeCompare(y.name));
  const title={pts:"场均分",reb:"篮板",ast:"助攻",cm:"身高",salary:"年薪",ovr:"综合"}[a.sort];
  return {total:sorted.length,html:sorted.length?sorted.map(p=>{
    const t=CLUB[p.teamId],val=read(p);
    return click("card:"+p.espn,`<div class="db-face">${photo(p,a.cfg.photos)}<i>${t.id}</i></div>
      <div class="db-copy"><small>${t.name}　/　${esc(p.pos)}　#${esc(p.jersey||"—")}</small>
      <strong>${esc(label(p))}</strong><span>${esc(p.name)}</span></div>
      <div class="db-score"><b>${val<0?"—":a.sort==="salary"?money(val):val}</b><small>${title}</small></div>`,
      "db-card",`style="${colorVars(t)}"`);
  }).join(""):`<div class="empty-list">没有找到球员。试试英文姓氏或球队简称。</div>`};
}
export const cameras=[["default","转播"],["wide","全场"],["close","跟随"]];
export function settings(a){
  const v=a.cfg;
  return `<div class="modal-box preferences">
    <div class="dialog-title"><h2>游戏设置</h2>${ico("close","cross","关闭")}</div>
    <div class="settings-scroll">
      <div class="volume-line"><span>现场音量</span><input type="range" id="volume" aria-label="音量" min="0" max="100" step="1" value="${Math.round(v.volume*100)}"><b id="vol-level">${Math.round(v.volume*100)}</b></div>
      ${choice("镜头","camera-mode",v.camera,cameras)}
      ${choice("画质","quality",v.quality,[[0,"流畅"],[1,"均衡"],[2,"精细"]])}
      ${choice("电脑难度","level",v.level,[[0,"新秀"],[1,"职业"],[2,"全明星"]])}
      ${choice("自动跟防","assist",+v.assist,[[1,"开启"],[0,"关闭"]])}
      ${choice("操作提示","hints",+v.hints,[[1,"开启"],[0,"隐藏"]])}
      ${choice("触屏按键","touch",v.touch,[["auto","自动"],["on","开启"],["off","隐藏"]])}
      ${choice("联网球员照","photos",+v.photos,[[1,"开启"],[0,"关闭"]])}
      <p class="fine">精细画质启用球场倒影。操作不流畅时可选流畅画质。联网球员照通过 ESPN 加载，关闭后使用姓名首字母。进度保存在本机，可在王朝经理中导出存档。</p>
    </div>
    ${go("close","完成")}
  </div>`;
}
export function guide(a){
  const lines=[
    ["移动","W A S D","方向键","左摇杆"],["加速","左 Shift","右 Shift","RT"],
    ["投篮 / 盖帽","空格","Enter","X"],["传球 / 切人","J","/","A"],
    ["变向 / 抢断","K",".","B"],["挡拆 / 跟防","L",",","LB 或 LT"],
    ["指定传球 / 切人","数字 1 – 5","—","—"],["暂停","Esc / P","Esc / P","菜单键"],
    ["镜头 / 回放","C / R","C / R","视图键 / RB"]];
  return `<div class="modal-box guide">
    <div class="dialog-title"><h2>操作指南</h2>${ico("close","cross","关闭")}</div>
    <div class="help-grid">
      <table><thead><tr><th>动作</th><th>P1</th><th>P2</th><th>手柄</th></tr></thead>
        <tbody>${lines.map(row=>`<tr>${row.map(v=>`<td>${v}</td>`).join("")}</tr>`).join("")}</tbody></table>
      <div class="tips">
        <h4>01　投篮节奏</h4><p>按住投篮键，白色指针进入绿色区时松开。干扰和疲劳会缩小绿区。轻点投篮键做假动作。</p>
        <h4>02　进攻选择</h4><p>P1 攻右框，P2 攻左框。加速冲至篮下再按投篮键，可上篮或扣篮。传球时按方向指定队友，按挡拆键呼叫掩护。</p>
        <h4>03　防守与篮板</h4><p>按住跟防贴近持球人，预判投篮起跳封盖。球弹出后靠近落点抢板。脚下圆环显示体力。</p>
        <h4>04　本地双人</h4><p>一只手柄控制 P2，两只手柄依次控制双方。单人也可以使用方向键移动。触屏建议横屏游玩。</p>
      </div>
    </div>
    ${go("close","知道了")}
  </div>`;
}
export function training(a){
  const t=CLUBS[a.look.team];
  return `<div class="page layout training" style="${colorVars(t)}">
    ${nav("训练馆","PRACTICE",tools(a))}
    <div class="locker">
      <div class="giant">${t.id}</div>
      <div class="kit-pick panel-dark">
        <div class="section-tag">LOCKER　/　选择队服</div>
        <div class="kit-toggle">${ico("kit-prev","left","上一队")}<strong>${t.city}${t.name}</strong>${ico("kit-next","right","下一队")}</div>
        <div class="kit-colors">${CLUBS.map((x,i)=>click("kit:"+i,x.id,i===a.look.team?"active":"",`title="${profileName(x.id)}" style="${colorVars(x)}"`)).join("")}</div>
        <p class="fine">每队有五种独立的位置造型。可在展示间拖动旋转，滚轮查看造型细节。</p>
        ${click("studio",icon("rotate")+"　进入 3D 展示间","outline")}
      </div>
      <div class="training-action">
        <div class="section-tag">FREE SHOOT　/　投篮与突破</div>
        <h2>自由训练</h2>
        <p>独享球馆，不限时间。练习空位投篮、变向突破和篮下终结，暂停可查看出手分布。</p>
        <div class="drill-instructions">
          <div>${key("空格")} 绿色区松开</div>
          <div>${key("K")} 体前变向</div>
          <div>${key("Shift + 空格")} 冲篮</div>
        </div>
        ${go("drill","开始训练","main-action")}
        ${click("challenge",`${icon("cup",26)}<span><b>三分挑战赛</b><small>75 秒 · 五个投篮点 · 每组最后一球双倍</small></span><strong>${a.bestThree}<i> / 30</i><small>本机最佳</small></strong>${icon("right",18)}`,"contest-go")}
      </div>
    </div>
    <footer class="game-foot"><div>${hint("Esc","返回")+hint("Enter","开始训练")}</div><div>场上造型按球队和位置独立设计</div></footer>
  </div>`;
}
export function showroom(a){
  const t=CLUBS[a.look.team],p=a.studio.player;
  return `<div class="page showroom" style="${colorVars(t)}">
    ${nav("3D 展示间","LOCKER ROOM",ico("full","full","全屏"))}
    <div class="studio-copy">
      <span>COURTLINE　/　POSITION ${pad(a.look.role+1)}</span>
      <h2>${p.pos}</h2><h3>${p.name}　·　${Math.round(p.height*100)} cm</h3>
      <div class="kit-toggle">${ico("kit-prev","left","上一队")}<strong>${t.city}${t.name}</strong>${ico("kit-next","right","下一队")}</div>
    </div>
    <div class="studio-role">${["PG","SG","SF","PF","C"].map((name,i)=>click("role:"+i,name,i===a.look.role?"current":"")).join("")}</div>
    <div class="studio-tools">${ico("spin","rotate",a.studio.spin?"停止旋转":"自动旋转",a.studio.spin?"selected":"")}${click("zoom:0","全身","outline")}${click("zoom:0.53","半身","outline")}${click("zoom:1","特写","outline")}</div>
    <footer class="game-foot"><div>${hint("← →","旋转")+hint("↑ ↓","缩放")}</div><div>${hint("Esc","离开")} 独立造型　/　${pad(a.look.team*5+a.look.role+1)} · 150</div></footer>
  </div>`;
}
