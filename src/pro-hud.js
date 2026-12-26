import {grade,value} from "./career.js";
import {hint,esc} from "./kit.js";
const set=(el,v)=>{if(el&&el.textContent!==String(v))el.textContent=v};
const cells=[["pts","分"],["reb","板"],["ast","助"],["help","掩护助攻"]];
export function proStats(m){
 const p=m.squads[0].find(q=>q.uid===m.lock.uid);
 return `<aside class="pro-live" id="pro-live">
   <div><strong id="pro-grade">D</strong><b>${esc(p.tag)}　#${p.number}</b>
   ${cells.map(([k,n])=>`<span class="pro-line-${k}"><b id="pro-stat-${k}">0</b> ${n}</span>`).join("")}</div>
   <div class="pro-live-target"><span id="pro-status">${m.cfg.career.goal.name}</span>
     <b id="pro-objective"></b><i id="pro-progress"></i></div></aside>`;
}
export function role(m){
 if(m.lock.sidelined)return "foulout";
 if(m.phase==="free")return m.all[m.trip.who].uid===m.lock.uid?"line":"wait";
 if(m.inbound&&m.poss===0)return "inbound";
 if(m.ball.type==="loose"||m.ball.type==="shot")return "glass";
 return m.owner===m.units[0]?"holder":m.poss===0?"offball":"defense";
}
export function proHints(h,state){
 const get=id=>h.node(id),pad=h.a.input.padActive;
 const key=(key,button,label)=>hint(pad?button:key,label);
 let hints="",touch;
 switch(state){
  case "foulout":hints=hint("4×","已六犯离场 · 观战至终场");break;
  case "wait":hints=hint("CPU","其他球员罚球");break;
  case "line":hints=key("空格","X","按住罚球，绿区松开");break;
  case "inbound":hints=key("J","A","发球时要球");touch=["—","要球","—","—"];break;
  case "glass":hints=key("WASD","LS","卡位")+key("空格","X","起跳争抢篮板");touch=["跳","—","—","—"];break;
  case "offball":hints=key("J","A","要球")+key("K","B","空切")+key("L","LB","按住掩护，松开顺下");
    touch=["—","要球","空切","掩护"];break;
  case "defense":hints=key("L","LB","跟防")+key("J","A","协防")+key("K","B","抢断")+key("空格","X","封盖");
    touch=["盖","协防","抢断","跟防"];break;
  default:hints=h.offense;
 }
 get("live-hints").innerHTML=hints;
 if(h.touch&&touch)["shoot","pass","move","screen"].forEach((k,i)=>set(get("pad-"+k),touch[i]));
}
export function updatePro(h,state){
 const m=h.a.match,l=m.lock,g=m.cfg.career.goal;
 const p=m.squads[0].find(q=>q.uid===l.uid),s=p.stats;
 const get=id=>h.node(id);
 const status=l.sidelined?"六犯离场　·　观战 4×":state==="wait"?"等待罚球":state==="line"?"执行罚球":
   l.until>m.elapsed?l.flash:state==="offball"?"无球跑位":state==="defense"?"对位 "+(p.mark?.tag??m.teams[1][p.index]?.tag??""):
   state==="glass"?"争抢篮板":state==="inbound"?"接应发球":"持球进攻";
 set(get("location"),status);
 const box=get("pro-live");box.hidden=!!h.hidePro;
 if(h.hidePro)return;
 const n=value(s,g.metric),goal=n>=g.target;
 set(get("pro-grade"),grade(s,l.screens,m.cfg.period).level);
 for(const [k] of cells)set(get("pro-stat-"+k),k==="help"?l.screens:s[k]);
 if(h.progress!==n){
   h.progress=n;box.classList.toggle("met",goal);
   set(get("pro-status"),(goal?"已完成　":"目标　")+g.name);
   set(get("pro-objective"),n+" / "+g.target);
   get("pro-progress").style.transform="scaleX("+Math.min(1,n/g.target)+")";
 }
}