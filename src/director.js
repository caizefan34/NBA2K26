import {chalk,displayRoutes,benchLines} from "./guide.js";
import {chosenDefense,familyName} from "./bench-book.js";
import {attacks,coverages,tempo,attackName,guardName,instruct,focusPlayer} from "./strategy.js";
import {gameTime} from "./timeboard.js";
import {go,choice,ico,click,icon,hint,esc} from "./kit.js";
import {arenaStyle} from "./records.js";
import {crest} from "./crest.js";
import {snap} from "./replay.js";

const rates=[.5,1,2,4,8];
const description={
 flow:"根据防守与比分，在挡拆、空切和外线机会之间选择。",
 arc:"侧翼兜出到弧顶，弱侧拉到底角，优先寻找接球三分。",
 pick:"内线上提掩护，持球人绕过掩护，寻找空切顺下的队友。",
 rim:"让内线在低位要球。外侧球员拉开，为背身接球和攻筐留出空间。",
 horns:"双肘站位，侧翼手递手接球。对手封锁外侧时改走反跑或高低位。",
 drive:"拉开两侧底角。突破吸引协防后，优先分球给空位射手。"
};
const coverageNote={switch:"利用距离和原有对位换防。",drop:"侧翼向禁区协防，放给对手更大的远投空间。",
 chase:"缩短与射手的距离，弱侧不轻易离开对位。",press:"从后场开始施压，加速跟住持球人。",trap:"最近一名队友上前夹击，留意弱侧机会。"};
const roles=[["play","亲自上场"],["coach","场边执教"],["watch","电脑对战"]];
const role=m=>m.cfg.broadcast||"play";
const offered=m=>!m.cfg.practice&&!m.cfg.career&&m.cfg.players!==2;
// Project real positions to a top-down chalkboard. Only the dots and the
// selected passing lanes are drawn here, never a stand-in animation.
function chalkboard(m,t){
 const dot=p=>{
   const x=155+p.x*10,y=92+p.z*10,c=p.team===t,highlight=p.uid===m.plans[t].focus;
   return `<g transform="translate(${x},${y})">
     ${highlight?'<circle r="11.5" fill="none" stroke="#fdc870" stroke-width="2"/>':""}
     <circle r="8.6" fill="${c?"#f4f7fa":"#58637c"}" stroke="${c?"black":"#a9b8cf"}" stroke-width=".8"/>
     <text fill="${c?"#101729":"white"}" font-size="9" font-weight="900" text-anchor="middle" y="3.1">${esc(p.number)}</text></g>`;
 };
 const floor=`<path d="M12 16H155V168H12Z M12 67H70V117H12 M12 26H41A72 72 0 0 1 41 158H12 M20 82V102"/>
   <circle cx="70" cy="92" r="18.3"/><circle cx="28" cy="92" r="2.8"/>`;
 return `<svg viewBox="0 0 310 184" class="live-board" role="img" aria-label="暂停时场上站位">
    <g stroke="#9baac8" fill="none" opacity=".67">${floor}<g transform="translate(310 0) scale(-1 1)">${floor}</g><circle cx="155" cy="92" r="18.3"/></g>
    ${chalk(m)}${m.all.map(dot).join("")}<circle cx="${155+m.ball.x*10}" cy="${92+m.ball.z*10}" r="4.4" fill="#ff642f" stroke="#1b0f07"/>
 </svg>`;
}
function panel(d){
 const a=d.app,m=a.match,c=m.cfg,t=0,p=m.plans[t],team=c.clubs[t],watch=c.broadcast==="watch",five=c.n===5;
 const guard=c.clubs[1],selected=focusPlayer(m,0);
 const command=(key,v,items,label)=>choice(label,"director-"+key,v,items,"live-choice");
 const summary=side=>{
   const b=m.summary(side),club=c.clubs[side];
   return `<div class="bench-numbers">${crest(club)}<strong>${club.id}</strong>
     <span>${b.fgm} / ${b.fga}<small>投篮</small></span><span>${b.tpm} / ${b.tpa}<small>三分</small></span>
     <span>${b.reb}<small>篮板</small></span><span>${b.tov}<small>失误</small></span></div>`;
 };
 return `<section class="modal-box live-desk" style="${arenaStyle(team)}">
    <header>${crest(team)}<div><small>COURTLINE 27　/　${watch?"BROADCAST":"GAME PLAN"}</small>
       <h2>${watch?"观赛控制台":"场边指挥"}</h2></div>
       <strong>${team.id}　${m.score.join(" – ")}　${guard.id}</strong>
       <div class="board-clock"><small>${m.label}</small>${m.timed?gameTime(m.time):"抢分赛"}</div>
       ${ico("close","cross","返回暂停菜单")}</header>
    <div class="director-content">
     <section class="live-monitor">
      ${five?`<nav class="view-lines">${[["floor","站位"],["0",team.id+" 复盘"],["1",guard.id+" 复盘"]].map(([id,name])=>click("director-lines:"+id,name,d.panel===id?"on":"")).join("")}</nav>`:""}
      ${five&&d.panel!=="floor"?benchLines(m,+d.panel):`
      <div class="monitor-cap"><b>场上站位</b><span>${c.clubs[m.poss].id}　进攻 ${m.poss?"←":"→"}</span></div>
      ${chalkboard(m,t)}
      <div class="monitor-key"><span>● ${team.id}</span><span>● ${guard.id}</span><span>● 篮球</span></div>
      ${summary(0)}${summary(1)}
      <div class="monitor-tip">${five&&m.route?.managed?familyName[m.route.kind]+"　/　"+m.route.decision:m.rotations?`轮换　${team.id} ${m.autoSub[0]?"自动":"手动"}　/　${guard.id} ${m.autoSub[1]?"自动":"手动"}`:"一对一　/　无替补"}</div>`}
      ${five?click("director-guide",`<i></i>战术路线　${displayRoutes(a)?"开":"关"}<kbd>Y</kbd>`,"route-btn "+(displayRoutes(a)?"on":"")):""}
     </section>
     <section class="live-plan">
       ${command("mode",role(m),roles.filter(([id])=>five||id!=="coach"),"控制方式")}
       ${c.broadcast?`<div class="desk-lens">
         ${command("speed",d.rate,rates.map(x=>[x,x+"×"]),"播放速度")}
         ${command("lens",+d.auto,[[1,"自动"],[0,"手动"]],"转播镜头")}</div>`:""}
       ${watch?`<div class="watch-readout">
         ${[0,1].map(i=>`<section>${crest(c.clubs[i])}<div><small>CPU　/　${i===(c.homeSide||0)?"主场":"客场"}</small><b>${c.clubs[i].name}</b>
         <span>${attackName(m.plans[i].offense)}　·　${guardName(chosenDefense(m,i))}</span></div></section>`).join("")}
       </div><div class="live-notes">${a.gmGame?"本场比赛结束后将计入王朝赛程。":"观赛不计入个人快速比赛战绩。"} 可在上方切换控制方式，沿用本场比分与阵容。</div>`:
        c.n>1?`
        ${command("offense",p.offense,five?attacks:attacks.slice(0,5),"进攻战术　/　"+team.id)}
        ${command("defense",p.defense,coverages,"防守策略")}
        <div class="desk-lens">${command("pace",p.pace,tempo,"进攻节奏")}
          ${command("side",p.side,[[-1,"远侧"],[0,"自动"],[1,"近侧"]],"掩护方向")}</div>
        ${command("focus",selected?.uid||"",[["","均衡"],...m.teams[0].map(q=>[q.uid,`<span>${esc(q.tag)}</span><small>#${esc(q.number)} · ${q.stats.pts} 分</small>`])],"指定主攻")}
        <div class="live-notes">${description[p.offense]}${coverageNote[p.defense]}${!c.broadcast?" 手控时自主决定传球和出手。":""}</div>`:
        '<div class="live-notes">一对一比赛可随时交由电脑对战，也能切回手控继续比赛。</div>'}
     </section>
    </div>
    <footer><span>${hint("F","回到比赛")} ${m.cfg.broadcast?hint("X","切换速度"):""}</span>
      ${m.rotations?click("rotation",icon("swap",17)+" 轮换 · T","outline"):""}
      ${click("stats","本场数据","outline")}${go("resume",watch?"继续观赛":"回到比赛")}</footer>
 </section>`;
}
export class Director{
 constructor(app,m){
   this.app=app;this.panel="floor";this.rate=1;this.spectated=m.cfg.broadcast==="watch";
   this.auto=!!m.cfg.broadcast;this.clean=false;this.turn=0;this.was="live";this.lastCut=0;
 }
 toolbar(){
   const c=this.app.match.cfg;
   if(c.practice||c.career||c.players===2)return "";
   return `${c.broadcast?click("director-rate:1","1×","cast-rate",'id="cast-rate" title="Z / X 调速"'):""}
     ${click("direct",c.broadcast==="watch"?"观赛":"战术","cast-open",'title="场边指挥 F"')}
     ${c.n===5?click("director-guide",icon("route",19),"ico route-key",'id="guide-key" title="战术路线 Y" aria-label="战术路线 Y"'):""}
     ${c.broadcast?ico("director-clean","eye","清屏 H"):""}`;
 }
 hints(a){
   const c=a.match.cfg;
   if(!c.broadcast)return "";
   if(a.input.padActive)return hint("Y","指挥")+hint("← →","调速")+hint("A","暂停")+hint("B","清屏");
   return hint("F",c.broadcast==="watch"?"观赛设置":"场边指挥")+hint("Z X","调速")+(c.n===5?hint("Y","路线"):"")+hint("C","镜头")+hint("H","清屏");
 }
 show(focus){
   const a=this.app;
   if(!a.paused)a.pause();
   a.showModal("director",panel(this),focus||"resume");
 }
 switch(mode){
   const a=this.app,m=a.match;
   if(!roles.some(([v])=>v===mode)||role(m)===mode||mode==="coach"&&m.cfg.n!==5)return;
   m.cfg.broadcast=mode==="play"?"":mode;m.cfg.players=mode==="play"?1:0;
   m.autoSub=[mode!=="play",true];
   m.lastInput=[{},{}];
   if(m.route?.managed){m.route=null;m.pickPlay=null}
   if(mode==="watch"){Object.assign(m.benchBook[0],{pinned:false,defense:"switch",why:"对位换防",until:0});this.spectated=true;m.plans[0]={offense:"flow",defense:"switch",pace:"normal",focus:"",side:0};m.route=null}
   this.rate=1;this.clean=false;this.auto=mode!=="play";
   a.view.settings.camera=this.auto?"default":a.cfg.camera;a.view.first=true;this.lastCut=m.elapsed;
   if(m.owner?.team===0)m.units[0]=m.owner;
   m.cfg.players&&m.poss===1&&m.switchDefender(0,true);
   a.view.render(m,0);
 }
 handle(id,x,y){
   const a=this.app,m=a.match,c=m.cfg;
   if(m.phase==="final"||a.replay||a.busy)return;
   if(id==="director-guide"&&c.n===5&&!c.practice){
     const on=!displayRoutes(a);
     a.cfg.guides=on?"on":"off";a.saveSettings();
     a.view.chalk?.draw(m,on);a.hud.update();
     if(a.modal==="director")this.show("director-guide");
     else a.toast(on?"战术路线　/　金色持球，白色跑动，青色掩护，虚线传球":"已关闭战术路线");
     return;
   }
   if(!offered(m))return;
   if(a.modal==="director"&&id==="director-lines"&&["0","1","floor"].includes(x)){
      this.panel=x;this.show(id+":"+x);return;
   }
   if(id==="direct"){this.show();return}
   const k=id.slice("director-".length);
   if(k==="clean"&&c.broadcast){
     this.clean=!this.clean;a.hud.ui.classList.toggle("clean-broadcast",this.clean);return;
   }
   if(k==="rate"&&c.broadcast){
     this.rate=rates[(rates.indexOf(this.rate)+(Number(x)||1)+rates.length)%rates.length];
     a.toast("比赛速度　"+this.rate+"×");return;
   }
   if(k==="follow"&&c.broadcast){
     this.auto=!this.auto;a.view.first=true;a.view.settings.camera=this.auto?"default":a.cfg.camera;
     a.toast("自动转播　"+(this.auto?"开启":"关闭"));return;
   }
   if(k==="quick"&&c.broadcast==="coach"&&/^[0-9]$/.test(x)){
     const code=+x||10;
     const [v,label]=code<=5?attacks[code-1]:coverages[code-6];
     instruct(m,0,code<=5?"offense":"defense",v);a.tape.commit(m);
     a.toast((code<=5?"进攻　":"防守　")+label);return;
   }
   if(a.modal!=="director")return;
   if(k==="mode")this.switch(x);
   else if(k==="speed"&&rates.includes(+x))this.rate=+x;
   else if(k==="lens"){
     this.auto=x==="1";a.view.first=true;a.view.settings.camera=this.auto?"default":a.cfg.camera;
   }else if(!instruct(m,0,k,x||""))return;
   if(k!=="speed"&&k!=="lens"){
     a.tape.commit(m);a.frames[a.frames.length-1]=snap(m);
     a.hud.refresh();
   }
   this.show(id+":"+(x||""));
 }
 track(m){
   if(!m.cfg.broadcast)return;
   if(this.auto){
     // Only cut on a dead ball or a quarter break. A turnover in live play
     // stays in the same camera, preserving the direction of the fast break.
     if(this.was!==m.phase){
       if(m.phase==="free"||m.phase==="period"||m.phase==="live"&&m.elapsed-this.lastCut>4){
         const options=["default","close","default","floor","default","wide","default","close"];
         const shot=m.phase==="free"?"floor":m.phase==="period"?"wide":options[++this.turn%options.length];
         if(shot!==this.app.view.settings.camera){this.app.view.first=true;this.app.view.settings.camera=shot}
         this.lastCut=m.elapsed;
       }
       this.was=m.phase;
     }
   }
 }
 refresh(h){
   const a=this.app,m=a.match,c=m.cfg;
   if(!c.broadcast)return;
   const set=m.route;
   const status=c.broadcast==="watch"?"CPU  /  CPU":"执教　"+c.clubs[0].id;
   const where=m.phase==="free"?"罚球 "+m.trip.turn+" / "+m.trip.total:m.phase==="period"?"节间休息":
     m.phase==="scored"?"得分":m.phase==="dead"?"死球":
     m.ball.type==="loose"?"争抢篮板":m.ball.type==="shot"?"投篮":set?.decision||"进攻";
   const player=m.owner||m.ball.to||m.ball.from;
   const context=player?(player.tag||player.name)+"　":"";
   const location=c.clubs[m.poss].id+"　"+context+where;
   const update=(id,v)=>{const n=h.node(id);if(n&&n.textContent!==v)n.textContent=v};
   update("situation",status);update("location",location);update("cast-rate",this.rate+"×");
   h.ui.classList.toggle("clean-broadcast",this.clean);
 }
}
