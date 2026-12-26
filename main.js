import {CLUB,CLUBS,clamp} from "./src/clubs.js";
import * as franchise from "./src/franchise.js";
import {CoachGame} from "./src/coach.js";
import {matchRoster} from "./src/players.js";
import {seasonBook,gameRecap} from "./src/report.js";
import {coaching,bench,coachExit,coachFeed} from "./src/coach-ui.js";
import {openRotation,cycleNames,benchAction} from "./src/bench-ui.js";
import {Match,DT} from "./src/simulation.js";
import {warmSurfaces} from "./src/surface.js";
import {CourtView} from "./src/camera.js";
import {Highlights} from "./src/highlights.js";
import {Director} from "./src/director.js";
import {FilmRoom} from "./src/films.js";
import {MatchTape,videoTime} from "./src/tape.js";
import {Replay,snap,sample,REPLAY_FRAMES} from "./src/replay.js";
import {ArenaTour} from "./src/tour.js";
import {VENUES,homeId} from "./src/venues.js";
import {paintPreviews,venueBrowser,tourPanel} from "./src/venue-ui.js";
import {UniformRoom} from "./src/display-kit.js";
import {CareerHub,careerPage} from "./src/career-ui.js";
import {fixture} from "./src/career.js";
import {Studio} from "./src/studio.js";
import {AudioCourt} from "./src/sound.js";
import {courtCommands} from "./src/views.js";
import {FrameDisplay} from "./src/performance.js";
import {Controls} from "./src/input.js";
import {crest,prepareMarks} from "./src/crest.js";
import {directory,gallery,pool,starters,clubStrength,photo,label,localText} from "./src/league.js";
import {el,esc,platform,go,click,ico} from "./src/kit.js";
import * as menu from "./src/shell.js";
import {MatchHud,results,paused,leavePrompt,replayHud,showRange} from "./src/hud.js";

import {displayRoutes} from "./src/guide.js";
const defaults={guides:"auto",volume:.53,quality:1,performance:false,frameCap:120,level:1,camera:"default",arena:"main",photos:true,assist:true,hints:true,touch:"auto",labels:"all",rosterInfo:false,shirts:true,meter:"arc",opening:true,jumpBall:true,rosterFirst:true,nameFormat:"full"};
const pages={home:menu.home,career:careerPage,setup:menu.matchSetup,lineup:menu.lineupView,db:menu.database,
  practice:menu.training,studio:menu.showroom,tour:tourPanel,coach:coaching};
const optionIds=["level","quality","performance","frameCap","camera-mode","arena","photos","assist","hints","touch","labels","rosterInfo","shirts","meter","opening","jumpBall","rosterFirst","nameFormat","guides"];
const system=window.UI;
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem("cl27-"+key))??fallback}catch{return fallback}};
const write=(key,data)=>{try{localStorage.setItem("cl27-"+key,JSON.stringify(data));return true}catch{return false}};
const visible=b=>!b.disabled&&b.getClientRects().length;
const wrap=(i,n)=>(i+n)%n;
const stepFrame=()=>new Promise(r=>requestAnimationFrame(r));
const dataTeam=(active,t)=>active?.getTeam(t);
export class Game {
  constructor(){
    this.franchise=franchise;
    this.cfg={...defaults,...read("settings",{})};
    this.record=read("record",{games:0,wins:0});
    this.picks=read("picks",{});
    this.bestThree=read("best-three",0);
    this.restoreCover(read("cover",""));
    this.sel=0;this.spot=0;this.tour=null;this.dbClub="all";this.query="";this.sort="ovr";
    this.dbGroup="all";this.dbIndex=0;this.dbList=[];this.compareId=null;
    this.look={team:2,role:0};this.frames=[];this.ready=0;
    this.sides=["GSW","LAL"];this.setup={n:5,period:60,to:11,versus:false};
    this.front=el("front");this.overlay=el("overlay");this.manager=el("manager");
    this.pro=new CareerHub(this,read,write);this.films=new FilmRoom(this);
    this.audio=new AudioCourt();this.audio.volume(this.cfg.volume);
    this.input=new Controls(id=>this.command(id));
    this.meter=new FrameDisplay();
    this.gpuMode=window.courtlineGpuMode;
    if(platform)window.chrome.webview.addEventListener("message",e=>{
      if(e.data==="gpu-write-error"){
        this.gpuMode=window.courtlineGpuMode;
        if(this.modal==="settings")this.prefs();
        this.toast("显卡偏好保存失败");
      }
    });
    this.uniform=null;this.modal=null;this.match=null;this.gmGame=null;this.studio=null;this.replay=null;
    this.paused=false;this.resultTab="box";this.last=0;this.busy=false;
  }
  init(){
    document.documentElement.style.setProperty("--dry-brush",`url("${menu.brushURL}")`);
    this.bind();
    system.init();
    this.home();
    const venueRoute=/^#arenas(?:-([A-Z]{3}))?$/.exec(location.hash);
    if(venueRoute){this.quick();this.venues(CLUB[venueRoute[1]]?.id)}
    requestAnimationFrame(t=>this.loop(t));
  }
  bind(){
    window.addEventListener("keydown",e=>{
      if(e.code==="F2"&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!this.busy){
        const load=this.page==="home"&&!this.modal;
        const save=this.match&&!this.films.current&&(!this.modal||["pause","results"].includes(this.modal));
        if(load||save){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)this.act(load?"films":"film-save");return}
      }
      if(e.code==="F3"&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
        e.preventDefault();
        if(!e.repeat){
          this.cfg.performance=!this.cfg.performance;
          this.meter.reset();this.saveSettings();
          if(this.modal==="settings")this.prefs();
          else if(!this.match&&!this.tour&&!this.studio)this.toast(this.cfg.performance?"比赛中将显示帧率和实际显卡":"性能显示已关闭");
        }
        return;
      }
      if(e.code==="Enter"&&this.hasIntro()&&!e.repeat){
        e.preventDefault();e.stopImmediatePropagation();this.skipIntro();
      }
    },true);
    document.addEventListener("error",e=>{
      const img=e.target;
      if(!img.matches?.(".portrait img"))return;
      if(img.dataset.second&&img.isConnected){
        const second=img.dataset.second;delete img.dataset.second;img.src=second;return;
      }
      img.parentNode.classList.remove("ready");img.parentNode.classList.add("no-photo");img.remove();
    },true);
    document.addEventListener("load",e=>{
      if(e.target.matches?.(".portrait img"))e.target.parentNode.classList.add("ready");
    },true);
    document.addEventListener("click",e=>{
      if(this.busy)return;
      const b=e.target.closest("[data-do]");
      if(b&&!b.disabled){
        if(b.dataset.do!=="sound"){this.audio.start();this.audio.emit("tick")}
        this.act(b.dataset.do);
      }else if(e.target===this.overlay&&this.modal)this.back();
    });
    document.addEventListener("pointermove",e=>{
      if(!e.movementX&&!e.movementY)return;
      const row=e.target.closest(".athlete-row");
      if(row&&this.page==="db"&&!this.modal&&e.pointerType==="mouse")this.selectRecord(+row.dataset.row);
      const node=e.target.closest("[data-mode]");
      if(node&&this.page==="home"&&!this.modal&&e.pointerType!=="touch"&&this.sel!==+node.dataset.mode)this.highlight(+node.dataset.mode);
    });
    document.addEventListener("focusin",e=>{
      if(this.page==="db"&&!this.modal&&e.target.matches?.(".athlete-row"))this.selectRecord(+e.target.dataset.row);
      if(e.target.dataset?.mode&&this.page==="home"&&!this.modal)this.highlight(+e.target.dataset.mode);
    });
    document.addEventListener("change",e=>{
      if(e.target.id==="db-club"){this.dbClub=e.target.value;this.populate()}
      if(e.target.id==="db-sort"){this.sort=e.target.value;this.populate()}
    });
    document.addEventListener("input",e=>{
      if(e.target.id==="replay-slider"&&this.replay)this.replayAction("seek",+e.target.value);
      if(e.target.id==="db-q"){this.query=e.target.value;this.populate()}
      if(e.target.id==="volume"){
        this.cfg.volume=e.target.value/100;this.audio.start();this.audio.volume(this.cfg.volume);
        el("vol-level").textContent=e.target.value;this.saveSettings();
      }
    });
    window.addEventListener("keydown",e=>{
      if(this.input.mode==="game"||this.busy||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
      if(document.querySelector("dialog[open]"))return;
      if(this.match&&e.code==="KeyR"&&!this.replay&&["pause","results"].includes(this.modal)){
        e.preventDefault();if(!e.repeat)this.act("replay");return;
      }
      if(this.match&&e.code==="KeyG"&&["pause","results"].includes(this.modal)){
        e.preventDefault();if(!e.repeat)this.act("top-play");return;
      }
      if(this.modal==="director"&&e.code==="KeyF"){
        e.preventDefault();if(!e.repeat)this.resume();return;
      }
      if(this.modal==="pause"&&e.code==="KeyF"){
        e.preventDefault();if(!e.repeat)this.act("direct");return;
      }
      if(this.modal==="rotation"&&e.code==="KeyT"){
        e.preventDefault();if(!e.repeat)this.resume();return;
      }
      if(this.modal==="pause"&&e.code==="KeyT"){
        e.preventDefault();if(!e.repeat)this.act("rotation");return;
      }
      if(e.code==="Escape"||this.match&&(e.code==="KeyP"||e.code==="KeyR"&&this.replay)){
        e.preventDefault();if(!e.repeat)this.back();return;
      }
      if(this.replay){
        const id={Home:"begin",End:"end",KeyI:"in",KeyO:"out",KeyL:"repeat",Delete:"clear",BracketLeft:"back10",BracketRight:"skip10",
          ArrowLeft:"left",ArrowRight:"right",ArrowUp:"up",ArrowDown:"down",Space:"accept",KeyC:"camera",KeyH:"clean",KeyZ:"previous",KeyX:"next",KeyA:"pan-left",KeyD:"pan-right",KeyW:"tilt-up",KeyS:"tilt-down",KeyQ:"zoom-in",KeyE:"zoom-out"}[e.code];
        if(id){e.preventDefault();if(!e.repeat||id==="left"||id==="right"||id.includes("-"))this.replayAction(id);return}
      }
      if(e.target.id==="db-q"&&!e.isComposing&&["Enter","ArrowDown"].includes(e.key)&&this.dbList.length){
        e.preventDefault();this.selectRecord(0,true);if(e.key==="Enter")this.card(this.dbList[0]);return;
      }
      if(e.target.matches("input,select,textarea"))return;
      if(this.modal==="card"&&e.code==="KeyU"){e.preventDefault();if(!e.repeat)this.act("shirt-view");return}
      if(this.modal==="kitRoom"){
        const id={KeyA:"left",KeyD:"right",KeyF:"flip",KeyV:"paint",KeyQ:"in",KeyE:"out",KeyZ:"prev",KeyX:"next",Digit0:"reset"}[e.code];
        if(id){e.preventDefault();if(!e.repeat||["left","right","in","out"].includes(id))this.uniform.act(id);return}
      }
      if(this.page==="db"&&!this.modal&&e.code==="KeyX"){e.preventDefault();if(!e.repeat)this.act("db-compare");return}
      if(!this.modal&&this.page==="setup"&&e.code==="KeyV"){
        e.preventDefault();if(!e.repeat)this.venues();return;
      }
      if(this.modal==="venues"&&e.code==="Enter"&&e.target.matches(".venue-item.current")){
        e.preventDefault();if(!e.repeat)this.act(this.gmGame?"close":"host-here");return;
      }
      if(this.tour||this.modal==="venues"){
        const id=(this.tour?{KeyC:"rb",KeyH:"preferences",KeyQ:"lt",KeyE:"rt",KeyA:"left",KeyD:"right",KeyW:"up",KeyS:"down"}:
          {KeyA:"lb",KeyD:"rb",KeyV:"extra"})[e.code];
        if(id){e.preventDefault();if(!e.repeat||["left","right","up","down","lt","rt"].includes(id))this.command(id);return}
      }
      const hot=this.shortcut(e.code);
      if(hot){
        e.preventDefault();
        if(!e.repeat)this.command(hot);
        return;
      }
      if((e.key==="Enter"||e.code==="Space")&&e.target.closest("button"))return;
      const cmd={ArrowUp:"up",ArrowDown:"down",ArrowLeft:"left",ArrowRight:"right",Enter:"accept",Space:"accept"}[e.code];
      if(cmd){e.preventDefault();if(!e.repeat||cmd!=="accept")this.command(cmd)}
    });
    window.addEventListener("resize",()=>{
      if(!el("stage").hidden&&this.view){
        this.view.resize();
        if(this.replay)this.replay.dirty=true;
        else if(this.match)this.view.render(this.match,0.01);
      }
    });
    const canvas=el("court");
    canvas.addEventListener("webglcontextlost",e=>{
      e.preventDefault();if(this.match&&!this.paused)this.pause();this.toast("画面设备已中断，正在等待恢复。");
    });
    canvas.addEventListener("webglcontextrestored",()=>{
      if(this.match){
        const opts=this.renderOptions();if(this.films.current)opts.arena=this.films.current.arena;
        this.view.prepare(this.match,opts);if(this.replay)this.replay.dirty=true;
      }
      if(this.page==="career")this.pro.mount(true);
      else if(this.studio)this.updateLook();
      if(this.tour)this.tour.prepare(this.cfg.quality);
      this.toast("画面设备已恢复");
    });
    canvas.onpointerdown=e=>{
      if(this.director?.clean&&!this.replay&&!this.paused){this.act("director-clean");return}
      if(!this.studio&&!this.tour&&!this.replay||!e.isPrimary)return;
      canvas.setPointerCapture(e.pointerId);this.dragX=e.clientX;this.dragY=e.clientY;this.moved=false;
      if(this.studio?.spin)this.toggleSpin();
      if(this.tour?.auto){this.tour.auto=false;this.redraw()}
    };
    canvas.onpointermove=e=>{
      if(!canvas.hasPointerCapture(e.pointerId))return;
      const dx=e.clientX-this.dragX,dy=e.clientY-this.dragY;
      if(!this.moved&&Math.abs(dx)+Math.abs(dy)<3)return;
      this.moved=true;this.dragX=e.clientX;this.dragY=e.clientY;
      if(this.studio)this.studio.turn+=dx*.012;
      else if(this.replay)this.orbit(-dx*.009,dy*.006,0);
      else if(this.tour)this.tour.orbit(-dx*.006,dy*.006,0);
    };
    canvas.onpointerup=e=>{
      if(canvas.hasPointerCapture(e.pointerId)&&this.tour?.clean&&!this.moved)this.act("tour-hud");
      if(canvas.hasPointerCapture(e.pointerId)&&this.replay?.clean&&!this.moved)this.replayAction("clean");
    };
    canvas.onwheel=e=>{
      if(this.tour){e.preventDefault();this.tour.orbit(0,0,-e.deltaY*.0016);return}
      if(this.replay){e.preventDefault();this.orbit(0,0,e.deltaY*.0012);return}
      if(!this.studio)return;
      e.preventDefault();this.studio.zoom=clamp(this.studio.zoom-e.deltaY*.0015);
    };
  }
  notifyStorage(){
    if(!this.storageWarned){this.storageWarned=true;this.toast("本机存储空间不足或不可用，设置只保留到窗口关闭。")}
  }
  saveSettings(){if(!write("settings",this.cfg))this.notifyStorage()}
  toast(text){
    const box=el("snack");box.textContent=text;box.hidden=false;
    clearTimeout(this.hideNotice);this.hideNotice=setTimeout(()=>box.hidden=true,2600);
  }
  highlight(i){
    this.sel=i;
    menu.selectMode(this.front,i);
  }
  redraw(keepScroll=false){
    if(!pages[this.page])return;
    const scroll=keepScroll?["pool-scroll","db-scroll","front"].map(id=>[id,el(id)?.scrollTop||0]):[];
    const focus=document.activeElement?.dataset?.do;
    if(this.page==="career")this.pro.detach();
    this.front.innerHTML=pages[this.page](this);
    if(this.page==="career")this.pro.mount();
    if(this.page==="setup")paintPreviews(this.front);
    if(this.page==="db")this.populate(keepScroll);
    for(const [id,v] of scroll)if(el(id))el(id).scrollTop=v;
    if(keepScroll&&focus)this.front.querySelector('[data-do="'+CSS.escape(focus)+'"]')?.focus({preventScroll:true});
  }
  showPage(page){
    if(this.page==="career")this.pro.detach();
    this.hideModal();this.page=page;document.body.dataset.page=page;
    this.input.set("menus");this.front.hidden=page==="gm"||page==="court";
    this.manager.hidden=page!=="gm";
    el("stage").hidden=!["court","studio","tour"].includes(page);
    el("hud").hidden=page!=="court";
    if(this.front.hidden)this.front.replaceChildren();else {this.front.scrollTop=0;this.redraw()}
  }
  home(){
    this.clearPlay();this.desk=null;this.gmGame=null;
    this.savedDynasty=window.DynastySave?.getSlot(0)?.meta;this.showPage("home");
  }
  quick(){
    this.gmGame=null;
    if(this.savedSetup){Object.assign(this,this.savedSetup);this.savedSetup=null}
    this.showPage("setup");
  }
  gm(openNew=false){
    this.gmGame=null;
    this.showPage("gm");
    if(openNew)system.teamMenu();else if(system.engine)system.renderAll();
  }
  dynasty(engine,coach=false){
    const game=engine.nextGame();
    if(!game)return this.toast("本轮没有你的比赛，可以模拟推进赛程。");
    const uid=engine.state.userTeamId,userHome=uid===game.home;
    this.savedSetup??={setup:{...this.setup},sides:[...this.sides]};
    this.gmGame={engine,game,userHome};this.sides=[uid,userHome?game.away:game.home];
    this.setup={...this.setup,n:5,versus:false,watch:false,coach};
    this.showPage("setup");
  }
  rotation(engine){this.openEdit(0,engine)}
  gmCard(engine,id){
    const p=engine.userTeam().roster.find(x=>x.id===id);
    if(p)this.card({...p,teamId:engine.state.userTeamId,evolving:true});
  }
  club(id){return CLUB[id]}
  venue(id){return VENUES[id]?.name||""}
  crest(id){return CLUB[id]?crest(CLUB[id]):""}
  gmHead(p){return photo(p,this.cfg.photos)}
  gmLabel(p){return esc(label(p))}
  localText(text){return localText(text)}
  rotationIds(team){return starters(team.roster,team.rotation,5).map(p=>p.id)}
  roster(id){return dataTeam(this.gmGame?.engine,id)?.roster||pool[id]}
  starting(id){
    const n=this.setup.n;
    const first=this.gmGame?.engine.getTeam(id)?.rotation??(this.gmGame?[]:this.picks[id+"-"+n]);
    return starters(this.roster(id),first,n);
  }
  strength(id){
    const e=this.gmGame?.engine;const t=dataTeam(e,id);
    const coach=t?.coach?.bonus;
    const extras=t?{attack:(coach?.off||0)+e.chemistryBonus(id)*.2,
      defense:(coach?.def||0)+e.chemistryBonus(id)*.15}:{};
    return clubStrength(CLUB[id],this.starting(id),extras);
  }
  openEdit(t,engine=null){
    const gm=engine||this.gmGame?.engine;
    const teamId=engine?engine.state.userTeamId:this.sides[t],n=gm?5:this.setup.n;
    const roster=dataTeam(gm,teamId)?.roster||pool[teamId];
    const pref=gm?gm.getTeam(teamId).rotation:this.picks[teamId+"-"+n];
    const selected=starters(roster,pref,n).map(p=>p.id);
    if(selected.length<n)return this.toast("健康球员不足，请先补充阵容。");
    this.editing={team:CLUB[teamId],roster,selected,n,slot:0,engine:gm,back:this.page};
    this.showPage("lineup");
  }
  closeEdit(save){
    const e=this.editing;
    if(save){
      if(e.engine)e.engine.getTeam(e.team.id).rotation=e.selected;
      else{this.picks[e.team.id+"-"+e.n]=e.selected;if(!write("picks",this.picks))this.notifyStorage()}
      if(e.engine)system.renderAll();
    }
    this.showPage(e.back);this.editing=null;
    if(save)this.toast("出场阵容已保存");
  }
  pick(i){
    const e=this.editing,p=e.roster[i];
    if(p.injury)return;
    const old=e.selected.indexOf(p.id);
    if(old>=0)e.selected[old]=e.selected[e.slot];
    e.selected[e.slot]=p.id;
    e.slot=(e.slot+1)%e.n;this.redraw(true);
  }
  venues(id=homeId(this),focus){
    if(!CLUB[id]||this.page!=="setup")return;
    this.venueId=id;
    this.showModal("venues",venueBrowser(this),focus||"venue:"+id);
    paintPreviews(this.overlay);
  }
  hostHere(){
    if(this.modal!=="venues"||this.gmGame)return;
    if(this.venueId===this.sides[1])this.sides.reverse();
    else this.sides[0]=this.venueId;
    if(this.cfg.arena!=="main"){this.cfg.arena="main";this.saveSettings()}
    this.close();this.redraw(true);
  }
  changeTeam(side,dir){
    let index=CLUB[this.sides[side]].index;
    do{index=wrap(index+dir,CLUBS.length)}while(CLUBS[index].id===this.sides[1-side]);
    this.sides[side]=CLUBS[index].id;this.redraw(true);
  }
  populate(keep=false){
    const {list,html,title}=menu.filtered(this);
    const prev=keep?this.dbList[this.dbIndex]:null;
    this.dbList=list;
    this.dbIndex=-1;
    el("db-total").textContent=list.length+" 人";
    el("db-sorthead").textContent=title;
    el("db-list").innerHTML=html;el("db-scroll").scrollTop=0;
    this.selectRecord(Math.max(0,list.indexOf(prev)),false,true);
    if(this.dbIndex>0)this.scrollRecord();
  }
  scrollRecord(){
    el("db-list").children[this.dbIndex]?.scrollIntoView({block:"nearest"});
  }
  selectRecord(i,focus=false,refresh=false){
    if(!el("db-list")||this.page!=="db")return;
    const p=this.dbList[i],rows=el("db-list").children;
    if(this.dbIndex!==i||refresh){
      rows[this.dbIndex]?.removeAttribute("aria-current");
      this.dbIndex=i;
      if(p)rows[i].setAttribute("aria-current","true");
      el("db-focus").innerHTML=menu.recordStage(this,p);
    }
    if(focus&&p){rows[i].focus({preventScroll:true});this.scrollRecord()}
  }
  toggleCompare(flip=false){
    if(this.page!=="db")return;
    const p=this.dbList[this.dbIndex];
    if(!this.compareId&&!p)return;
    if(this.compareId&&!flip){
      this.compareId=null;this.selectRecord(this.dbIndex,true,true);return;
    }
    if(!p)return;
    const fixed=this.dbList.findIndex(q=>String(q.espn)===this.compareId);
    this.compareId=String(p.espn);
    const i=flip&&fixed>=0?fixed:wrap(this.dbIndex+1,this.dbList.length);
    this.selectRecord(i,true,true);
    if(this.dbList.length<2){el("db-q").focus();el("db-q").select()}
  }
  restoreCover(id){
    const pinned=directory.find(p=>p.espn&&String(p.espn)===String(id));
    this.coverId=pinned?String(pinned.espn):"";
    this.gallery=pinned?[pinned,...gallery.filter(p=>p.espn!==pinned.espn)]:gallery;
    this.spot=0;
  }
  setCover(){
    const id=this.cardPlayer?.espn;
    if(!id||!directory.some(p=>String(p.espn)===String(id)))return;
    this.restoreCover(String(id)===this.coverId?"":String(id));
    this.hideModal();
    if(this.page==="home")this.redraw(true);
    if(!write("cover",this.coverId))this.notifyStorage();
    else this.toast(this.coverId?"已将"+label(this.gallery[0])+"设为首页球星":"已恢复默认封面");
  }
  card(p){if(p){this.cardPlayer=p;this.showModal("card",menu.playerView(this,p))}}
  showModal(name,html,focusId){
    if(this.uniform){this.uniform.dispose();this.uniform=null}
    if(!this.modal)this.savedFocus=document.activeElement;
    this.modal=name;this.overlay.hidden=false;
    this.front.inert=this.manager.inert=el("hud").inert=true;
    this.overlay.innerHTML=html;
    this.overlay.scrollTop=0;
    this.overlay.querySelector(".modal-box")?.setAttribute("role","dialog");
    const next=focusId&&this.overlay.querySelector('[data-do="'+CSS.escape(focusId)+'"]');
    if(next)next.focus({preventScroll:true});
    else if(this.input.padActive){
      const target=this.overlay.querySelector(".choice .selected")||
        this.overlay.querySelector(".go:not(:disabled)")||this.overlay.querySelector("button:not(:disabled)");
      target?.focus({preventScroll:true});
    }
  }
  hideModal(){
    if(this.uniform){this.uniform.dispose();this.uniform=null}
    if(!this.modal)return;
    this.modal=null;this.overlay.hidden=true;this.overlay.replaceChildren();
    this.front.inert=this.manager.inert=el("hud").inert=false;
    this.savedFocus?.focus?.({preventScroll:true});this.savedFocus=null;
  }
  prefs(){
    const scroll=this.overlay.querySelector(".settings-scroll")?.scrollTop||0;
    const focused=document.activeElement?.dataset?.do;
    this.showModal("settings",menu.settings(this),focused);
    this.overlay.querySelector(".settings-scroll").scrollTop=scroll;
  }
  options(id,value){
    const k=id==="camera-mode"?"camera":id;
    this.cfg[k]=typeof defaults[k]==="boolean"?value==="1":typeof defaults[k]==="number"?Number(value):value;
    this.saveSettings();
    if(this.match){
      const m=this.match;
      if(k==="camera"){this.director.auto=false;this.view.settings.camera=this.cfg.camera}
      if(k==="shirts"&&this.view.diagram)this.view.diagram.shirts=this.cfg.shirts;
      if(k==="level")m.cfg.difficulty=m.level=this.cfg.level;
      if(k==="assist")m.cfg.assist=this.cfg.assist;
      if(k==="level"||k==="assist")this.tape?.commit(m);
      if(k==="quality")this.rebuild=true;
    }
    if(this.modal==="settings")this.prefs();
    else if(this.modal==="pause"&&k==="camera"){
      this.view.first=true;
      this.view.render(this.match,1/60);this.hud.update();
      this.showModal("pause",paused(this),"camera-mode:"+value);
    }else this.redraw(true);
  }
  close(){
    if(this.films.showing)return this.films.back();
    if(this.modal==="kitRoom"){
      if(this.page==="db"){
        const idx=this.dbList.findIndex(p=>p.espn===this.cardPlayer.espn);
        if(idx>=0)this.selectRecord(idx);
      }
      return this.showModal("card",menu.playerView(this,this.cardPlayer),"shirt-view");
    }
    const settings=this.modal==="settings";
    if(settings&&this.match){
      if(this.rebuild){this.view.prepare(this.match,this.renderOptions());this.rebuild=false}
      this.hud.refresh();
    }else if(settings)this.redraw(true);
    if(this.match){this.pause();return}
    this.hideModal();
  }
  back(){
    if(this.busy)return;
    if(this.replay)return this.stopReplay();
    if(this.modal==="pause")return this.resume();
    if(this.modal==="results"&&this.match?.phase==="final")return this.exitMatch();
    if(this.modal)return this.close();
    if(this.match)return this.pause();
    if(this.desk){
      if(this.desk.done)return this.leaveDesk();
      if(this.sheet>=0)return this.coachCommand("coach-stats");
      return this.showModal("coach-exit",coachExit(this),"close");
    }
    if(this.tour){
      if(this.tour.clean)return this.act("tour-hud");
      this.clearPlay();this.showPage("setup");this.venues(this.venueId,"tour");return;
    }
    if(this.page==="studio"){this.clearPlay();this.showPage("practice");return}
    if(this.page==="lineup")return this.closeEdit(false);
    if(this.gmGame)return this.gm();
    if(this.page==="gm"&&el("screen-game").classList.contains("active"))return system.teamMenu();
    if(this.page!=="home")this.home();
  }
  async fullscreen(){
    try{
      if(platform)window.chrome.webview.postMessage("full");
      else if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{this.toast("当前窗口不支持全屏。")}
  }
  hasIntro(){
    return !this.busy&&this.match&&!this.match.cfg.practice&&this.ready>0&&
      this.cfg.opening&&!this.replay&&!this.paused;
  }
  skipIntro(){
    this.ready=0;this.acc=0;this.input.clear();this.hud?.update();
  }
  shortcut(code){
    if(this.modal||this.busy)return;
    if(this.page==="gm")return {KeyQ:"lb",KeyE:"rb"}[code];
    if(this.page==="home")return {KeyQ:"lt",KeyE:"rt",KeyX:"extra",KeyY:"preferences"}[code];
    if(this.page==="setup"&&!this.gmGame)
      return {KeyA:"lb",KeyD:"rb",KeyJ:"lt",KeyL:"rt",KeyX:"extra",KeyY:"preferences"}[code];
    if(this.page==="practice"||this.page==="studio")return {KeyQ:"lb",KeyE:"rb"}[code];
  }
  changeMode(dir){
    this.highlight(wrap(this.sel+dir,menu.modes.length));
    this.audio.start();this.audio.emit("tick");
    this.front.querySelector(".mode.active")?.focus({preventScroll:true});
  }
  special(id){
    const shoulders=["lb","rb","lt","rt"],sign=id==="lb"||id==="lt"?-1:1;
    if(this.replay){
      if(id==="extra"||id==="rb")this.replayAction("camera");
      else if(id==="lb")this.replayAction("up");
      else if(id==="preferences")this.replayAction("clean");
      else if(id==="lt"||id==="rt")this.orbit(0,0,id==="rt"?-.17:.17);
      else if(id==="start")this.replayAction("back");
      return;
    }
    if(this.tour){
      if(id==="lb"||id==="rb")this.act("view:"+(this.tour.index+sign));
      if(id==="lt"||id==="rt")this.tour.orbit(0,0,sign*.21);
      if(id==="extra")this.act("tour-spin");
      if(id==="preferences")this.act("tour-hud");
      if(id==="start")this.back();
      return;
    }
    if(this.modal){
      if(this.uniform){
        if(id==="start")return this.close();
        const action={lb:"prev",rb:"next",lt:"out",rt:"in",extra:"flip",preferences:"paint"}[id];
        if(action)this.uniform.act(action);
        return;
      }
      if(this.modal==="card"&&id==="extra")return this.act("shirt-view");
      if(this.modal==="venues"){
        if(shoulders.includes(id))this.act("venue-step:"+sign);
        if(id==="extra")this.act("tour");
        if(id==="start")this.act(this.gmGame?"close":"host-here");
        return;
      }
      if(this.modal==="rotation"){
        if(id==="start")this.resume();
        if(id==="extra")this.act("rot-best");
        if(id==="preferences")this.act("rot-confirm");
        if(shoulders.includes(id)&&(this.match.cfg.players===2||this.match.cfg.broadcast==="watch"))this.act("rot-team:"+(1-this.subState.team));
        return;
      }
      if(this.modal==="pause"){
        if(id==="lb"||id==="rb"){this.act("rotation");return}
        if(id==="start")this.resume();
        if(id==="extra")this.act("stats");
        if(id==="preferences")this.prefs();
      }else if(this.modal==="results"&&["lb","rb"].includes(id)){
        const order=["box","chart","runs",...(this.match.rotations?["changes"]:[])];
        this.act("result:"+order[wrap(order.indexOf(this.resultTab)+sign,order.length)]);
      }else if(id==="start")this.command("accept");
      return;
    }
    if(this.page==="gm"&&!this.manager.querySelector("dialog[open]")){
      const pick=el("screen-start").classList.contains("active");
      if(id==="lb"||id==="rb"){
        const tabs=[...this.manager.querySelectorAll(pick?"[data-conf]":"[data-tab]")];
        const tab=tabs[wrap(tabs.findIndex(t=>t.classList.contains("active"))+sign,tabs.length)];
        tab.click();
        (pick?el("team-picker").querySelector(".selected"):tab).focus();
        return;
      }
      if(id==="start"){
        const action=pick?el("btn-start-game"):el("tab-dashboard").classList.contains("active")?el("btn-play-match"):null;
        if(action&&!action.disabled){action.focus();return}
      }
    }
    if(this.page==="db"){
      if(id==="extra")return this.act("db-compare");
      if(shoulders.includes(id)&&this.dbList.length)return this.selectRecord(wrap(this.dbIndex+sign*(id==="lt"||id==="rt"?10:1),this.dbList.length),true);
    }
    if(id==="preferences"&&["home","setup","practice","db","career"].includes(this.page))return this.prefs();
    if(this.page==="career")return this.pro.shortcut(id,sign);
    if(id==="start"){
      if(this.page==="setup")return this.act(this.cfg.rosterFirst?"tip-live":"tip");
      if(this.page==="lineup")return this.act("apply-lineup");
      return this.command("accept");
    }
    if(this.page==="home"){
      if(id==="extra")this.act("featured");
      else if(id==="lb"||id==="rb")this.changeMode(sign);
      else if(id==="lt"||id==="rt")this.act(sign<0?"prev-star":"next-star");
    }else if(this.page==="setup"&&!this.gmGame){
      if(id==="extra")this.act("random");
      else if(shoulders.includes(id))this.changeTeam(+(id==="lt"||id==="rt"),sign);
    }else if(["practice","studio"].includes(this.page)){
      if(id==="lb"||id==="rb")this.act(sign<0?"kit-prev":"kit-next");
      else if(this.page==="studio"){
        if(id==="lt"||id==="rt")this.act("role:"+wrap(this.look.role+sign,10));
        else if(id==="extra")this.toggleSpin();
      }
    }
  }
  command(id){
    if(id==="device"){
      document.body.classList.toggle("pad-active",this.input.padActive);
      this.toast(this.input.padActive?"手柄已连接":"手柄已断开");
      if(["home","setup","practice"].includes(this.page)&&!this.modal)this.redraw(true);
      if(this.match&&!this.replay&&!this.films.showing)this.hud?.refresh();
      return;
    }
    if(this.busy)return;
    if(id==="full")return this.fullscreen();
    if(id==="pad-menu"){
      if(this.hasIntro())return this.skipIntro();
      id="pause";
    }
    if(this.input.mode==="game")return this.act(id);
    if(["lb","rb","lt","rt","extra","preferences","start"].includes(id))return this.special(id);
    if(this.replay)return this.replayAction(id);
    if(id==="back")return this.back();
    const accept=id==="accept",sign=["up","left"].includes(id)?-1:1;
    const b=document.activeElement;
    if(!this.modal&&this.page==="home"){
      if(accept){
        if(b.closest?.(".tools,.featured,.resume-save"))return b.click();
        this.audio.start();this.audio.emit("open");return this.act(menu.modes[this.sel]);
      }
      if(id==="up"&&b.matches?.(".mode")&&this.front.querySelector(".resume-save")&&this.sel===0){
        this.front.querySelector(".resume-save").focus();return;
      }
      if(b.matches?.(".resume-save")&&id==="down")return this.front.querySelector(".mode.active").focus();
      const vertical=id==="up"||id==="down";
      if(!vertical||!b.closest?.(".tools,.featured"))return this.changeMode(sign);
    }
    if(this.modal==="venues"&&accept&&b.matches?.(".venue-item.current"))return this.act(this.gmGame?"close":"host-here");
    if(this.tour){
      if(accept)return this.act("tour-spin");
      if(id==="left"||id==="right")this.tour.orbit(sign*.08,0,0);
      else this.tour.orbit(0,sign*.093,0);
      return;
    }
    if(!this.modal&&this.page==="studio"&&!accept){
      if(id==="left"||id==="right")this.studio.turn+=sign*.25;
      else this.studio.zoom=clamp(this.studio.zoom-sign*.1);
      return;
    }
    if(this.page==="db"&&!this.modal&&this.dbList.length){
      const inList=b.matches?.(".athlete-row")||!this.front.contains(b);
      if(inList&&["up","down"].includes(id))return this.selectRecord(wrap(this.dbIndex+sign,this.dbList.length),true);
      if(inList&&accept)return this.card(this.dbList[this.dbIndex]);
      if(inList&&id==="right"){el("db-focus").querySelector("button")?.focus();return}
      if(id==="left"&&el("db-focus").contains(b))return this.selectRecord(this.dbIndex,true);
    }
    const parent=this.modal?this.overlay:this.page==="gm"?(this.manager.querySelector("dialog[open]")||this.manager):this.front;
    if(this.page==="gm"&&!this.modal&&parent===this.manager&&!parent.contains(b)){
      const initial=el("screen-start").classList.contains("active")?el("team-picker").querySelector(".selected"):this.manager.querySelector(".nav-tab.active");
      if(initial){initial.focus();return}
    }
    if(accept){
      if(visible(b)&&b.matches("button,.team-card"))return b.click();
      const button=parent.querySelector(".go:not(:disabled)")||parent.querySelector("[data-do=close],.btn-primary:not(:disabled),button:not(:disabled)");
      if(button)button.click();return;
    }
    // Directional navigation for keyboard and standard gamepads.
    const candidates=[...parent.querySelectorAll("button,.team-card")].filter(visible);
    const first=parent.querySelector(".go:not(:disabled)")||candidates[0];
    if(!candidates.includes(b)){first?.focus();return}
    const here=b.getBoundingClientRect(),x=here.x+here.width/2,y=here.y+here.height/2;
    let next,score=Infinity;
    for(const item of candidates){
      if(item===b)continue;
      const r=item.getBoundingClientRect(),dx=r.x+r.width/2-x,dy=r.y+r.height/2-y;
      const horiz=id==="left"||id==="right",primary=sign*(horiz?dx:dy),other=Math.abs(horiz?dy:dx);
      if(primary<4)continue;
      const s=primary+other*1.9+other*other/primary*.28;
      if(s<score){score=s;next=item}
    }
    next?.focus();
  }
  beginDesk(){
    const gm=this.gmGame,clubs=this.sides.map(id=>CLUB[id]);
    const players=this.sides.map(id=>this.roster(id));
    const selected=this.sides.map(id=>this.starting(id).map(p=>p.id));
    if(selected.some(s=>s.length!==5))return this.toast("健康人数不足，请先补充阵容。");
    this.focusPlayer=0;this.sheet=-1;this.gmApplied=false;this.gmError="";
    this.desk=new CoachGame({clubs,rosters:players,starters:selected,level:this.cfg.level,home:gm&&!gm.userHome?1:0});
    this.showPage("coach");
  }
  leaveDesk(){
    this.hideModal();this.desk=null;
    if(this.gmGame)this.gm();
    else this.showPage("setup");
  }
  coachCommand(id,v){
    const m=this.desk;
    switch(id){
      case "end-desk":this.leaveDesk();return;
      case "coach-feed":return this.showModal("feed",coachFeed(this));
      case "coach-stats":this.sheet=this.sheet<0?0:-1;break;
      case "sheet":this.sheet=+v;break;
      case "seat":this.focusPlayer=+v;break;
      case "focus":{
        const p=m.active[0][this.focusPlayer];
        m.prefer=m.prefer===p?null:p;break;
      }
      case "rotate":case "restore":m.rotate(0,id==="restore");break;
      case "swap":return this.showModal("bench",bench(this));
      case "sub":m.sub(0,this.focusPlayer,m.bench(0)[+v]);this.hideModal();break;
      case "offense":m.attacks[0]=v;break;
      case "defense":m.guards[0]=v;break;
      case "advance":{
        if(m.done)return;
        m.advance(v);
        if(m.done){
          this.sheet=0;
          this.applyScore(m.score,"执教",m.recap());
          this.audio.emit("final");
        }else if(m.log.at(-1).pts)this.audio.emit("score");
        break;
      }
    }
    this.redraw(true);
  }
  act(raw){
    const [id,x,y]=raw.split(":");
    if(id==="films"||id.startsWith("film-"))return this.films.run(id,x);
    if(id==="career"||id.startsWith("pro-"))return this.pro.act(id,x);
    if(id==="gpu"&&platform&&["fast","auto"].includes(x)){
      this.gpuMode=x;window.chrome.webview.postMessage("gpu-"+x);this.prefs();return;
    }
    if(id==="shirt-view"&&this.modal==="card")return this.uniform=new UniformRoom(this,this.cardPlayer);
    if(id.startsWith("shirt-"))return this.uniform?.act(id.slice(6));
    if(id.startsWith("rot-"))return benchAction(this,id,x);
    if(id==="direct"||id.startsWith("director-"))return this.director?.handle(id,x,y);
    if(optionIds.includes(id))return this.options(id,x);
    if(this.desk&&!["back","close","full"].includes(id))return this.coachCommand(id,x);
    switch(id){
      case "launch":this.audio.emit("open");return this.act(menu.modes[this.sel]);
      case "set-cover":this.setCover();break;
      case "spot":this.spot=+x;this.redraw(true);break;
      case "continue-save":{
        try{
          const save=window.DynastySave.getSlot(0);
          const state=window.DynastySave.importJson(JSON.stringify(save));
          this.sel=1;this.showPage("gm");system.loadGameState(state);
        }catch{this.home();this.toast("无法读取自动档，请在王朝经理中选择其他存档。")}
        break;
      }
      case "quick":this.sel=0;this.quick();break;
      case "gm":this.sel=1;this.gm(true);break;
      case "scout-rotate":this.hideModal();this.rotation(system.engine);break;
      case "book":
        if(this.page==="gm"&&system.engine)this.showModal("book",seasonBook(this,system.engine,x,+y),raw);
        break;
      case "rosters":this.sel=2;this.showPage("db");break;
      case "db-group":
        this.dbGroup=x;
        for(const btn of this.front.querySelectorAll(".db-tags button"))btn.setAttribute("aria-pressed",btn.dataset.do===raw);
        this.populate();break;
      case "db-reset":this.dbClub="all";this.dbGroup="all";this.query="";this.redraw();break;
      case "db-compare":case "db-flip":this.toggleCompare(id==="db-flip");break;
      case "practice":this.sel=3;this.showPage("practice");break;
      case "back":this.back();break;
      case "close":this.close();break;
      case "settings":this.prefs();break;
      case "help":this.showModal("help",menu.guide(this));break;
      case "full":this.fullscreen();break;
      case "quit":if(platform)window.chrome.webview.postMessage("quit");break;
      case "sound":
        if(this.cfg.volume>0){this.lastVolume=this.cfg.volume;this.cfg.volume=0}
        else this.cfg.volume=this.lastVolume||.53;
        this.audio.start();this.audio.volume(this.cfg.volume);this.audio.emit("tick");
        this.saveSettings();this.redraw(true);break;
      case "prev-star":case "next-star":
        this.spot=wrap(this.spot+(id==="prev-star"?-1:1),this.gallery.length);this.redraw(true);break;
      case "featured":this.card(this.gallery[this.spot]);break;
      case "card":{
        const p=directory.find(q=>String(q.espn)===x);
        if(this.page==="db"){
          const i=this.dbList.indexOf(p);
          if(i>=0)this.selectRecord(i);
          if(this.compareId&&document.activeElement?.matches?.(".athlete-row"))break;
        }
        this.card(p);break;
      }
      case "athlete":{
        const teamId=this.sides[+x];this.card({...this.starting(teamId)[+y],teamId});break;
      }
      case "venues":this.venues();break;
      case "venue":this.venues(x);break;
      case "venue-step":this.venues(CLUBS[wrap(CLUB[this.venueId].index+Number(x),CLUBS.length)].id);break;
      case "host-here":this.hostHere();break;
      case "tour":if(this.modal==="venues")this.load3D("tour");break;
      case "view":if(this.tour){this.tour.select(+x);this.redraw(true)}break;
      case "tour-hud":if(this.tour){this.tour.clean=!this.tour.clean;this.redraw(true)}break;
      case "tour-spin":if(this.tour){this.tour.auto=!this.tour.auto;this.redraw(true)}break;
      case "zoom-tour":if(this.tour)this.tour.orbit(0,0,+x*.21);break;
      case "swap-teams":if(!this.gmGame){this.sides.reverse();this.redraw(true)}break;
      case "random":{
        const i=Math.floor(Math.random()*CLUBS.length),j=wrap(i+1+Math.floor(Math.random()*(CLUBS.length-1)),CLUBS.length);
        this.sides=[CLUBS[i].id,CLUBS[j].id];this.redraw(true);break;
      }
      case "team-prev":case "team-next":this.changeTeam(+x,id==="team-prev"?-1:1);break;
      case "choose":this.showModal("teams",menu.teamSelect(this,+x),"team:"+x+":"+this.sides[+x]);break;
      case "team":
        if(this.gmGame||!CLUB[y]||this.sides[1-x]===y)break;
        this.sides[+x]=y;this.hideModal();this.redraw(true);break;
      case "playstyle":
        this.setup.versus=x==="1";this.setup.coach=x==="2";this.setup.watch=x==="3";this.redraw(true);break;
      case "size":case "period":case "versus":case "to":
        if(id==="size"&&x!=="5")this.setup.coach=false;
        this.setup[id==="size"?"n":id]=id==="versus"?x==="1":+x;this.redraw(true);break;
      case "lineup":this.openEdit(+x);break;
      case "pick-player":this.pick(+x);break;
      case "choose-slot":this.editing.slot=+x;this.redraw(true);break;
      case "auto-lineup":
        this.editing.selected=starters(this.editing.roster,[],this.editing.n).map(p=>p.id);
        this.editing.slot=0;this.redraw(true);break;
      case "apply-lineup":this.closeEdit(true);break;
      case "skip-intro":if(this.hasIntro())this.skipIntro();break;
      case "tip-live":this.load3D("board");break;
      case "tip-desk":if(this.setup.coach&&this.setup.n===5)this.beginDesk();break;
      case "tip":this.load3D("game");break;
      case "again":if(this.match?.cfg.career)return this.exitMatch();this.load3D(this.match?.cfg.challenge?"challenge":this.match?.cfg.rosterSheets?"board":"game");break;
      case "drill":case "challenge":this.load3D(id);break;
      case "rotation":openRotation(this,+x||0);break;
      case "toggle-shirts":
        if(this.match?.cfg.career){
          this.hud.hidePro=!this.hud.hidePro;this.hud.update();
        }else if(this.match?.cfg.rosterSheets&&this.view.diagram){
          this.cfg.shirts=!this.cfg.shirts;this.view.diagram.shirts=this.cfg.shirts;
          this.saveSettings();this.hud.update();
          this.toast(this.cfg.shirts?"战术标记　/　背名球衣":"战术标记　/　号码圆牌");
        }else if(this.match&&!this.match.cfg.practice){
          this.cfg.rosterInfo=!this.cfg.rosterInfo;this.saveSettings();this.hud.band();
          this.toast(this.cfg.rosterInfo?"首发资料　/　显示":"首发资料　/　隐藏");
        }
        break;
      case "names":cycleNames(this);break;
      case "pause":this.pause();break;
      case "resume":this.resume();break;
      case "camera":this.changeCamera();break;
      case "baseline":this.changeCamera(true);break;
      case "top-play":this.startPlay(x);break;
      case "replay":this.startReplay();break;
      case "stop-replay":this.stopReplay();break;
      case "playback":this.replayAction(x,y);break;
      case "goal-film":this.startReplay(null,+x);break;
      case "splits":
        this.shotFocus=this.match.squads[+x][+y];this.resultTab="chart";
        this.showModal("results",results(this),"result:chart");break;
      case "stats":case "result":this.shotFocus=null;this.resultTab=x||"box";this.showModal("results",results(this),raw);break;
      case "leave":
        if(this.match.cfg.practice)this.exitMatch();
        else this.showModal("leave",leavePrompt(this),"pause");
        break;
      case "confirm-leave":this.exitMatch();break;
      case "kit-prev":case "kit-next":case "kit":
        this.look.team=id==="kit"?+x:wrap(this.look.team+(id==="kit-prev"?-1:1),CLUBS.length);
        if(this.studio)this.updateLook();else this.redraw(true);break;
      case "studio":this.load3D("studio");break;
      case "role":this.look.role=+x;this.updateLook();break;
      case "zoom":this.studio.zoom=+x;break;
      case "spin":this.toggleSpin();break;
    }
  }
  toggleSpin(){
    const s=this.studio,angle=this.studioTime*.39;
    s.turn+=s.spin?angle:-angle;s.spin=!s.spin;this.redraw();
  }
  updateLook(){
    this.studio.refresh({club:CLUBS[this.look.team],role:this.look.role});this.redraw(true);
  }
  changeCamera(toggle=false){
    if(this.director)this.director.auto=false;
    if(this.cfg.camera!=="baseline")this.prevCamera=this.cfg.camera;
    const pos=menu.cameras.findIndex(([k])=>k===this.cfg.camera);
    const preset=toggle?(this.cfg.camera==="baseline"?this.prevCamera||"default":"baseline"):null;
    const [key,name]=menu.cameras.find(([id])=>id===preset)||menu.cameras[(pos+1)%menu.cameras.length];
    this.cfg.camera=this.view.settings.camera=key;
    this.saveSettings();this.toast(key==="baseline"?"底线镜头　·　进攻方向朝上":name+"镜头");
  }
  renderOptions(){
    return {camera:this.director?.auto?"default":this.cfg.camera,quality:this.cfg.quality,shirts:this.cfg.shirts,arena:this.match.cfg.practice?"gym":this.cfg.arena};
  }
  async load3D(kind){
    if(this.busy)return;
    const career=kind==="career"&&this.pro.data?fixture(this.pro.data):null;
    if(kind==="career"&&!career)return;
    const tour=kind==="tour",challenge=kind==="challenge",practice=kind==="drill"||challenge,studio=kind==="studio";
    if((kind==="game"||kind==="board")&&this.sides.some(id=>this.starting(id).length<this.setup.n))
      return this.toast("阵容不完整，请补充健康球员。");
    this.busy=true;
    this.showModal("loading",`<div class="loading-game"><img src="assets/mark.svg" alt=""><div><strong>COURTLINE <em>27</em></strong><span>正在准备${studio?"展示间":practice?"训练馆":"球场"}…</span></div></div>`);
    this.audio.start();this.audio.emit("open");this.input.set("menus");
    await stepFrame();await stepFrame();
    try{
      await Promise.all([tour?null:warmSurfaces(),prepareMarks(),document.fonts.load("150px Anton","JĆČĢŅ").catch(()=>[])]);
      if(career){this.pro.detach();this.clearPlay();document.body.dataset.page="court"}
      el("stage").hidden=false;
      this.view??=new CourtView(el("court"));
      if(tour){
        const home=CLUB[this.venueId],away=CLUB[this.sides[this.sides[1]===this.venueId?0:1]];
        this.tour=new ArenaTour(this.view,home,away,this.cfg.quality);
        this.showPage("tour");
      }else if(studio){
        this.studioTime=0;document.body.dataset.page="studio";
        this.studio=new Studio(this.view,{club:CLUBS[this.look.team],role:this.look.role,zoom:0});
        this.showPage("studio");
      }else{
        this.gmError="";this.gmApplied=false;
        const clubs=career?[CLUB[career.team],CLUB[career.opponent]]:practice?[CLUBS[this.look.team],CLUBS[(this.look.team+1)%CLUBS.length]]:this.sides.map(id=>this.strength(id));
        const n=career?5:practice?1:this.setup.n;
        const rosterSheets=kind==="board"?this.sides.map((id,t)=>matchRoster(clubs[t],
          this.starting(id),this.roster(id),window.NBA_SNAPSHOT.details)):null;
        const broadcast=practice||career?"":this.setup.watch?"watch":n===5&&this.setup.coach?"coach":"";
        const m=this.match=new Match({clubs,n,rosterSheets,broadcast,jumpBall:this.cfg.jumpBall,...(career?{career,seed:career.seed}:{}),liveBench:!practice&&n>=3,period:career?.period||this.setup.period,periods:4,to:practice||n===5?0:this.setup.to,
          players:career?1:broadcast?0:!practice&&this.setup.versus?2:1,difficulty:this.cfg.level,practice,challenge,
          assist:this.cfg.assist,homeSide:career?+!career.home:this.gmGame&&!this.gmGame.userHome?1:0});
        if((kind==="game"||kind==="board")&&this.cfg.rosterFirst!==(kind==="board")){
          this.cfg.rosterFirst=kind==="board";this.saveSettings();
        }
        this.director=new Director(this,m);
        this.view.prepare(m,this.renderOptions());
        this.showPage("court");this.ready=practice?(challenge?1.25:.55):(this.cfg.opening?2.15:.34);this.personalBest=false;
        this.tape=new MatchTape(m);this.highlights=new Highlights();this.frames=[snap(m)];this.resultTab="box";this.shotFocus=null;
        this.hud=new MatchHud(this);
        this.resume();
        this.audio.emit("start");
      }
      this.last=0;
    }catch(error){
      console.error(error);this.clearPlay();if(career)this.pro.open();else this.showPage(studio||practice?"practice":"setup");
      this.showModal("error",`<div class="modal-box prompt"><h2>无法初始化 3D 画面</h2><p>请使用支持 WebGL 2 的浏览器或开启显卡加速。王朝模拟和球员档案仍可使用。</p>
        <p class="fine">${esc(error.message)}</p>${go("close","返回")}</div>`);
    }finally{this.busy=false}
  }
  async screenFilm(tape,meta){
    try{
      const m=tape.stage();
      await Promise.all([warmSurfaces(),prepareMarks(),document.fonts.ready]);
      this.clearPlay();this.gmGame=null;
      el("stage").hidden=false;document.body.dataset.page="court";
      this.view??=new CourtView(el("court"));
      this.match=m;this.tape=tape;this.films.current=meta;
      this.director=new Director(this,m);
      this.view.prepare(m,{...this.renderOptions(),arena:meta.arena});
      this.showPage("court");this.ready=0;this.paused=true;
      this.startReplay();
      this.replay.seek(0);
      const loop=meta.loop,r=this.replay;
      if(loop&&Number.isInteger(loop.inPoint)&&Number.isInteger(loop.outPoint)&&loop.inPoint>=0&&loop.inPoint<loop.outPoint&&loop.outPoint<=r.end){
        r.inPoint=loop.inPoint;r.outPoint=loop.outPoint;r.repeat=!!loop.repeat;
        if(r.repeat)r.seek(r.inPoint);
        showRange(r);
      }
      r.playing=true;this.tick(0);
    }catch(e){
      this.films.current=null;this.home();throw e;
    }
  }
  clearPlay(){
    document.body.classList.remove("lineup-band","reviewing");
    this.input.set("menus");this.audio.bed(false);
    if(this.match||this.studio||this.tour)this.view?.clear();
    this.tour=null;
    this.match=this.hud=this.studio=this.replay=null;
    this.paused=false;this.frames=[];this.director=null;this.tape=null;this.highlights=null;el("hud").replaceChildren();
  }
  exitMatch(){
    if(this.match.cfg.career)return this.pro.open();
    const practice=this.match.cfg.practice;
    this.clearPlay();
    if(practice)this.showPage("practice");
    else if(this.gmGame)this.gm();
    else this.showPage("setup");
  }
  pause(){
    if(!this.match||this.busy)return;
    if(this.replay)return this.stopReplay();
    this.input.set("menus");this.paused=true;this.audio.bed(false);
    const done=this.match.phase==="final";
    this.showModal(done?"results":"pause",done?results(this):paused(this),done?"confirm-leave":"resume");
  }
  resume(){
    if(this.match.phase==="final")return;
    this.hideModal();this.paused=false;
    this.input.set("game",this.match.cfg.players);
    this.audio.bed(!this.match.cfg.practice);this.acc=0;this.last=0;
  }
  startPlay(x){
    const q=x==null?this.highlights?.list.at(-1):this.highlights?.byId(+x);
    if(!q)return this.toast("投进第一记运动战进球后即可查看精彩回放");
    this.startReplay(q);
  }
  startReplay(clip=null,goal=null){
    const frames=clip?.frames||this.tape||this.frames;
    if(frames.length<4){this.toast("比赛开始后即可回放");return}
    const prev=this.replay;
    const wasPaused=prev?.wasPaused??this.paused,fromStats=prev?.fromStats??(this.modal==="results");
    const position=prev?.position??this.overlay.querySelector(".result-scroll")?.scrollTop??0;
    this.hideModal();this.paused=true;this.audio.bed(false);
    const r=this.replay=new Replay(frames,wasPaused,fromStats);
    r.position=position;
    if(goal!=null){r.jump("goal",goal);r.playing=true;r.goal=goal}
    if(clip){
      r.clip=clip;r.index=this.highlights.list.indexOf(clip);
      r.camera=clip.board?1:4;
    }
    this.input.set("menus");this.view.first=true;
    el("hud").innerHTML=replayHud(this);showRange(r);
    document.body.classList.add("reviewing");
    if(this.hud?.withBand)this.view.resize();
  }
  orbit(yaw,tilt,range){
    if(!this.replay)return;
    this.replay.inspect(yaw,tilt,range);this.replayAction("refresh");
  }
  replayAction(key,value){
    const r=this.replay;if(!r)return;
    if(key==="back")return this.stopReplay();
    if(r.timeline){
      if(["in","out","repeat","clear"].includes(key)&&!r.mark(key))
        return this.toast(key==="in"?"起点需要早于录像末尾":"终点需要晚于起点");
      r.jump(key,value);
    }
    if(r.clip&&(key==="next"||key==="previous")){
      const clips=this.highlights.list;
      this.startReplay(clips[wrap(r.index+(key==="next"?1:-1),clips.length)]);
      return;
    }
    if(key==="accept")r.toggle();
    if(key==="left"||key==="right")r.seek(r.at+(key==="left"?-1:1)*(r.playing?24:1));
    if(key==="seek")r.seek(value);
    if(key==="up"||key==="down")r.changeSpeed(key==="up"?1:-1);
    if(key==="clean"){
      r.clean=!r.clean;
      el("hud").querySelector(".replay-hud").classList.toggle("clean",r.clean);
      return;
    }
    const adjust={"pan-left":[-.11,0,0],"pan-right":[.11,0,0],"tilt-up":[0,.065,0],"tilt-down":[0,-.065,0],
      "zoom-in":[0,0,-.105],"zoom-out":[0,0,.105]};
    if(adjust[key])r.inspect(...adjust[key]);
    if(key==="camera")r.camera=(r.camera+1)%(r.clip&&!r.clip.board?5:4);
    showRange(r);
    el("replay-toggle").textContent=r.playing?"暂停":"播放";
    el("replay-rate").textContent=r.speed+"×";
    el("replay-camera").textContent=["环绕","转播","底线","自由","特写"][r.camera];
    this.view.first=r.dirty=true;
  }
  stopReplay(){
    if(!this.replay)return;
    if(this.films.current){
      const slot=this.films.current.slot;this.films.current=null;
      this.home();this.films.show(false,slot);return;
    }
    const {wasPaused,fromStats,position,clip}=this.replay;this.replay=null;this.tape?.forget();
    document.body.classList.remove("reviewing");
    if(this.hud?.withBand)this.view.resize();
    this.view.first=true;this.view.render(this.match,.01);
    this.hud.refresh();this.hud.update();
    if(fromStats){
      this.showModal("results",results(this),clip?(this.resultTab==="runs"?"top-play:"+clip.id:"top-play"):"replay");
      const scroll=this.overlay.querySelector(".result-scroll");if(scroll)scroll.scrollTop=position;
    }
    else if(wasPaused)this.pause();else this.resume();
  }
  applyScore(score,source,recap=null){
    if(this.gmApplied)return;
    this.gmApplied=true;
    if(this.gmGame){
      const {game,engine,userHome}=this.gmGame;
      try{
        const h=userHome?0:1;
        engine.finishGame(game.key,score[h],score[1-h],source,recap);
        system.renderAll();
      }catch(err){this.gmError=err.message;this.toast(err.message);console.error(err)}
    }else{
      this.record.games++;if(score[0]>score[1])this.record.wins++;
      if(!write("record",this.record))this.notifyStorage();
    }
  }
  finish(){
    const c=this.match.cfg,guest=this.director.spectated;
    if(c.career)this.pro.finish(this.match);
    else if(!c.practice&&(!guest||this.gmGame)){
      const source=c.broadcast==="watch"?"观赛":c.broadcast==="coach"?"临场执教":c.rosterSheets?"实名对局":"实战";
      this.applyScore(this.match.score,source,this.gmGame?gameRecap(this.match):null);
    }
    if(this.match.cfg.challenge&&this.match.score[0]>this.bestThree){
      this.personalBest=true;this.bestThree=this.match.score[0];
      if(!write("best-three",this.bestThree))this.notifyStorage();
    }
    this.pause();
  }
  tick(dt){
    const m=this.match;
    if(this.replay){
      const r=this.replay;
      if(!r.playing&&!r.dirty)return;
      const before=r.at;
      if(r.step(dt)){
        if(!r.timeline)return this.stopReplay();
        r.playing=false;el("replay-toggle").textContent="播放";
      }
      if(r.at<before)this.view.first=true;
      const frame=r.frame;
      this.view.render(frame,dt,r);
      el("replay-slider").value=Math.round(r.at);
      if(r.timeline){
        const stamp=videoTime(r.seconds),node=el("replay-time");
        const text=stamp+" / "+videoTime(r.end*DT);
        if(node.textContent!==text)node.textContent=text;
        const live=frame.cfg.practice?"得分 "+frame.score[0]:frame.cfg.clubs[0].id+"   "+frame.score.join(" – ")+"   "+frame.cfg.clubs[1].id;
        const period=frame.label+(frame.timed?"   "+videoTime(Math.ceil(frame.time-1e-7)):"");
        const status=period+"　"+live;
        if(el("replay-status").textContent!==status)el("replay-status").textContent=status;
        if(r.marker!==frame.label){
          r.marker=frame.label;
          el("replay-steps").querySelectorAll("[data-label]").forEach(q=>q.classList.toggle("at",q.dataset.label===r.marker));
        }
      }else el("replay-time").textContent=r.seconds.toFixed(2)+" s";
      r.dirty=false;
      return;
    }
    if(this.paused)return;
    this.ready=Math.max(0,this.ready-dt);
    const speed=m.lock?.sidelined?4:m.cfg.broadcast?this.director.rate:1;
    if(!this.ready)this.acc+=dt*speed;
    while(this.acc>=DT&&m.phase!=="final"){
      this.acc-=DT;
      this.tape.advance(m,m.cfg.players?courtCommands(this.input.read(),this.cfg.camera,m.poss):undefined);
      this.frames.push(snap(m));if(this.frames.length>REPLAY_FRAMES)this.frames.shift();
      this.highlights.update(m,this.frames);
      for(const event of m.drain()){
        if(speed<=2||event.type==="score"||event.type==="period")this.audio.emit(event);
        if(event.type==="score"&&!m.cfg.practice)this.audio.emit("cheer");
        this.hud.event(event);
      }
    }
    const n=this.frames.length;
    // Render between the last two fixed ticks on high-refresh monitors.
    const renderFrame=n>1&&m.phase!=="final"&&this.frames[n-2].phase===m.phase&&
      this.frames[n-2].lineupVersion===m.lineupVersion?
      sample(this.frames,n-2+clamp(this.acc/DT)):m;
    this.view.opening=this.ready&&this.cfg.opening&&!m.cfg.practice&&!matchMedia("(prefers-reduced-motion: reduce)").matches?
      clamp((this.ready-.19)/1.9):0;
    this.director.track(m);
    this.view.chalk?.draw(m,!this.ready&&displayRoutes(this,m));
    this.view.render(renderFrame,Math.min(dt*speed,.2));
    this.hud.update();
    if(m.phase==="final")this.finish();
  }
  loop(time){
    requestAnimationFrame(t=>this.loop(t));
    // Avoid redundant GPU work on 165/240 Hz screens without changing fixed-step timing.
    if(this.last&&time<(this.nextDraw||0)-.5)return;
    const limit=!this.match||this.cfg.frameCap===60?60:120;
    this.nextDraw=Math.max(time,(this.nextDraw||0)+1000/limit);
    const dt=this.last?clamp((time-this.last)/1000,0,.24):DT;
    this.last=time;
    if(this.busy)return;
    this.input.poll();
    if(this.match)this.tick(dt);
    else if(this.tour)this.tour.draw(dt);
    else if(this.studio){this.studioTime+=dt;this.studio.draw(this.studioTime)}
    if(this.cfg.performance||this.meter.last!==null)this.meter.update(this,performance.now());
  }
}
const game=window.Courtline=new Game();
game.init();
