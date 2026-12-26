import {CLUBS,CLUB,clamp} from "./clubs.js";
import {click,ico,icon,nav,key,hint,go,bar,esc,pad,choice,colorVars,money} from "./kit.js";
import {aliases,label,starters,clubStrength,rosterDate,profileName,pool,directory,photo,positionNames} from "./league.js";

import {tools,padHint} from "./lobby.js";
import {crest} from "./crest.js";
import {venueCard} from "./venue-ui.js";
import {nameModes} from "./bench-ui.js";
import {cameras} from "./views.js";
export {home,modes,selectMode,brushURL} from "./lobby.js";

function playerStrip(p,a,disabled=false){
  return `<div class="strip-player">${photo(p,a.cfg.photos)}
    <div><b>${esc(label(p))}</b><span>${esc(p.pos)} · #${esc(p.jersey||"—")}</span></div><strong>${p.ovr}</strong></div>`;
}
export function sidePanel(a,t){
  const club=CLUB[a.sides[t]], roster=a.roster(club.id), picks=a.starting(club.id), team=a.strength(club.id);
  const main=picks.slice().sort((a,b)=>b.ovr-a.ovr)[0]||roster[0];
  const name=club.name;
  const side=a.gmGame?(t===(a.gmGame.userHome?0:1)?"主场":"客场"):(t===0?"主场":"客场");
  return `<section class="side side-${t}" style="${colorVars(club)}">
   <div class="side-head">
    <div><strong>${a.setup.watch?"CPU":t===0?(a.setup.coach?"主教练":"P1"):a.setup.versus?"P2":"CPU"}</strong>　${side}</div>
    <div class="muted">${club.id}　·　${window.NBA_SNAPSHOT.coaches[club.id]}</div>
   </div>
   <div class="team-art">
     <div class="team-ink"></div>
     <div class="club-print">${club.id}</div>
     <div class="club-stamp">${crest(club)}</div>
     ${photo(main,a.cfg.photos,true)}
     <div class="team-name"><span>${club.city}</span><h2>${name}</h2></div>
     <div class="overall"><strong>${team.ovr}</strong><small>OVR</small></div>
   </div>
   <div class="team-toggle">
    ${a.gmGame?`<b>${profileName(club.id)}</b>`:
      ico("team-prev:"+t,"left",t?"上一支客队":"上一支主队")+click("choose:"+t,`${crest(club)}${profileName(club.id)} ${icon("down",16)}`,"select-team",`aria-label="选择${side}球队 · ${profileName(club.id)}"`)+ico("team-next:"+t,"right",t?"下一支客队":"下一支主队")}
   </div>
   <div class="side-rating">${bar("进攻",team.shoot)+bar("防守",team.def)+bar("速度",team.speed)}</div>
   <div class="first-line"><strong>出场阵容</strong>${(!a.gmGame||t===0)?click("lineup:"+t,`${icon("swap",16)} 调整阵容`,"text-btn"):""}</div>
   <div class="squad">${picks.map((p,i)=>click(`athlete:${t}:${i}`,playerStrip(p,a),"starter")).join("")}</div>
  </section>`;
}
export function matchSetup(a){
  const s=a.setup, gm=a.gmGame,coach=s.n===5&&s.coach,watch=s.watch;
  const primary=coach?"3D 执教":watch?"3D 观赛":"3D 实战";
  const first=a.cfg.rosterFirst;
  const real=coach?"实名执教":watch?"实名观赛":"实名对局";
  const [left,right]=a.sides.map(id=>CLUB[id]);
  const pad=a.input.padActive;
  const controls=gm?"":pad?hint("LB / RB","切换左队")+hint("LT / RT","切换右队")+padHint("X","随机对阵"):
    hint("A / D","切换主队")+hint("J / L","切换客队")+hint("X","随机对阵");
  return `<div class="page setup layout" style="--left-team:${left.color};--right-team:${right.color}">
    ${nav(gm?"王朝比赛":"快速比赛",gm?gm.game.roundLabel+"  /  G"+gm.game.gameNum:"PLAY NOW",tools(a))}
    <div class="matchups">${sidePanel(a,0)}<div class="vs-block">
      ${venueCard(a)}
      ${gm?`<span class="round-line">${gm.game.date}</span>`:`<div class="pair-control">${click("random",icon("shuffle",17)+" 随机对阵","random")}${click("swap-teams",icon("swap",16)+" 交换主客","random")}</div>`}
      <div class="match-options">
        ${gm?"":choice("比赛人数","size",s.n,[[5,"5V5"],[3,"3V3"],[1,"1V1"]])}
        ${choice("比赛方式","playstyle",watch?3:coach?2:+s.versus,
          [[0,gm?"亲自上场":"单人"],...(gm?[]:[[1,"双人"]]),...(s.n===5?[[2,"执教"]]:[]),[3,"观赛"]],"style-switch")}
        ${s.n===5?choice("每节时长 · 共四节","period",s.period,[[60,"1 分"],[120,"2 分"],[300,"5 分"],[720,"12 分"]]):
          choice("率先得分","to",s.to,[[7,"7 分"],[11,"11 分"],[21,"21 分"]])}
        ${choice("电脑难度","level",a.cfg.level,[[0,"新秀"],[1,"职业"],[2,"全明星"]])}
        ${choice("球场","arena",a.cfg.arena,[["main","主场馆"],["night","夜场"]])}
      </div>
      <div class="start-types">
        ${go(first?"tip-live":"tip",first?real:primary,"main-action")}${click(first?"tip":"tip-live",first?primary:real,"main-action sim-start",`title="${first?"原创人物 · 全身动作":"实名战术标记 · 个人能力"}"`)}
      </div>
      ${coach?`<div class="desk-fallback"><span>实名战术棋　/　3D 原创球员</span>${click("tip-desk","文字快推 ›","desk-link",'title="每节 12 分钟的文字执教"')}</div>`:
        `<p class="fine">实名用战术棋和个人能力，3D 用原创人物。${watch?"F 中途接管。":""}</p>`}
    </div>${sidePanel(a,1)}</div>
    <footer class="game-foot"><div>${(pad?padHint("B","返回"):hint("Esc","返回"))+controls+(pad?hint("菜单",first?real:primary):hint("Enter",first?real:primary))}</div><div>${watch?"CPU 对 CPU　·　F 可中途接管":coach?"场边指挥　/　CPU 执行战术":s.versus?"P1　WASD　/　P2　方向键　·　一只手柄默认控制 P2":"按住空格蓄力，在绿色区域松手投篮"}</div></footer>
  </div>`;
}

export function teamSelect(a,side){
  const other=a.sides[1-side];
  return `<div class="modal-box broad choose-club">
    <div class="dialog-title"><h2>选择${side?"客":"主"}队</h2><span>${side?"AWAY":"HOME"}　 /　30 TEAMS</span>${ico("close","cross","关闭")}</div>
    <div class="club-grid">${CLUBS.map(t=>{
      const selected=t.id===a.sides[side],locked=t.id===other;
      return click(`team:${side}:${t.id}`,`${crest(t)}<span><em>${t.city}</em><strong>${t.name}</strong></span>${selected?icon("check",16):locked?icon("lock",16):""}`,
        "team-cell "+(selected?"current":""),`style="${colorVars(t)}" aria-pressed="${selected}" title="${profileName(t.id)}${locked?' · 对手已选':''}" ${locked?"disabled":""}`);
    }).join("")}</div>
    <div class="choose-hints">${a.input.padActive?padHint("A","选择")+padHint("B","返回"):hint("↑ ↓ ← →","选择球队")+hint("Enter","确认")+hint("Esc","返回")}</div>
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

export {playerView,database,filtered,recordStage} from "./records.js";
export {cameras};
export function settings(a){
  const v=a.cfg;
  return `<div class="modal-box preferences">
    <div class="dialog-title"><h2>游戏设置</h2>${ico("close","cross","关闭")}</div>
    <div class="settings-scroll">
      <div class="volume-line"><span>现场音量</span><input type="range" id="volume" aria-label="音量" min="0" max="100" step="1" value="${Math.round(v.volume*100)}"><b id="vol-level">${Math.round(v.volume*100)}</b></div>
      ${choice("镜头","camera-mode",v.camera,cameras)}
      ${choice("画质","quality",v.quality,[[0,"流畅"],[1,"均衡"],[2,"精细"]])}
      ${a.gpuMode?choice("显卡偏好","gpu",a.gpuMode,[["fast","独显优先"],["auto","跟随系统"]]):""}
      ${a.gpuMode&&a.gpuMode!==window.courtlineGpuMode?`<p class="fine adapter-note">退出并重新启动游戏后切换显卡偏好。</p>`:""}
      ${a.view?.gpu?`<p class="fine device-value">当前 WebGL 设备　${esc(a.view.gpu)}</p>`:""}
      ${choice("帧率上限","frameCap",v.frameCap,[[60,"60 FPS"],[120,"120 FPS"]])}
      ${choice("性能显示 · F3","performance",+v.performance,[[1,"开启"],[0,"关闭"]])}
      ${choice("电脑难度","level",v.level,[[0,"新秀"],[1,"职业"],[2,"全明星"]])}
      ${choice("投篮条","meter",v.meter,[["arc","弧线"],["bar","横条"],["off","关闭"]])}
      ${choice("战术路线 · Y","guides",v.guides,[["auto","执教和实名"],["on","五对五"],["off","关闭"]])}
      ${choice("场上标识","labels",v.labels,nameModes)}
      ${choice("3D 首发资料","rosterInfo",+v.rosterInfo,[[1,"显示"],[0,"隐藏"]])}
      ${choice("默认入场","rosterFirst",+v.rosterFirst,[[1,"实名战术棋"],[0,"3D 原创球员"]])}
      ${choice("实名场上姓名","nameFormat",v.nameFormat,[["full","全名"],["short","简称"],["english","英文姓氏"]])}
      ${choice("战术板标记","shirts",+v.shirts,[[1,"背名球衣"],[0,"号码圆牌"]])}
      ${choice("开场对阵","opening",+v.opening,[[1,"开启"],[0,"关闭"]])}
      ${choice("五对五开局","jumpBall",+v.jumpBall,[[1,"中圈跳球"],[0,"直接持球"]])}
      ${choice("自动跟防","assist",+v.assist,[[1,"开启"],[0,"关闭"]])}
      ${choice("操作提示","hints",+v.hints,[[1,"开启"],[0,"隐藏"]])}
      ${choice("触屏按键","touch",v.touch,[["auto","自动"],["on","开启"],["off","隐藏"]])}
      ${choice("联网球员照","photos",+v.photos,[[1,"开启"],[0,"关闭"]])}
      <p class="fine">均衡和精细都显示实时倒影，精细会提高阴影和倒影分辨率。帧率偏低时可选流畅。联网球员照来自 NBA 和 ESPN，关闭后档案封面改用球衣。进度保存在本机，可在王朝经理中导出存档。</p>
    </div>
    ${go("close","完成")}
  </div>`;
}
export function guide(a){
  const lines=[
    ["移动","W A S D","方向键","左摇杆"],["加速","左 Shift","右 Shift","RT"],
    ["投篮 / 盖帽","空格","Enter","X"],["传球 / 切人","J","/","A"],
    ["变向 / 抢断","K",".","B"],["背后运球","Shift + K","Shift + .","RT + B"],["后撤步","向后 + K","向后 + .","后拉 + B"],["挡拆 / 跟防","L",",","LB 或 LT"],
    ["指定传球 / 切人","数字 1 – 5","—","—"],["暂停","Esc / P","Esc / P","菜单键"],
    ["镜头 / 回放","C / R","C / R","视图键 / RB"],["精彩回放","G","G","得分记录"],["性能显示","F3","F3","设置"],["首发资料 / 战术板球衣","V","V","设置"],["换人 / 场上姓名","T / N","T / N","暂停后 RB / 设置"]];
  return `<div class="modal-box guide">
    <div class="dialog-title"><h2>操作指南</h2>${ico("close","cross","关闭")}</div>
    <div class="help-grid">
      <table><thead><tr><th>动作</th><th>P1</th><th>P2</th><th>手柄</th></tr></thead>
        <tbody>${lines.map(row=>`<tr>${row.map(v=>`<td>${v}</td>`).join("")}</tr>`).join("")}</tbody></table>
      <div class="tips">
        <h4>01　投篮节奏</h4><p>五对五中圈跳球时，在指针进入绿区时按一下投篮键争球，无输入时自动起跳。平时按住投篮键，白色指针进入绿色区时松开。干扰和疲劳会缩小绿区。轻点投篮键做假动作。</p>
        <h4>02　进攻选择</h4><p>侧面镜头下 P1 攻右框，P2 攻左框。按 B 切到底线镜头，进攻方朝上，方向键和摇杆跟随画面。加速时按投篮，近筐上篮或扣篮，稍远可抛投。离篮筐约 2–3.5 m 时加速、侧推方向并按投篮，做欧洲步。传球时按方向指定队友，呼叫挡拆时横推可指定掩护侧。</p>
        <h4>03　防守与篮板</h4><p>按住跟防贴近持球人，预判投篮起跳封盖。球弹出后靠近落点，按投篮键起跳争抢。脚下圆环显示体力。五对五进球后自动发底线球，P1 可按 1–5 指定接应人。球队加罚会在比分栏提示。</p>
        <h4>04　菜单与镜头</h4><p>首页用 Q / E 切换球星，在档案中可设为封面。选队时 A / D 换主队，J / L 换客队，X 随机，V 打开球馆巡礼。3D 看馆可拖动、滚轮缩放、H 清屏。比赛中按 C 换机位，按 B 切换底线和之前的镜头。</p>
        <h4>05　全场回放</h4><p>按 R 默认回到最近 30 秒。拖动时间轴或点节次可回看本场任意时刻。Home 从头，End 跳至末尾，[ 和 ] 各跳十秒，Z / X 跳到前后进球。G 看精彩进球。空格暂停，左右逐帧，上下调速，C 切镜头，拖动环绕，滚轮缩放，H 清屏。I 设起点，O 设终点并开始循环，L 切换循环，Delete 清除标记。F2 将开场至当前比赛进度的整段录像保存到本机。回到首页按 F2 打开录像室。</p>
        <h4>06　观赛与执教</h4><p>快速比赛选择观赛或执教。F 打开指挥台，T 换人，Z / X 调速，Q 切换自动镜头，H 清屏。执教时数字键 1–5 依次为自由、挡拆、外线、低位、突破，6–0 依次为换防、收缩、贴防、紧逼、夹击。手柄 Y 指挥，十字键左右调速，A 暂停，B 清屏。</p>
        <h4>07　球员生涯</h4><p>全场锁定同一位原创球员。无球时 J 要球，K 空切，按住 L 给队友掩护，松开后顺下。防守按住 L 跟人、J 协防。手柄对应 A、B、LB。V 切换个人面板，T 可调换队友。每场结束后在生涯页用训练点提升能力。</p>
        <h4>08　本地双人</h4><p>一只手柄控制 P2，两只手柄依次控制双方。单人也可以使用方向键移动。触屏建议横屏游玩。</p>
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
      <div class="giant" aria-hidden="true">${t.id}</div>
      <div class="kit-pick panel-dark">
        <div class="section-tag">LOCKER　/　选择队服</div>
        <div class="kit-toggle">${ico("kit-prev","left","上一队")}<strong>${crest(t)} ${t.city}${t.name}</strong>${ico("kit-next","right","下一队")}</div>
        <div class="kit-colors">${CLUBS.map((x,i)=>click("kit:"+i,crest(x),i===a.look.team?"active":"",`title="${profileName(x.id)}" aria-label="${profileName(x.id)}" aria-pressed="${i===a.look.team}" style="${colorVars(x)}"`)).join("")}</div>
        <p class="fine">每队有首发和替补共十套造型。可在展示间拖动旋转，滚轮查看造型细节。</p>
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
    <footer class="game-foot"><div>${a.input.padActive?padHint("B","返回")+padHint("LB / RB","换队")+padHint("A","进入"):hint("Esc","返回")+hint("Enter","开始训练")}</div><div>场上造型按球队和位置独立设计</div></footer>
  </div>`;
}
export function showroom(a){
  const t=CLUBS[a.look.team],p=a.studio.player;
  return `<div class="page showroom" style="${colorVars(t)}">
    ${nav("3D 展示间","LOCKER ROOM",ico("full","full","全屏"))}
    <div class="studio-copy">
      <span>${a.look.role<5?"STARTERS":"BENCH"}　/　#${pad(p.number)}</span>
      <h2 class="player-surname">${esc(p.shirt)}</h2><h3>${esc(p.name)}　·　${p.pos}　/　${p.starter?"首发":"替补"}　·　${Math.round(p.height*100)} cm</h3>
      <div class="kit-toggle">${ico("kit-prev","left","上一队")}<strong>${crest(t)} ${t.city}${t.name}</strong>${ico("kit-next","right","下一队")}</div>
    </div>
    <div class="studio-role">${["PG","SG","SF","PF","C"].map((name,i)=>click("role:"+(i+(a.look.role<5?0:5)),name,i===a.look.role%5?"current":"")).join("")}${click("role:"+((a.look.role+5)%10),a.look.role<5?"替补":"首发","role-swap")}</div>
    <div class="studio-tools">${ico("spin","rotate",a.studio.spin?"停止旋转":"自动旋转",a.studio.spin?"selected":"")}${click("zoom:0","全身","outline")}${click("zoom:0.53","半身","outline")}${click("zoom:1","特写","outline")}</div>
    <footer class="game-foot"><div>${hint("← →","旋转")+hint("↑ ↓","缩放")}</div><div>${hint("Esc","离开")} 独立造型　/　${pad(a.look.team*10+a.look.role+1)} · 300</div></footer>
  </div>`;
}
