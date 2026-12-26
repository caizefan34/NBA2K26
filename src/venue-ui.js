import {CLUB,CLUBS} from "./clubs.js";
import {click,ico,icon,colorVars,go,hint,pad} from "./kit.js";
import {crest,prepareMarks} from "./crest.js";
import {VENUES,homeId,titles} from "./venues.js";
import {courtArt} from "./hardwood.js";

const thumb=(id,large=false,night=false)=>`<canvas class="floor-preview" width="${large?1728:576}" height="${large?864:288}" data-venue="${id}" data-floor="${night?"night":"main"}" aria-label="${VENUES[id].name} 球场平面"></canvas>`;
const recent=new Map();
export async function paintPreviews(host){
  const targets=[...host.querySelectorAll("canvas[data-venue]")];
  if(!targets.length)return;
  await Promise.all([prepareMarks(),document.fonts.load('150px Anton').catch(()=>[])]);
  for(const board of targets){
    if(!board.isConnected)continue;
    const {venue,floor}=board.dataset,id=venue+floor+board.width;
    let image=recent.get(id);
    if(!image){
      image=courtArt(CLUB[venue],floor,board.width>600?-1:-2);
      if(recent.size>=5)recent.delete(recent.keys().next().value);
      recent.set(id,image);
    }
    board.getContext("2d").drawImage(image,0,0);
    board.dataset.ready="true";
  }
}
export function venueCard(a){
  const id=homeId(a),v=VENUES[id],night=a.cfg.arena==="night"&&!a.setup.coach;
  return click("venues",`${thumb(id,false,night)}<span><small>${night?"夜场":"主场"}　/　${v.city}</small>
    <b>${v.name}</b><em>球馆巡礼${a.input.padActive||a.input.touch?"":"　V"} ${icon("right",13)}</em></span>`,"venue-card",`title="球馆巡礼 · V" aria-label="球馆巡礼　${v.name}" style="${colorVars(CLUB[id])}"`);
}
export function venueBrowser(a){
  const id=a.venueId,t=CLUB[id],v=VENUES[id];
  const gm=!!a.gmGame;
  return `<section class="modal-box venue-picker" style="${colorVars(t)}" aria-label="球馆巡礼">
    <div class="venue-heading">${crest(t)}
      <div><small>球馆巡礼　 /　${v.city}　·　${t.name}</small><h2>${v.name}</h2></div>
      <span><b>${pad(t.index+1)}</b> / 30</span>${ico("close","cross","关闭")}
    </div>
    <div class="venue-stage">${ico("venue-step:-1","left","上一座球馆")}${thumb(id,true)}${ico("venue-step:1","right","下一座球馆")}</div>
    <div class="venue-caption"><b>${v.detail}</b><span title="${titles[id]?.join(' · ')||'常规赛主场'}">${titles[id]?"队史冠军　"+titles[id].length+"　 /　 ":""}94 × 50 FT　 /　 REGULAR SEASON</span></div>
    <div class="venue-index">${CLUBS.map(c=>click("venue:"+c.id,crest(c),"venue-item"+(id===c.id?" current":""),
      `aria-label="${c.city}${c.name}" aria-pressed="${id===c.id}" title="${c.city}${c.name} · ${VENUES[c.id].name}"`)).join("")}</div>
    <div class="venue-actions">
      <span>${gm?"王朝赛程已锁定主队":hint(a.input.padActive?"LB / RB":"A / D","切换球馆")}</span>
      ${click("tour",icon("eye",20)+" 3D 看馆","outline")}
      ${gm?go("close","返回对阵"):go("host-here",id===a.sides[1]?"交换主客场":"设为主场")}
    </div>
  </section>`;
}
export const shots=["看台","篮下","中圈","穹顶","俯瞰"];
export function tourPanel(a){
  const {team:t,index,auto,clean}=a.tour,v=VENUES[t.id];
  return `<section class="tour-panel" style="${colorVars(t)}" ${clean?"hidden":""}>
    <header>${ico("back","back","返回球馆巡礼")}${crest(t)}
      <div><small>${v.city}　 /　${t.name}</small><h2>${v.name}</h2></div>
      ${ico("tour-hud","camera","隐藏界面 · H")}${ico("full","full","全屏")}</header>
    <footer>
      <div class="tour-views">${shots.map((s,i)=>click("view:"+i,s,i===index?"active":"",`aria-pressed="${i===index}"`)).join("")}</div>
      <div class="tour-tools">${ico("zoom-tour:-1","down","拉远")}${ico("zoom-tour:1","search","拉近")}${ico("tour-spin",auto?"pause":"rotate",auto?"暂停环绕":"自动环绕")}</div>
      <div class="tour-help">${a.input.padActive?"LB / RB 切换　LT / RT 缩放　X 环绕　Y 隐藏":"拖动旋转　滚轮缩放　C 切换　H 隐藏"}</div>
    </footer>
  </section>`;
}
