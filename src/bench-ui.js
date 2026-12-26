import {shortSkills} from "./scouting.js";
import {onBench,canChange,callTime,remaining,exchange,restSlot,bestSub} from "./rotation.js";
import {click,ico,icon,go,esc,pad,hint} from "./kit.js";
import {kitColors} from "./club-kit.js";
import {arenaStyle,collectorShirt} from "./records.js";
import {crest} from "./crest.js";
import {snap} from "./replay.js";
import {clock} from "./simulation.js";
import {rosterDate} from "./league.js";

export const nameModes=[["all","全场"],["team","本队"],["active","受控"],["off","隐藏"]];
export const minutes=s=>Math.floor((s+1e-6)/60)+":"+pad(Math.floor((s+1e-6)%60));
const pc=f=>Math.round(f*100);
const number=p=>esc(p.number);
const overview=(p,title,a,season)=>{
 if(!p)return `<div class="rot-overview"><small>本队没有可换的替补。</small></div>`;
 const host=a.match.cfg.homeSide||0,clubs=a.match.cfg.clubs;
 const style=a.view.diagram?.colors[p.team]||kitColors(clubs[p.team],p.team===host,clubs[host]);
 const [pts,reb,ast,gp]=p.snapshotStats||[];
 const stats=season?[["得分",pts],["篮板",reb],["助攻",ast],["场次",gp]]:
   p.fullName?shortSkills(p):[["投射",p.shoot],["终结",p.finish],["防守",p.def],["速度",p.speed]];
 return `<div class="rot-overview">
    <div class="rot-print">${collectorShirt(p,clubs[p.team],style)}</div>
    <small>${title}　/　${season?"常规赛场均":"游戏能力"}</small>
    <div><b>${esc(p.name)}</b><em>${esc(p.backName||p.shirt)}</em><span>#${number(p)}　${esc(p.pos)}${p.cm?"　"+p.cm+" cm":""}</span></div>
    <ul>${stats.map(([k,v])=>`<li>${k}<strong>${v??"—"}</strong></li>`).join("")}</ul>
 </div>`;
};
function listRow(p,slot,selected,queued,locked=false){
 const stats=p.stats,bench=slot<0,hot=p.energy<.4?" tired":p.energy<.7?" winded":"";
 const label=bench?"rot-in:"+encodeURIComponent(p.uid):"rot-out:"+slot;
 const mark=locked?"生涯锁定":queued?"已预约":bench?(p.played?"轮换":"替补"):"键位 "+(slot+1);
 const role=[p.pos,p.ovr?"OVR "+p.ovr:"",mark,stats.pf?stats.pf+" 犯":""].filter(Boolean).join("　");
 return click(label,`<span class="rot-no">${number(p)}</span>
    <span class="rot-label"><strong>${esc(p.name)}</strong><small>${esc(role)}</small></span>
    <span class="rot-condition${hot}"><em>${pc(p.energy)}%</em><i style="--left:${pc(p.energy)}%;--limit:${pc(remaining(p))}%"></i></span>
    <span class="rot-mins">${minutes(p.seconds)}</span>
    <span class="rot-stats">${stats.pts} / ${stats.reb} / ${stats.ast}</span>`,
    "rot-player"+(selected?" rot-chosen":"")+(queued?" booked":""),
    `${locked?"disabled":""} aria-pressed="${selected}" title="${esc(p.name)} ${esc(p.fullName)}　·　犯规 ${stats.pf}　·　抢断 ${stats.stl}　·　盖帽 ${stats.blk}"`);
}
const head=`<div class="rot-head"><span>号码</span><span>球员</span><span>体力</span><span>时间</span><span>分 / 板 / 助</span></div>`;
function drawRotation(a,focus){
 const m=a.match,ui=a.subState,t=ui.team,team=m.cfg.clubs[t],active=m.teams[t],reserves=onBench(m,t);
 const out=active[ui.slot],sub=reserves.find(p=>p.uid===ui.uid)||bestSub(m,t,ui.slot)||reserves[0];
 ui.uid=sub?.uid;
 const real=!!m.cfg.rosterSheets,season=real&&ui.season;
 const queued=m.pending[t],pending=queued.map(q=>active[q.slot].tag+" → "+reserves.find(p=>p.uid===q.uid)?.tag).join("　·　");
 const valid=canChange(m),timeout=valid&&m.phase==="live"&&m.poss===t&&m.timeouts[t]>0;
 const change=m.transactions.filter(e=>e.team===t).at(-1);
 const record=change?(change.pause?change.period+"　战术暂停":change.period+"　"+change.in+" 换下 "+change.out):"";
 const section=(title,list,bench)=>`<section class="rot-sheet">
   <div class="rot-team"><b>${title}</b><span>${list.length} 人${bench&&list.length>5?"　·　滚动查看":""}</span></div>${head}
   <div class="rot-scroll">${list.map((p,i)=>listRow(p,bench?-1:i,bench?p===sub:p===out,queued.some(q=>bench?q.uid===p.uid:q.slot===i),p.uid===m.lock?.uid)).join("")}</div>
 </section>`;
 const teams=m.cfg.clubs.slice(0,m.cfg.broadcast==="watch"?2:Math.max(1,m.cfg.players)).map((c,side)=>click("rot-team:"+side,(m.cfg.players?"P"+(side+1):m.cfg.broadcast==="coach"?"教练":"CPU")+" · "+c.id,"rot-side",`aria-pressed="${t===side}"`)).join("");
 const outs=m.squads[t].filter(p=>p.disqualified).map(p=>p.name);
 const notice=outs.length?"六犯离场　"+esc(outs.join("、")):valid?season?"NBA / ESPN　"+rosterDate+"　·　常规赛数据，本场统计见上方。":"先选场上球员，再选替补。号码跟随球员，传球键跟随席位。":"球在空中或正在罚球时可预约，在下次死球换人。";
 a.showModal("rotation",`<div class="modal-box bench-room rot-real ${real?"rot-nba":"rot-local"}" style="${arenaStyle(team)}">
    <header class="rot-title">${crest(team)}<div><small>ROTATION　/　${m.label}　${m.timed?clock(m.time):m.score.join(" – ")}</small>
     <h2>暂停换人</h2></div><div class="rot-sides">${teams}</div>${ico("close","cross","返回暂停菜单")}</header>
    <div class="rot-body">
     <div class="rot-options">
       ${click("rot-best",icon("stats",16)+"建议换人","rot-util",sub?"":"disabled")}
       ${click("rot-auto","自动轮换 · "+(m.autoSub[t]?"开":"关"),"rot-util",`aria-pressed="${m.autoSub[t]}"`)}
       ${click("rot-time","战术暂停　"+m.timeouts[t]+" 次","rot-util",timeout?'title="双方球员获得休息，比分和剩余时间保持不变"':'disabled title="本队稳定持球时可用"')}
       ${real?click("rot-season",season?"看游戏能力":"看赛季数据","rot-util"):""}
       ${click("rot-names","姓名 · "+(nameModes.find(([v])=>v===a.cfg.labels)?.[1]||"全场"),"rot-util")}
     </div>
     <main class="rot-list">${section("场上阵容",active,false)}${section("替补席",reserves,true)}</main>
     <div class="rot-versus">${overview(out,"换下",a,season)}${icon("swap",24)}${overview(sub,"换上",a,season)}</div>
     <div class="rot-notice"><span>${notice}</span>${pending?click("rot-clear","取消预约　"+esc(pending),"rot-tweak"):"<b>"+esc(record)+"</b>"}</div>
     <footer>
       <span>${a.input.padActive?hint("B","暂停菜单")+hint("START","继续"):hint("Esc","暂停菜单")+hint("T","继续")}</span>
       ${click("resume","继续比赛","rot-util")}
       ${sub?go("rot-confirm",valid?"确认换人":"预约换人"):""}
     </footer>
    </div>
  </div>`,focus);
 const selected=document.querySelector(".rot-sheet:last-child .rot-chosen");
 if(selected)selected.parentElement.scrollTop=Math.max(0,selected.offsetTop-2*selected.offsetHeight);
}
function selectSide(a,t){
 const m=a.match,team=t>=(m.cfg.broadcast==="watch"?2:m.cfg.players)?0:t;
 const slot=restSlot(m,team);
 a.subState={team,slot,uid:bestSub(m,team,slot)?.uid,season:false};
 drawRotation(a,"rot-out:"+slot);
}
export function openRotation(a,team=0){
 const m=a.match;
 if(!m?.rotations||a.replay||m.phase==="final")return a.toast("暂停换人适用于三对三和五对五");
 if(!a.paused)a.pause();
 selectSide(a,team);
}
export function cycleNames(a){
 a.cfg.labels=nameModes[(nameModes.findIndex(e=>e[0]===a.cfg.labels)+1)%nameModes.length][0];
 a.saveSettings();
 a.toast("球员姓名　"+nameModes.find(e=>e[0]===a.cfg.labels)[1]);
 if(a.modal==="rotation")drawRotation(a,"rot-names");
 else a.hud?.update();
}
export function benchAction(a,id,x){
 if(a.modal!=="rotation")return;
 const m=a.match,s=a.subState,t=s.team,r=m.teams[t][s.slot],bench=onBench(m,t),target=bench.find(q=>q.uid===s.uid);
 let focus=id+(x?":"+x:"");
 if(id==="rot-team")return selectSide(a,+x);
 if(id==="rot-names")return cycleNames(a);
 if(id==="rot-out"){if(m.lock&&m.teams[t][+x]?.uid===m.lock.uid)return;s.slot=+x;s.uid=bestSub(m,t,s.slot)?.uid||s.uid}
 if(id==="rot-in")s.uid=decodeURIComponent(x);
 if(id==="rot-season")s.season=!s.season;
 if(id==="rot-best"){
   s.slot=restSlot(m,t);s.uid=bestSub(m,t,s.slot)?.uid||bench[0]?.uid;focus="rot-confirm";
 }
 if(id==="rot-auto")m.autoSub[t]=!m.autoSub[t];
 if(id==="rot-clear"){m.pending[t]=[];focus="rot-confirm"}
 if(id==="rot-time"&&callTime(m,t)){
   if(a.frames.length)a.frames[a.frames.length-1]=snap(m);
   a.toast("双方获得休息，比赛时间不变");focus=target?"rot-confirm":"resume";
 }
 if(id==="rot-confirm"&&target){
   const done=exchange(m,t,s.slot,target.uid);
   if(done==="invalid")return a.toast("阵容发生变化，请重新选择");
   if(done==="done"){
     // No clock tick elapses in this modal. Replace the current frame
     // so resuming or rewinding cannot briefly restore the old lineup.
     if(a.frames.length)a.frames[a.frames.length-1]=snap(m);
     a.view.render(m,0);a.hud.update();
     a.toast(target.name+" 换下 "+r.name);
   }else a.toast("已预约，下次死球换人");
   s.slot=restSlot(m,t);s.uid=bestSub(m,t,s.slot)?.uid||onBench(m,t)[0]?.uid;
   focus="resume";
 }
 if(["rot-auto","rot-clear","rot-time","rot-confirm"].includes(id))a.tape?.commit(m);
 drawRotation(a,focus);
}
