import {CLUB,CLUBS} from "./clubs.js";
import {VENUES} from "./venues.js";
import {click,ico,icon,go,nav,el,pad,esc,choice,colorVars} from "./kit.js";
import {tools} from "./lobby.js";
import {crest} from "./crest.js";
import {Studio} from "./studio.js";
import {CourtView} from "./camera.js";
import {warmSurfaces} from "./surface.js";
import {prepareMarks} from "./crest.js";
import {attributes,schools,schoolsById,createPro,validPro,athlete,overall,cost,train,calendar,fixture,standing,
  settle,newSeason,averages} from "./career.js";

const roles=["PG","SG","SF","PF","C"],cn=["控球后卫","得分后卫","小前锋","大前锋","中锋"];
const pick=(id,body,cls,on)=>click(id,body,cls+(on?" on":""),`aria-pressed="${!!on}"`);
const season=p=>`第 ${p.year} 赛季`;
const steps=["主色","辅色","球衣","白色","黑色"];
const group=["右臂","左臂","无","双腕"];
const stat=(label,n)=>`<div><b>${n}</b><small>${label}</small></div>`;
const clubName=t=>t.city+t.name;
const wrap=(x,n)=>(x+n)%n;
function heading(title,extra){return `<div class="pro-label"><strong>${title}</strong><span>${extra}</span></div>`}
function skills(p,r,signed){
 return `<div class="pro-skills">${attributes.map(([key,name])=>{
   const n=r[key],price=cost(p,key);
   return `<div><label>${name}</label><i><i style="width:${n}%"></i></i><b>${n}</b>${signed?click("pro-train:"+key,n>=99?"已满":"＋1　"+price+" 点","pro-buy",
     `aria-label="训练${name}，消耗 ${price} 点" ${p.credits<price||n>=99?"disabled":""}`):""}</div>`;
 }).join("")}</div>`;
}
function playerPanel(p,r,signed){
 const t=CLUB[p.club];
 const slot=`<div class="pro-team">${signed?"":ico("pro-step:-1","left","上一支球队")}
  ${click("pro-teams",crest(t)+`<span><small>${t.market}</small><b>${clubName(t)}</b></span>`,"pro-club",signed?"disabled":"")}
  ${signed?"":ico("pro-step:1","right","下一支球队")}</div>`;
 return `<section class="pro-card pro-bio">
    ${slot}
    <div class="pro-id"><div><small>${r.shirt}　/　#${r.number}</small><h2>${r.name}</h2>
      <span>${r.pos}　${cn[p.role%5]}　${Math.round(100*r.height)} cm</span></div>
      <div class="pro-rating">${overall(r)}<small>OVR</small></div></div>
    ${signed?`<div class="pro-means">${Object.entries({pts:"场均得分",reb:"篮板",ast:"助攻",help:"掩护助攻"}).map(([k,l])=>stat(l,p.logs.length?averages(p.logs)[k]:"—")).join("")}</div>`:
    `<div class="pro-positions">${choice("阵容","pro-unit",+(p.role>=5),[[0,"一组"],[1,"二组"]])}
      ${choice("位置","pro-role",p.role%5,roles.map((s,i)=>[i,s]))}</div>`}
    <div>${heading(signed?"专项训练":"能力值",signed?p.credits+" 训练点":"BUILD")}
      ${skills(p,r,signed)}</div>
    <div class="pro-gear">${click("pro-gear:band","发带 <strong>"+(r.band?"开":"关")+"</strong>")}
      ${click("pro-gear:sleeve","护具 <strong>"+group[r.sleeve]+"</strong>")}
      ${click("pro-gear:shoe","鞋色 <strong>"+steps[r.shoe]+"</strong>")}</div>
  </section>`;
}
function contractPanel(p){
 return `<section class="pro-card pro-build">
    <div>${heading("比赛风格","PLAY STYLE")}<div class="pro-archetypes">${schools.map((s,i)=>
      pick("pro-school:"+s.id,`<i>${pad(i+1)}</i><span><b>${s.name}</b><small>${s.line}</small></span>${icon(s.id===p.school?"check":"right",18)}`,"pro-style",p.school===s.id)
    ).join("")}</div></div>
    <div class="pro-config">${choice("常规赛","pro-games",p.games,[[8,"8 场"],[16,"16 场"],[82,"82 场"]])}
      ${choice("每节","pro-period",p.period,[[60,"1 分"],[120,"2 分"],[300,"5 分"],[720,"12 分"]])}</div>
    <p>单人锁定 · 五对五<br>选定的球员将先发登场。常规赛胜率达到 50% 即可进入三局两胜的决赛。</p>
    ${go("pro-sign","签约并生成赛程")}
  </section>`;
}
function matchup(p){
 const d=fixture(p),s=standing(p),last=p.logs.at(-1),t=CLUB[p.club];
 const stage=d?.final?"决赛　第 "+(s.finals+s.defeats+1)+" 场":"常规赛　"+(d?.index??p.games)+" / "+p.games;
 const q=d&&CLUB[d.opponent],loc=d&&VENUES[d.home?t.id:q.id];
 const lastGame=last?`<div class="pro-last">
   ${heading("上场表现",`${last.win?"胜":"负"} · ${CLUB[last.opponent].name}　${last.score.join(" – ")}`)}
   <div class="pro-means">${stat("评级",last.level)+stat("得分",last.stats.pts)+stat("篮板",last.stats.reb)+stat("助攻",last.stats.ast)+stat("训练点","+"+last.credits)}</div></div>`:
   `<p>无球时按 J 要球，K 空切。按住 L 上前掩护，松开后顺下。防守时按住 J 协防。</p>`;
 return `<section class="pro-card pro-game">
   <div>${heading(season(p),s.wins+" 胜　"+s.losses+" 负")}
     <div class="pro-tracker"><b style="width:${100*s.wins/p.games}%"></b><i style="width:${100*s.losses/p.games}%"></i></div></div>
   ${d?`<div class="pro-fixture">
     <small>${stage}　·　${d.home?"主场":"客场"}　·　${p.period/60} 分钟 / 节</small>
     <div>${crest(q)}<span>${d.home?"VS":"AT"}<b>${clubName(q)}</b></span></div>
     <small>${esc(loc.name)}</small>
   </div>
   <div class="pro-goal"><span>${d.final?"系列赛 "+s.finals+" – "+s.defeats:s.need?"再胜 "+s.need+" 场进决赛":"已锁定决赛席位"}</span>
    <strong>本场目标　${d.goal.name} ≥ ${d.goal.target}</strong><small>完赛、达标、赢球、S 级各得 1 训练点</small></div>`:
     `<div class="pro-season-end"><small>SEASON ${pad(p.year)}</small><h2>${s.title?"夺得冠军":s.qualified?"决赛惜败":"赛季结束"}</h2>
     <p>${s.qualified?"决赛　"+s.finals+" – "+s.defeats:"本赛季未进入决赛"}<br>新赛季保留能力、装备和剩余训练点。</p></div>`}
   ${lastGame}
   <div class="pro-send">${click("pro-log","赛程与数据","pro-action")}${go(d?"pro-tip":"pro-next",d?"进入比赛":"开启新赛季")}</div>
  </section>`;
}
function saves(h){
 return `<div class="pro-saves" aria-label="本地存档">${h.slots.map((v,i)=>{
    const info=v?CLUB[v.club].id+"　"+athlete(v).name:h.broken[i]?"无法读取":"空存档";
    return pick("pro-slot:"+i,`<b>${pad(i+1)}</b> ${esc(info)}`,"pro-slot",h.slot===i);
 }).join("")}</div>`;
}
export function careerPage(a){
 const h=a.pro,p=h.active,r=athlete(p),t=CLUB[p.club],signed=!!h.data;
 return `<div class="page pro-page" style="${colorVars(t)}">
   ${nav("球员生涯",signed?"PRO RUN　 /　 "+schoolsById[p.school].name:"PRO RUN　 /　 签约",tools(a))}
   <div class="pro-floor">
     ${playerPanel(p,r,signed)}
     <div class="pro-stage">
       <div id="pro-avatar" aria-label="原创球员，拖动旋转，滚轮缩放">
         <div class="pro-watermark">${r.number}</div><div id="pro-loading">正在准备 3D 展示…</div></div>
       <div class="pro-lens">${ico("pro-turn:-1","left","向左转")}${click("pro-view","全身 / 特写")}${ico("pro-turn:1","right","向右转")}</div>
     </div>
     ${signed?matchup(p):contractPanel(p)}
   </div>
   <footer class="pro-foot">${saves(h)}
     <small>${h.dirty[h.slot]?"本次进度暂存内存，请另存":h.broken[h.slot]?"原存档异常，已保留":signed?"本地自动保存　·　原创球员":"签约后自动保存　·　原创球员"}</small>
     ${signed||h.previous?click(h.previous?"pro-cancel":"pro-new",h.previous?"取消重建":"重新签约","pro-action"):""}
     ${signed&&h.dirty[h.slot]?click("pro-salvage","另存进度","pro-action"):""}
   </footer>
 </div>`;
}

function clubSelect(p){
 return `<div class="modal-box broad pro-select"><header><h2>选择球队</h2>${ico("close","cross","关闭")}</header>
 <div>${CLUBS.map(t=>pick("pro-team:"+t.id,crest(t)+`<span><b>${t.name}</b><small>${t.city} · ${t.id}</small></span>`,
  "pro-team-option",p.club===t.id)).join("")}</div></div>`;
}
function logbook(p){
 const count=p.logs.length,record=standing(p);
 const dates=calendar(p).slice(0,record.done?count:undefined);
 const nr=athlete(p);
 const schedule=dates.map((d,i)=>{
   const t=CLUB[d.opponent],q=p.logs[i],s=q?.stats;
   const fixture=d.final?"决 "+(i-p.games+1):pad(i+1);
   const numbers=s?[s.pts,s.reb,s.ast,s.stl,s.blk,s.tov,s.help,s.fgm+"/"+s.fga,s.tpm+"/"+s.tpa,
     q.plus>0?"+"+q.plus:q.plus,q.level,"+"+q.credits]:[];
   return `<tr class="${i===count?"here":""}"><td>${fixture}</td><td>${d.home?"主":"客"}</td><td>${t.name}</td>
     <td>${q?`<em class="${q.win?"won":""}">${q.win?"胜":"负"}</em>　${q.score.join(" – ")}`:i===count?"下一场":"—"}</td>
     ${numbers.length?numbers.map(n=>" <td>"+n+"</td>").join(""):'<td colspan="12"></td>'}</tr>`;
 }).join("");
 const years=p.seasons.slice().reverse().map(q=>`<div>${season(q)}　${q.wins} 胜 ${q.losses} 负　${q.title?"冠军":q.qualified?"亚军":"常规赛"}　·　场均 ${q.averages.pts} 分　${q.averages.reb} 篮板　${q.averages.ast} 助攻</div>`).join("");
 return `<div class="modal-box broad pro-log"><header><div><small>${nr.shirt}　/　${p.club}</small><h2>赛程与数据　${season(p)}</h2></div>${ico("close","cross","关闭")}</header>
 <div class="pro-book" tabindex="0"><table><thead><tr>${["场次","主客","对手","结果","得分","篮板","助攻","抢断","盖帽","失误","掩护助攻","投篮","三分","正负","评级","训练点"].map(k=>`<th>${k}</th>`).join("")}</tr></thead>
 <tbody>${schedule}</tbody></table></div>${years?`<div class="pro-years">${years}</div>`:""}
 <p>常规赛胜率达到 50% 晋级决赛。开启新赛季后，历史赛季保留战绩与场均数据。</p></div>`;
}
const key=i=>"cl27-career-"+i;
function readSlot(i){try{return localStorage.getItem(key(i))}catch{return undefined}}
function decode(raw){
 try{const p=JSON.parse(raw);if(validPro(p))return p}catch{}
 return null;
}
export class CareerHub{
 constructor(a,read,write){
   this.a=a;this.write=write;
   const index=read("career-slot",0);this.slot=[0,1,2].includes(index)?index:0;
   this.slots=[];this.broken=[];this.raw=[];this.dirty=[];this.token=0;
   this.draft=createPro();this.previous=null;
 }
 get data(){return this.slots[this.slot]}
 get active(){return this.data||this.draft}
 refreshSlots(){
   for(let i=0;i<3;i++){
     if(this.dirty[i])continue;
     const raw=this.raw[i]=readSlot(i);
     this.slots[i]=decode(raw);this.broken[i]=raw!=null&&!this.slots[i];
   }
 }
 open(){
   const a=this.a;
   a.clearPlay();a.desk=null;a.sel=4;a.gmGame=null;this.refreshSlots();
   this.draft=createPro();this.previous=null;this.result=null;
   a.showPage("career");
 }
 save(){
   const i=this.slot,raw=readSlot(i);
   if(raw!==this.raw[i]||raw===undefined||!this.write("career-"+i,this.data)){
     this.dirty[i]=true;
     this.a.toast(raw!==undefined&&raw!==this.raw[i]?"另一窗口更新了本存档，请将本局进度另存。":"存储不可用，本局进度暂存内存。");
     return false;
   }
   this.raw[i]=JSON.stringify(this.data);this.broken[i]=this.dirty[i]=false;
   this.write("career-slot",i);
   return true;
 }
 finish(m){
   this.result=settle(this.data,m);
   if(this.result)this.save();
   else this.a.toast("对局已结算或与存档不匹配。");
 }
 detach(){
   const stage=el("stage");
   if(this.a.front.contains(stage))this.a.front.before(stage);
   this.token++;
 }
 async mount(force=false){
   const a=this.a,node=el("pro-avatar"),stage=el("stage");
   if(!node||a.page!=="career")return;
   const id=++this.token;node.append(stage);stage.hidden=false;
   try{
     await Promise.all([warmSurfaces(),prepareMarks(),document.fonts.ready]);
     if(id!==this.token||a.page!=="career"||a.match)return;
     a.view??=new CourtView(el("court"));
     const p=this.active,config={club:CLUB[p.club],role:p.role,kit:p.kit,turn:-.32,zoom:0};
     const stamp=JSON.stringify([p.club,p.role,p.kit]);
     if(!a.studio){a.studioTime=0;a.studio=new Studio(a.view,config)}
     else if(force||stamp!==this.stamp)a.studio.refresh(config);
     else a.view.resize();
     this.stamp=stamp;el("pro-loading").hidden=true;a.studio.draw(a.studioTime);
   }catch(e){
     if(id!==this.token)return;
     console.error(e);stage.hidden=true;
     el("pro-loading").textContent="请开启 WebGL 2 查看球员";
   }
 }
 shortcut(id,sign){
    if(id==="extra")return this.act(this.data?"pro-log":"pro-view");
    if(id==="start")return this.act(!this.data?"pro-sign":fixture(this.data)?"pro-tip":"pro-next");
    if(id==="lt"||id==="rt")return this.act("pro-turn",sign);
    if(id==="lb"||id==="rb")return this.act(this.data?"pro-slot":"pro-step",this.data?wrap(this.slot+sign,3):sign);
 }
 act(id,x){
   const a=this.a;
   if(id==="career")return this.open();
   if(a.page!=="career"||a.busy)return;
   const i=this.slot,p=this.active,t=CLUB[p.club];
   const repaint=()=>{a.hideModal();a.redraw(true)};
   if(id==="pro-turn"||id==="pro-view"){
     const s=a.studio;if(!s)return;
     if(id==="pro-turn")s.turn+=+x*.56;
     else s.zoom=s.zoom>.2?0:.586;
     return;
   }
   if(id==="pro-slot"&&[0,1,2].includes(+x)){
     if(+x===i)return;
     if(this.previous)this.slots[i]=this.previous;
     this.previous=null;this.slot=+x;this.write("career-slot",this.slot);this.refreshSlots();this.draft=createPro();return repaint();
   }
   if(id==="pro-gear"&&["shoe","band","sleeve"].includes(x)){
     const s=athlete(p);p.kit[x]=x==="band"?!s.band:wrap(s[x]+1,x==="shoe"?5:4);
     if(this.data)this.save();
     return repaint();
   }
   if(this.data){
     switch(id){
       case "pro-train":if(!train(p,x))return;this.save();a.audio.emit("open");break;
       case "pro-log":
         a.showModal(id,logbook(p),"close");
         a.overlay.querySelector(".here")?.scrollIntoView({block:"center"});return;
       case "pro-next":if(!newSeason(p))return;this.save();break;
       case "pro-tip":if(fixture(p))return a.load3D("career");return;
       case "pro-new":if(this.dirty[i])return a.toast("请先将进度另存。");
         this.previous=this.data;this.slots[i]=null;this.draft=createPro({club:t.id});break;
       case "pro-salvage":{
         this.refreshSlots();
         const free=this.raw.findIndex((raw,j)=>j!==i&&!this.dirty[j]&&raw===null);
         if(free<0)return a.toast("没有空存档，进度仍暂存在内存。");
         this.slot=free;this.slots[free]=p;
         if(!this.save()){this.slot=i;this.dirty[free]=false;this.slots[free]=null;return}
         this.dirty[i]=false;this.refreshSlots();a.toast("已另存至 "+pad(free+1));break;
       }
       default:return;
     }
   }else switch(id){
     case "pro-step":p.club=CLUBS[wrap(t.index+Number(x),CLUBS.length)].id;break;
     case "pro-teams":return a.showModal(id,clubSelect(p),"pro-team:"+t.id);
     case "pro-team":if(!Object.hasOwn(CLUB,x))return;p.club=x;break;
     case "pro-unit":p.role=p.role%5+5*Number(x);break;
     case "pro-role":p.role=(p.role>=5?5:0)+Number(x);break;
     case "pro-games":p.games=+x;break;
     case "pro-period":p.period=+x;break;
     case "pro-school":if(!Object.hasOwn(schoolsById,x))return;p.school=x;break;
     case "pro-cancel":if(!this.previous)return;this.slots[i]=this.previous;this.previous=null;break;
     case "pro-sign":
       if(this.broken[i])return a.toast("当前存档无法读取，已保护原数据。请选择其他位置。");
       if(this.previous)return a.showModal("pro-confirm",`<div class="modal-box prompt"><h2>覆盖存档 ${pad(i+1)}？</h2>
         <p>此操作会清除${CLUB[this.previous.club].name}队${athlete(this.previous).name}的生涯记录和能力成长。</p>
         ${go("close","保留原存档")}${click("pro-replace","确认覆盖并签约","pro-delete")}</div>`,"close");
       return this.commit();
     case "pro-replace":if(a.modal==="pro-confirm")return this.commit();return;
     default:return;
   }
   repaint();
 }
 commit(){
   if(!validPro(this.draft))return;
   this.draft.seed=Date.now();this.slots[this.slot]=this.draft;this.previous=null;
   this.save();this.a.hideModal();this.a.redraw();this.a.audio.emit("open");
 }
}