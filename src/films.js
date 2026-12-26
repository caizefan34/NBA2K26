import {CLUB} from "./clubs.js";
import {VENUES} from "./venues.js";
import {slots,listFilms,saveFilm,deleteFilm,filmMeta,summary,loadFilm} from "./film-store.js";
import {videoTime} from "./tape.js";
import {DT} from "./simulation.js";
import {click,go,esc,icon,ico,pad} from "./kit.js";
import {crest} from "./crest.js";
import {results,paused} from "./hud.js";

const action=(slot,saving)=>"film-"+(saving?"store":"open")+":"+slot;
const header=(top,heading)=>`<header><div><small>${top}</small><h2>${heading}</h2></div>${ico("film-back","cross","返回")}</header>`;
const time=ms=>{
 const d=new Date(ms);return `${d.getFullYear()}.${pad(d.getMonth()+1)}.${pad(d.getDate())}　${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const duration=row=>videoTime(row.ticks*DT);
const info=row=>`${esc(row.source)}　·　${row.final?"终场":"录至 "+esc(row.period)}　·　${duration(row)}`;
function face(row,i){
 const t=CLUB[row.clubs[i]];
 return `<div>${crest(t)}<span>${esc(t.name)}</span></div>`;
}
function tile(row,i,saving){
 const id=action(i,saving),number=pad(i+1),index=`<b>${number}</b>`;
 if(!row)return `<article class="film-card empty"><header>${index}<small>空位置</small></header>
   <div class="film-empty">${icon("film",48)}<strong>尚未保存录像</strong></div>
   ${saving?go(id,"保存到这里"):"<p>比赛暂停、回放或赛后可保存。</p>"}</article>`;
 if(!filmMeta(row))return `<article class="film-card empty"><header>${index}<small>当前版本无法播放</small></header>
   <div class="film-empty">${icon("info",40)}<strong>不兼容的录像</strong></div><p>已保留原数据</p></article>`;
 const t=CLUB[row.clubs[row.side]];
 return `<article class="film-card" style="--c1:${CLUB[row.clubs[0]].color};--c2:${CLUB[row.clubs[1]].color}">
    <header>${index}<small>${time(row.saved)}</small>${!saving?ico("film-delete:"+i,"bin","删除录像"):""}</header>
    <div class="film-cover ${row.practice?"only":""}">
       ${face(row,0)}<strong>${row.practice?row.score[0]:row.score.join(" – ")}</strong>${row.practice?"":face(row,1)}
    </div>
    <div class="film-details"><b>${info(row)}</b>
       <small>${row.practice?"训练馆":row.arena==="night"?"夜场":esc(VENUES[t.id].name)}　/　${row.goals} 次得分${row.loop?"　·　已设片段":""}</small></div>
    ${go(id,saving?"覆盖此位置":"播放录像")}
  </article>`;
}
function shelf(items,saving,now){
 return `<div class="modal-box broad film-shelf">
  ${header("COURTLINE　/　FILM ROOM",saving?"保存本场录像":"本地录像室")}
  ${saving?`<div class="film-now">${now.clubs[0]} ${now.score.join(" – ")} ${now.practice?"":now.clubs[1]}　 ·　${info(now)}</div>`:""}
  <div class="film-cards">${slots.map(i=>tile(items[i],i,saving)).join("")}</div>
  <footer>${saving?"保存开场到当前时刻的整段比赛，包含加时。保存后可以切换镜头，无法从录像接管比赛。":
    "录像保存在当前设备。可回看完整比赛、切换镜头或逐帧检查。清除本地站点数据会移除录像。"}</footer>
 </div>`;
}
function confirmFilm(row,erase){
 return `<div class="modal-box prompt film-confirm"><h2>${erase?"删除":"覆盖"}录像 ${pad(row.slot+1)}？</h2>
  <p>${row.clubs[0]}　${row.score.join(" – ")}　${row.practice?"":row.clubs[1]}　/　${duration(row)}
    <br>${time(row.saved)}<br>${erase?"删除后无法恢复此录像。":"旧录像将被当前比赛替换，无法撤销。"}</p>
  <div>${go("film-back","保留原录像")}${click("film-confirm",erase?"确认删除":"确认覆盖","outline")}</div></div>`;
}
const notice=label=>`<div class="modal-box film-loading"><small>FILM ROOM</small><h2>${label}</h2></div>`;
export class FilmRoom{
 constructor(a){this.a=a;this.current=null;this.returnTo=null;this.items=[]}
 get showing(){return this.a.modal?.startsWith("film-")}
 async wait(label,task){
   const a=this.a;
   if(a.busy)return;
   a.busy=true;a.showModal("film-busy",notice(label));
   try{await task()}
   catch(e){
     const text=e.name==="QuotaExceededError"?"空间不足，未覆盖原录像。":
       e.name==="SecurityError"||e.name==="InvalidStateError"?"本地存储不可用，请检查浏览器的站点设置。":
       (e.message||"录像库暂时不可用。");
     a.showModal("film-error",`<div class="modal-box prompt"><h2>录像操作未完成</h2><p>${esc(text)}</p>${go("film-back","返回")}</div>`,"film-back");
   }finally{a.busy=false;a.last=0}
 }
 draw(prefer){
    const saving=!!this.returnTo;
    const target=prefer??this.items.findIndex(row=>saving?!row:filmMeta(row));
    const a=this.a;
    a.showModal("film-room",shelf(this.items,saving,this.now),target>=0?action(target,saving):"film-back");
 }
 async show(saving=false,prefer){
   const a=this.a;
   if(saving){
     if(!a.match||this.current||a.tape?.length<4)return a.toast("比赛开始后即可保存录像。");
     if(!a.paused)a.pause();
     this.returnTo={modal:a.modal,replay:a.replay,tab:a.resultTab,
       scroll:a.overlay.querySelector(".result-scroll")?.scrollTop||0};
     if(a.replay)a.replay=null;
     this.now={...summary(a.match,a.view.settings,0),ticks:a.tape.length-1};
   }else{
     if(a.page!=="home")return;
     this.returnTo=null;
   }
   this.confirm=null;
   await this.wait("打开本地录像室…",async()=>{this.items=await listFilms();this.draw(prefer)});
 }
 back(){
    const a=this.a;
    if(a.busy)return;
    if(a.modal==="film-confirm"){
       const slot=this.confirm.slot;this.confirm=null;
       return this.draw(slot);
    }
    const dest=this.returnTo;
    this.returnTo=null;this.confirm=null;
    if(!dest){a.hideModal();return}
    if(dest.replay){
       a.hideModal();a.replay=dest.replay;a.replay.dirty=true;a.view.first=true;return;
    }
    if(dest.modal==="results"){
      a.resultTab=dest.tab;a.showModal("results",results(a),"film-save");
      a.overlay.querySelector(".result-scroll").scrollTop=dest.scroll;
    }else a.showModal("pause",paused(a),"film-save");
 }
 async run(id,x){
    const a=this.a;
    if(a.busy)return;
    if(id==="film-back")return this.back();
    if(id==="films")return this.show();
    if(id==="film-save")return this.show(true);
    if(!this.showing)return;
    let slot=Number(x),erase=false;
    if(id==="film-confirm"){
       if(a.modal!=="film-confirm"||!this.confirm)return;
       ({slot,erase}=this.confirm);this.confirm=null;
    }else if(a.modal!=="film-room")return;
    if(!slots.includes(slot))return;
    const row=this.items[slot];
    if(id==="film-open"){
      if(this.returnTo||!filmMeta(row))return;
      return this.wait("载入比赛与镜头…",async()=>{
        const tape=await loadFilm(row);
        await a.screenFilm(tape,row);
      });
    }
    if(row&&((id==="film-store"&&this.returnTo)||(id==="film-delete"&&!this.returnTo))){
       erase=id==="film-delete";this.confirm={slot,erase};
       return a.showModal("film-confirm",confirmFilm(row,erase),"film-back");
    }
    if(id==="film-confirm"&&erase&&!this.returnTo){
       return this.wait("删除本地录像…",async()=>{
         await deleteFilm(row);this.items=await listFilms();this.draw();a.toast("已删除本地录像 "+pad(slot+1));
       });
    }
    if((id==="film-store"||id==="film-confirm")&&this.returnTo&&!erase){
       const meta=summary(a.match,a.view.settings,slot);
       if(row)meta.saved=Math.max(meta.saved,row.saved+1);
       await this.wait("写入本场录像…",async()=>{
         const r=this.returnTo.replay;
         if(r?.timeline&&r.inPoint!==null&&r.outPoint!==null)meta.loop={inPoint:r.inPoint,outPoint:r.outPoint,repeat:r.repeat};
         const saved=await saveFilm(a.tape,meta,row?.saved);
         this.items[slot]=saved;
         a.showModal("film-saved",`<div class="modal-box prompt"><h2>录像已保存　${pad(slot+1)}</h2><p>${info(saved)}<br>返回主菜单，点击「录像室」或按 F2 即可重看。</p>${go("film-back","返回")}</div>`,"film-back");
       });
    }
 }
}