import {clamp} from "./clubs.js";
import {familyName,chosenDefense} from "./bench-book.js";
import {guardName} from "./strategy.js";
import {esc} from "./kit.js";

export const displayRoutes=(a,m=a.match)=>m?.cfg.n===5&&!m.cfg.practice&&!a.director?.clean&&
  (a.cfg.guides==="on"||a.cfg.guides==="auto"&&(m.cfg.broadcast==="coach"||!!m.cfg.rosterSheets));
export const lineColor={run:"#f9ffff",screen:"#71fce1",pass:"#ffb849",ball:"#ffe574"};
const standby=new Set(["落位","拉开","推进","清空强侧","回传点","安全回传","退回弧顶"]);
export function routes(m){
 const s=m.route;
 if(!s?.managed||m.phase!=="live"||s.t!==m.poss||s.version!==m.lineupVersion||
    m.ball.type==="shot"||m.ball.type==="loose")return [];
 const result=[],team=m.teams[s.t],carrier=m.owner||m.ball.from;
 const target=m.ball.type==="pass"?m.ball.to:team.find(q=>q.uid===s.order?.dest);
 if(!carrier)return result;
 if(target&&target!==carrier)result.push({from:carrier,to:target,kind:"pass",task:"传球"});
 for(const p of team){
   if(p===target)continue;
   const dest=s.routes[p.index];if(!dest)continue;
   let to=dest;
   if(m.pickPlay?.player===p)to={x:m.pickPlay.x,z:m.pickPlay.z,task:"掩护"};
   const screen=to.task==="掩护",on=p===carrier;
   const len=Math.hypot(p.x-to.x,p.z-to.z);
   if(on&&(target||s.order?.kind!=="go"))continue;
   if(!screen&&(len<(on?1.13:1.38)||!on&&standby.has(to.task)&&len<3.26))continue;
   if(s.stage==="entry"&&!on&&s.dir*p.x<-5&&len>11)continue;
   result.push({from:p,to,task:to.task,kind:screen?"screen":on?"ball":"run",quiet:!on&&standby.has(to.task)});
 }
 return result;
}
export function chalk(m){
 return routes(m).map(({from,to,kind,quiet})=>{
   const x=155+from.x*10,z=92+from.z*10,u=155+to.x*10,v=92+to.z*10;
   const a=Math.atan2(v-z,u-x)*180/Math.PI;
   const end=kind==="screen"?"M0 -7V7":kind==="pass"?"M-14 -3L-8 0L-14 3":"M-5 -3L0 0L-5 3";
   return `<g fill="none" stroke="${lineColor[kind]}" opacity="${quiet?.45:.94}" stroke-width="1.9">
   <path d="M${x} ${z}L${u} ${v}" ${kind==="pass"?'stroke-dasharray="3,3"':""}/>
   <path d="${end}" transform="translate(${u},${v}) rotate(${a})"/></g>`;
 }).join("");
}
export function guideText(a,h){
 const m=a.match,s=m.route,panel=h.node("scheme");
 if(!panel)return;
 const show=displayRoutes(a)&&!a.ready&&m.phase==="live"&&s?.managed&&s.t===m.poss&&s.version===m.lineupVersion&&
   m.ball.type!=="loose"&&m.ball.type!=="shot";
 panel.hidden=!show;
 if(h.node("guide-key"))h.node("guide-key").classList.toggle("on",displayRoutes(a));
 if(!show)return;
 const q=m.owner||m.ball.to,team=m.cfg.clubs[m.poss];
 const pass=s.order?.dest&&m.teams[s.t].find(r=>r.uid===s.order.dest);
 const off=m.cfg.players&&m.units[0]?.team===s.t&&m.units[0]===m.owner;
 const control=off&&pass&&!m.lock?"　按 "+(pass.index+1):"";
 const text=familyName[s.kind],read=guardName(chosenDefense(m,1-s.t));
 const action=m.ball.type==="pass"&&q?"传给 "+q.tag:(s.decision||"组织")+control;
 const id=team.id+text+action+read;
 if(h.schemeId!==id){
   h.schemeId=id;
   panel.innerHTML=`<header><b>${team.id}</b><strong>${text}</strong><em>${read}</em></header>
      <div><i></i>${esc(action)}</div>`;
 }
}
export function benchLines(m,t){
 const book=m.benchBook[t],team=m.cfg.clubs[t];
 const n=Object.values(book.lines).reduce((sum,r)=>sum+r.fga,0);
 return `<div class="play-report">
   <div class="report-title"><b>${team.id}　进攻选择</b><span>${n} 次出手</span></div>
   <div class="report-row heading"><span>战术</span><span>投中</span><span>空位</span><span>失误</span><span>得分</span></div>
   ${Object.entries(book.lines).map(([k,r])=>`<div class="report-row ${m.route?.t===t&&k===m.route.kind?"current":""}" style="--weight:${clamp(r.fga/Math.max(n,1))*100}%">
      <span>${familyName[k]}</span><span>${r.fgm}/${r.fga}</span><span>${r.looks}</span><span>${r.tov}</span><b>${r.score}</b></div>`).join("")}
   <p>横条为出手占比。空位按出手时的干扰判定。得分包含该战术获得的罚球。</p>
   <div class="report-title"><b>防守　${guardName(chosenDefense(m,t))}</b><span>换防 ${book.switches} 次</span></div>
   <p>${m.plans[t].defense===chosenDefense(m,t)&&
    (book.pinned||m.cfg.players>t||t===0&&m.cfg.broadcast==="coach")?"按场边指令执行":book.why}</p></div>`;
}
