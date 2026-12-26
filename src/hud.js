import {label as playerLabel} from "./league.js";
import {guideText} from "./guide.js";
import {shortSkills} from "./scouting.js";
import {shortName,leagueName} from "./players.js";
import {mayJump,launch,release as tossRelease,tap} from "./jump-ball.js";
import {proStats,role,proHints,updatePro} from "./pro-hud.js";
import {dockSide,freeLane} from "./hud-layout.js";
import {collectorShirt} from "./records.js";
import {boxPlayers} from "./rotation.js";
import {penalty,courtRules} from "./whistle.js";
import {minutes} from "./bench-ui.js";
import {clamp} from "./clubs.js";
import {crest} from "./crest.js";
import {faceoff,broadcastScore,shootingMeter,paintMeter,released,breakMenu} from "./broadcast-ui.js";
import {diagram,LENGTH} from "./court.js";
import {gameTime as timeLabel,shotTime} from "./timeboard.js";
import {videoTime} from "./tape.js";
import {DT,range,RACKS,RACK_SIZE,SHOTS} from "./simulation.js";
import {el,ico,click,go,hint,percent,colorVars,icon,esc} from "./kit.js";

const txt=(node,v)=>{if(node&&node.textContent!==String(v))node.textContent=v};
const container=()=>el("hud");
const attackHints=(touch,pad,practice)=>{
  if(touch)return "";
  const item=(k,g,s)=>hint(pad?g:k,s);
  return item("空格","X","按住投篮")+item("Shift","RT","加速")+item("K","B","变向")+
    (practice?item("Shift + 空格","RT + X","近框终结"):item("J","A","传球")+item("L","LB","挡拆"));
};
const defenseHints=(touch,pad)=>touch?"":hint(pad?"X":"空格","封盖")+hint(pad?"A":"J","切人")+
  hint(pad?"B":"K","抢断")+hint(pad?"LB":"L","跟防");

function scorebar(a){
  const m=a.match;
  if(m.cfg.challenge)return `<section class="practice-score contest-live">
    <div class="practice-legend"><b>3PT</b><span>三分挑战</span></div>
    <div class="rack"><span id="rack-name"></span><div>${Array.from({length:RACK_SIZE},(_,i)=>`<i id="spot-${i}">${i===RACK_SIZE-1?2:1}</i>`).join("")}</div></div>
    <div><span>得分</span><b id="rack-points"></b></div>
    <div><span>倒计时</span><b id="rack-time"></b></div></section>`;
  if(m.cfg.practice)return `<section class="practice-score">
    <div class="practice-legend"><b>FREE SHOOT</b><span>自由训练</span></div>
    <div><span>命中 / 出手</span><b id="shoot-count"></b></div>
    <div><span>命中率</span><b id="shoot-pct"></b></div>
    <div><span>连续命中</span><b id="shoot-streak">0</b></div>
  </section>`;
  return broadcastScore(a);
}

// Broadcast information is fixed to the frame, never to an avatar. It
// summarizes the selected lineup from which club strengths were derived.
function rosterBand(a,c){
 const row=t=>{
   const choice=a.starting(t.id);
   const names=choice.map(p=>shortName(playerLabel(p)));
   const team=choice.map((p,i)=>{
     const player=playerLabel(p),tag=names.indexOf(names[i])===names.lastIndexOf(names[i])?names[i]:player;
     const no=p.jersey===null||p.jersey===""||p.jersey===undefined?"—":String(p.jersey);
     const info=player+" · "+leagueName(p)+"  #"+no+
       (p.snapshotStats?"  /  "+p.snapshotStats.slice(0,3).join(" · ")+"  得分 / 篮板 / 助攻":"");
     return `<div class="band-name" title="${esc(info)}"><b>${esc(no)}</b><span>${esc(tag)}</span></div>`;
   }).join("");
   return `<div class="band-club" style="${colorVars(t)}"><div class="band-logo">${crest(t)}<b>${t.id}</b></div>${team}</div>`;
 };
 return `<aside class="team-guide" aria-label="首发资料" style="--starters:${c.n}"><div class="band-caption"><strong>首发资料</strong>
   <small>${a.gmGame?"DYNASTY":"LINEUPS"}</small></div><div class="band-sides">${c.clubs.map(row).join("")}</div></aside>`;
}

export class MatchHud {
  constructor(a){
    this.a=a;this.root=container();this.nodes=new Map();this.refresh();
  }
  node(id){let v=this.nodes.get(id);if(!v){v=el(id);this.nodes.set(id,v)}return v}
  band(){
    const present=!!this.ui.querySelector(".team-guide")&&this.a.cfg.rosterInfo;
    const state=document.body.classList.contains("lineup-band");
    this.withBand=present;
    this.ui.classList.toggle("with-roster",present);
    document.body.classList.toggle("lineup-band",present);
    if(present){this.left=false;this.ui.classList.remove("score-left")}
    if(state!==present){
      this.scoreSize=null;this.a.view.resize();
      if(this.a.paused)this.a.view.render(this.a.match,0);
    }
  }
  refresh(){
    const {a}=this,m=a.match,c=m.cfg;
    this.touch=c.players>0&&(a.cfg.touch==="on"||a.cfg.touch==="auto"&&a.input.touch);
    this.offense=attackHints(this.touch,a.input.padActive,c.practice);
    this.defense=defenseHints(this.touch,a.input.padActive);
    this.nodes.clear();this.kitId=null;this.schemeId=null;
    this.progress=undefined;this.poss=null;
    const live=!c.practice&&!c.rosterSheets&&!c.career;
    const meter=t=>`<div class="control-id who-${t}" id="control-${t}" hidden>
      <span class="number" id="number-${t}"></span><b id="pos-${t}"></b><i class="control-energy" id="energy-${t}"></i><span class="dir" id="dir-${t}">${t?"◀":"▶"}</span></div>
      ${shootingMeter(a,t)}`;
    this.released=null;this.pointsUntil=[-1,-1];
    this.root.innerHTML=`<div class="play-ui ${c.career?"pro-court":""} ${c.broadcast?"casting":""} ${c.rosterSheets?"roster-live":""} ${this.touch?"touch-screen":""}">
      <div class="in-game">
        <div class="situation"><b id="situation"></b><span id="location"></span></div>
        <div class="tools">${a.director.toolbar()}${c.career?ico("toggle-shirts","stats","个人数据 V"):c.rosterSheets?ico("toggle-shirts","shirt","背名球衣 / 号码圆牌 V"):live?ico("toggle-shirts","stats","首发资料 V"):""}${m.rotations?ico("rotation","swap","暂停换人 T"):""}${ico("camera","camera","镜头 C")}${ico("replay","replay","全场回放 R")}${ico("pause","pause","暂停 Esc")}</div>
      </div>
      ${c.n===5&&!c.practice?'<aside id="scheme" hidden></aside>':""}
      ${c.career?proStats(m):""}
      ${c.jumpBall?`<aside class="tip-hud" hidden id="tip-hud"><b id="tip-prompt"></b><div><i id="tip-window"></i><em id="tip-progress"></em></div></aside>`:""}
      ${c.rosterSheets?`<aside id="live-print" hidden></aside>`:""}
      <div class="event-box" id="event-box" hidden><b id="event-lead"></b><span id="event-sub"></span></div>
      ${!c.practice&&a.cfg.opening?faceoff(a):""}
      <div class="hud-banner" id="hud-banner" hidden><span id="banner-small"></span><strong id="banner-title"></strong></div>
      <div class="name-layer">${m.all.map(p=>`<div class="live-tag side-${p.team}" style="${colorVars(c.clubs[p.team])}" id="tag-${p.id}" hidden><span></span><b></b></div>`).join("")}</div>
      ${[0,1].slice(0,c.players).map(meter).join("")}
      <div class="live-hints" id="live-hints" ${!a.cfg.hints||this.touch?"hidden":""}></div>
      ${scorebar(a)}${live?rosterBand(a,c):""}
      ${!this.touch?"":`<div class="stick"><i></i></div><div class="buttons-pad">${[["shoot","投"],["pass","传"],["move","变向"],["screen","挡拆"],["sprint","加速"]].map(([k,txt])=>
        `<button data-pad="${k}" id="pad-${k}">${txt}</button>`).join("")}</div>`}
    </div>`;
    this.ui=this.root.querySelector(".play-ui");this.left=false;this.scoreSize=null;
    this.band();
    if(this.touch)a.input.touchZone(this.root);
    this.poss=-1;this.update(true);
  }
  event(e){
    const m=this.a.match;
    const club=m.cfg.clubs[e.team]?.id||"";
    const set=(title,sub="",quality="",duration=1.2)=>{
      const box=this.node("event-box");box.hidden=false;
      box.className="event-box "+quality;
      txt(this.node("event-lead"),title);txt(this.node("event-sub"),sub);
      this.until=m.elapsed+duration;
    };
    switch(e.type){
      case "tip":set(club+"　争到球权",e.player+" 拨给 "+e.receiver,"",1.55);break;
      case "move":if(e.human&&e.style!=="cross"&&this.a.cfg.hints)
        set(e.style==="behind"?"背后运球":"后撤步",e.style==="behind"?"换手突破":"拉开出手空间","",.61);break;
      case "gather":
        if(e.move==="euro"||e.move==="floater")set(e.move==="euro"?"欧洲步":"抛投",club+"　·　篮下终结","",.72);
        break;
      case "sub":set(club+(e.why==="foul-out"?"　六犯离场":"　换人"),e.in+" ↑　"+e.out+" ↓","",1.8);break;
      case "break":set(club+"　战术暂停","剩余 "+e.left+" 次　·　双方获得休息","",1.6);break;
      case "foul":set(e.bonus?"累计犯规罚球":e.reason||"投篮犯规",e.player+"　·　"+(e.attempts===1?"加罚 1 球":e.attempts?e.attempts+" 次罚球":"边线发球"),"red",1.9);break;
      case "line":set("罚球 "+e.current+" / "+e.total,club+"　·　"+e.player);break;
      case "shot":
        released(this,e);
        if(e.human){
          const timing=e.finish?"":(e.error<0?"早 ":"晚 ")+Math.round(Math.abs(e.error)*1000)+" ms　·　";
          const cover=e.free?"罚球":e.pressure<.10?"大空位":"干扰 "+Math.round(e.pressure*100)+"%";
          set(e.kind,`${timing}${e.distance.toFixed(1)} m　·　${cover}`,e.perfect?"green":"",1.7);
        }
        break;
      case "score":
        if(!m.cfg.practice){
          const add=this.node("score-add-"+e.team);
          add.hidden=false;txt(add,"+"+e.points);
          this.pointsUntil[e.team]=m.elapsed+1.04;
        }
        if(m.cfg.challenge){set(e.points===2?"双倍球　+2":"命中　+1",RACKS[m.rack][2],"green",.65);break}
        set(`${club}　${e.player}　+${e.points}`,(e.free?"罚球命中":e.dunk?"暴扣":e.great?"完美出手":e.points===3?"三分命中":"进球")+
          (e.assist?"　·　"+e.assist+"助攻":m.run[e.team]>=6&&!m.cfg.practice?"　·　连得 "+m.run[e.team]+" 分":""),"green",1.58);break;
      case "bobble":set("接球脱手",e.player+"　·　争抢球权");break;
      case "turnover":set(e.reason,club+"　交换球权","red");break;
      case "block":set("封盖",club+"　·　"+e.player,"green");break;
      case "steal":set("抢断",club+"　·　"+e.player,"green");break;
      case "screen":set("挡拆",e.player+"上提掩护");break;
      case "fake":set("投篮假动作","按住投篮，进入绿区松开");break;
      case "rebound":if(!m.cfg.practice)set(e.offensive?"进攻篮板":"防守篮板",club+"　·　"+e.player+(e.timed?"　起跳时机极佳":""),e.timed?"green":"");break;
      case "period":case "start":this.node("event-box").hidden=true;break;
    }
  }
  update(skipProject=false){
    const {a}=this,m=a.match,c=m.cfg,v=a.view;
    const get=id=>this.node(id);
    const player=m.units[0];
    if(c.rosterSheets){
      const t=m.owner?.team??m.poss,subject=m.owner||m.units[t],art=get("live-print");
      art.hidden=!a.cfg.shirts||a.cfg.labels==="off"||a.ready>0||m.phase==="period"||
        (a.cfg.labels==="team"&&t>=Math.max(1,c.players))||(a.cfg.labels==="active"&&c.players&&!m.units.slice(0,c.players).includes(subject));
      if(subject.uid!==this.kitId){
        this.kitId=subject.uid;
        art.innerHTML=collectorShirt(subject,c.clubs[t],v.diagram.colors[t])+
            `<div><b>${esc(subject.backName)}</b><span>${esc(subject.name)}　#${esc(subject.number)}</span>
            <small>${shortSkills(subject).map(([k,n])=>k+" <strong>"+n+"</strong>").join("　")}</small></div>`;
        art.style.cssText=colorVars(c.clubs[t]);
      }
      art.classList.toggle("quiet",m.elapsed<=this.until);
    }
    const state=c.career?role(m):"";
    const free=m.phase==="free",mode=m.phase==="jump"?"jump":m.inbound?"in"+m.poss:c.challenge?"rack"+m.currentShot:free?"ft"+m.trip.turn:m.poss;
    if(this.poss!==mode||this.cameraMode!==a.cfg.camera||this.state!==state){
      this.state=state;
      this.poss=mode;this.cameraMode=a.cfg.camera;
      const off=m.poss===0;
      for(let t=0;t<c.players;t++)txt(get("dir-"+t),a.cfg.camera==="baseline"?(m.poss===t?"▲":"▼"):t?"◀":"▶");
      get("live-hints").innerHTML=c.broadcast?a.director.hints(a):free?hint(a.input.padActive?"X":"空格","按住投篮，进入绿区松开"):off?this.offense:this.defense;
      txt(get("situation"),c.practice?"瞄准右侧篮筐　→":(off?"P1　进攻　→":"←　"+(c.players===2?"P2":"CPU")+"　进攻"));
      if(a.cfg.camera==="baseline")txt(get("situation"),c.practice?"瞄准前方篮筐　↑":(off?"P1":c.players===2?"P2":"CPU")+"　进攻　↑");
      if(m.inbound&&m.poss<c.players)get("live-hints").innerHTML=this.touch?hint("传","提前发球"):hint("1–5","指定接应")+hint("传球","提前发出");
      if(free)txt(get("situation"),`${c.clubs[m.poss].id}　罚球 ${m.trip.turn} / ${m.trip.total}`);
      if(c.challenge){
        const key=this.touch?"投":a.input.padActive?"X":"空格";
        txt(get("situation"),`三分挑战　/　${m.currentShot+1} · ${SHOTS}`);
        get("live-hints").innerHTML=hint(key,"绿区松开得分　·　每组第 5 球双倍");
        if(this.touch){
          for(const n of this.root.querySelectorAll('.stick,[data-pad]:not([data-pad="shoot"])'))n.hidden=true;
        }
      }
      if(this.touch)for(const [k,x,y] of [["shoot","投","盖"],["pass","传","切"],["move","变向","抢断"],["screen","挡拆","跟防"]])txt(get("pad-"+k),off?x:y);
      if(c.career)proHints(this,state);
      if(!c.practice)for(let t=0;t<2;t++)get("score-team-"+t).classList.toggle("has-ball",m.poss===t);
    }
    if(c.career)updatePro(this,state);
    else if(c.broadcast)a.director.refresh(this);
    else txt(get("location"),m.poss===0?`${player.name}  #${player.number}　·　距离 ${range(player).toFixed(1)} m`:m.owner?`防守　·　${player.name}  #${player.number}`:"争夺球权");
    if(m.inbound){
      const n=m.inbound;
      txt(get("location"),(n.side&&!n.end?"边线发球":"底线发球")+"　"+m.all[n.from].name+" → "+m.all[n.to].name);
    }
    if(c.jumpBall){
      const toss=get("tip-hud"),j=m.tip;
      toss.hidden=m.phase!=="jump"||!j||j.winner>=0||a.ready>0;
      if(m.phase==="jump"){
        txt(get("situation"),m.period>c.periods?"加时跳球":"中圈跳球");
        txt(get("location"),m.teams[0][4].tag+"　VS　"+m.teams[1][4].tag);
        if(!c.broadcast)get("live-hints").hidden=true;
        if(!toss.hidden){
          const left=mayJump(m,0),right=mayJump(m,1),age=m.elapsed-j.start;
          const marks=left&&j.pressed[0]!==null||right&&j.pressed[1]!==null;
          const zone=clamp((age-tossRelease)/(tap-tossRelease));
          const key=this.touch?"起跳":a.input.padActive?"X":"空格";
          const txtKey=left&&right?key+" / Enter":key;
          const label=marks?"已起跳":left||right?txtKey+"　绿区起跳":"自动争球";
          txt(get("tip-prompt"),label);
          const percent=(launch-tossRelease)/(tap-tossRelease);
          get("tip-window").style.left=(percent*100-10)+"%";
          get("tip-progress").style.transform="translateX("+(zone*100)+"%)";
          m.cfg.clubs.forEach((_,t)=>get("score-team-"+t).classList.toggle("has-ball",t===j.winner));
        }
        if(this.touch)txt(get("pad-shoot"),"跳");
      }else if(!this.touch&&a.cfg.hints&&get("live-hints").hidden)get("live-hints").hidden=false;
    }
    if(c.challenge){
      txt(get("location"),RACKS[m.rack][2]+(m.currentShot%RACK_SIZE===4?"　·　双倍球":""));
      txt(get("rack-time"),timeLabel(m.time));
      get("rack-time").classList.toggle("urgent",m.time<10);
      txt(get("rack-points"),m.score[0]);
      txt(get("rack-name"),`第 ${m.rack+1} 组　/　${RACKS.length}`);
      for(let i=0;i<RACK_SIZE;i++){
        const j=m.rack*RACK_SIZE+i,shot=m.shots[j];
        const state=shot&&(m.ball.type!=="shot"||j<m.currentShot)?(shot.made?"made":"missed"):j===m.currentShot?"next":"";
        if(get("spot-"+i).className!==state)get("spot-"+i).className=state;
      }
    }else if(c.practice){
      const s=player.stats;
      txt(get("shoot-count"),s.fgm+" / "+s.fga);txt(get("shoot-pct"),percent(s.fgm,s.fga));
      let streak=0;
      for(let i=m.shots.length-1-(m.ball.type==="shot"?1:0);i>=0&&m.shots[i].made;i--)streak++;
      txt(get("shoot-streak"),streak);
    }else{
      for(let t=0;t<2;t++){
        txt(get("score-"+t),m.score[t]);
        const pop=get("score-add-"+t);
        if(!pop.hidden&&m.elapsed>this.pointsUntil[t])pop.hidden=true;
      }
      if(courtRules(m)){
        const bonus=get("team-bonus");
        const one=penalty(m,1),two=penalty(m,0);
        bonus.hidden=!one&&!two;
        txt(bonus,one&&two?"双方加罚":(one?c.clubs[0].id:c.clubs[1].id)+" 加罚");
      }
      txt(get("game-period"),m.label);
      txt(get("game-clock"),m.timed?timeLabel(m.time):"抢分");
      const shot=get("shot-clock"),s=m.clock;
      txt(shot,m.phase==="jump"?"—":shotTime(m));
      shot.classList.toggle("urgent",!free&&s<5&&(!m.timed||s<m.time));
    }
    if(m.elapsed>this.until)get("event-box").hidden=true;
    const banner=get("hud-banner");
    const intro=!c.practice&&a.cfg.opening;
    if(intro){
      const slate=get("match-intro");
      if(slate.hidden===(a.ready>0)){
        slate.hidden=a.ready<=0;
        this.ui.classList.toggle("pre-tip",!slate.hidden);
      }
    }
    banner.hidden=m.phase!=="period"&&(!(a.ready>0)||intro);
    if(!banner.hidden){
      txt(get("banner-small"),a.ready>0?`${c.clubs[0].id}　/　${c.practice?"TRAINING":c.clubs[1].id}`:m.score.join("　—　"));
      txt(get("banner-title"),a.ready>0?(c.challenge?"三分挑战":c.practice?"自由训练":"准备开球"):m.period>=c.periods?"加时赛":m.label+" 结束");
    }
    if(c.n===5&&!c.practice)guideText(a,this);
    if(skipProject)return;
    const endline=v.settings.camera==="baseline"?(m.poss===1?-1:1):0;
    const busy=[],labels=a.cfg.labels,scale=clamp(innerWidth/1536,.86,1.45);
    const width=innerWidth,height=this.withBand?v.canvas.clientHeight:innerHeight,compact=width<790;
    const strip=height!==innerHeight;
    const caption=p=>!c.rosterSheets||a.cfg.nameFormat==="short"?p.tag:
       a.cfg.nameFormat==="english"?p.backName:p.name;
    const chips=new Map(),anchors=[],bodies=[];
    const scoreMovable=!strip&&!this.touch&&width>=740&&width>height*.97;
    if(this.scoreSize?.width!==width||this.scoreSize?.height!==height){
      const rect=this.ui.querySelector(".scorebar,.practice-score").getBoundingClientRect();
      if(rect.width>0){
        this.scoreSize={width,height,w:rect.width,h:rect.height};
        this.ui.style.setProperty("--score-height",Math.ceil(rect.height)+"px");
      }
    }
    for(const p of m.all){
      const at=anchors[p.id]=v.project(p.x-endline*.31,0,p.z+(endline?0:.31));
      if(Math.abs(at.depth)>1)continue;
      const active=m.units[0]===p||c.players===2&&m.units[1]===p;
      const crown=v.project(p.x,c.rosterSheets?1.07:p.height+.12,p.z);
      const h=clamp(at.y-crown.y,18,height*.69);
      const r=clamp(h*(c.rosterSheets?.48:.18),9,87);
      bodies.push({x:at.x,y:at.y+(labels==="off"?0:23*scale),h:h+24*scale,r:Math.max(r,32*scale),weight:active?6:p===m.owner?4:1});
      if(!c.rosterSheets&&labels!=="off")busy.push([crown.x,crown.y,r,h*.74]);
    }
    if(scoreMovable&&this.scoreSize){
      const b=m.ball,ball=v.project(b.x,b.y,b.z);
      if(Math.abs(ball.depth)<=1)bodies.push({x:ball.x,y:ball.y+16,h:32,r:16,weight:9});
      const left=c.challenge?m.units[0].z>3:dockSide(this.left,width,height,this.scoreSize,bodies);
      if(this.left!==left){this.left=left;this.ui.classList.toggle("score-left",left)}
    }else if(this.left){this.left=false;this.ui.classList.remove("score-left")}
    if(c.rosterSheets&&labels!=="off"){
      for(const p of m.all){
        const shirt=v.diagram.shirts;
        const center=v.project(p.x,shirt?.519:.141,p.z);
        const A=v.project(p.x+.415,.141,p.z),B=v.project(p.x,.141,p.z+.415);
        const extent=shirt?height*.25*v.camera.projectionMatrix.elements[5]/Math.max(1,
           (v.camera.position.x-p.x)*v.camera.matrixWorld.elements[8]+
           (v.camera.position.y-.519)*v.camera.matrixWorld.elements[9]+
           (v.camera.position.z-p.z)*v.camera.matrixWorld.elements[10]):0;
        const rx=shirt?extent*.94:Math.hypot(center.x-A.x,center.x-B.x);
        const ry=shirt?extent*1.05:Math.hypot(center.y-A.y,center.y-B.y);
        chips.set(p.id,{...center,rx,ry});
        busy.push([center.x,center.y-ry-3,rx+1,ry*2+7]);
      }
    }
    if(strip&&a.cfg.hints){
      const hintWidth=Math.min(width*.43,477*scale),base=height-54*scale;
      const crowded=bodies.some(o=>o.x-o.r<hintWidth&&o.y>base&&o.y-o.h<height);
      this.ui.classList.toggle("hint-crowded",crowded);
      if(!crowded)busy.push([hintWidth/2,base,hintWidth/2,height-base]);
    }
    if(this.scoreSize&&!strip){
      const w=this.scoreSize.w+width*.029,h=this.scoreSize.h+height*.045;
      const cx=scoreMovable?(this.left?w/2:width-w/2):width/2;
      busy.push([cx,height-h,w/2,h]);
      if(scoreMovable&&a.cfg.hints){
        const offset=this.left?h:height*.038,base=height-offset-48*scale;
        const hintWidth=Math.min(width*.48,504*scale);
        const crowded=bodies.some(o=>o.x-o.r<hintWidth&&o.y>base&&o.y-o.h<base+48*scale);
        this.ui.classList.toggle("hint-crowded",crowded);
        if(!crowded)busy.push([hintWidth/2,base,hintWidth/2,48*scale]);
      }else this.ui.classList.remove("hint-crowded");
    }
    for(let t=0;t<c.players;t++){
      const p=m.units[t],pos=v.project(p.x-endline*.59,0,p.z+(endline?0:.59));
      const id=get("control-"+t);
      if(chips.has(p.id))pos.y=chips.get(p.id).y+chips.get(p.id).ry+7*scale;
      id.hidden=labels==="off"||c.challenge||m.lock?.sidelined||free&&(t!==m.poss||state==="wait")||Math.abs(pos.depth)>1||pos.y<0||pos.y>height+6||a.ready>0;
      if(!id.hidden){
        id.style.transform=`translate3d(${Math.round(clamp(pos.x,46,innerWidth-46))}px,${Math.round(Math.min(pos.y,height-27*scale))}px,0) translateX(-50%)`;
        txt(get("number-"+t),c.players===2?"P"+(t+1)+" · "+p.number:p.number);
        txt(get("pos-"+t),caption(p));
        get("energy-"+t).style.width=Math.round(p.energy*100)+"%";
        get("energy-"+t).classList.toggle("tired",p.energy<.39);
        busy.push([pos.x,Math.min(pos.y,height-27*scale),30+7*caption(p).length+(c.players===2?16:0),33*scale]);
      }
      paintMeter(this,t,p,free);
    }
    // Keep nameplates below the feet. The ball handler and controlled
    // players take priority in a crowded paint.
    for(let pass=0;pass<2;pass++)for(const p of m.all){
      if((pass===0)!==(p===m.owner))continue;
      const tag=get("tag-"+p.id);
      if(labels==="off"||labels==="active"&&(c.players>0||p!==(m.owner||m.units[m.poss]))||c.practice||a.ready>0||m.phase==="period"||
        !m.lock?.sidelined&&m.units.slice(0,c.players).includes(p)||labels==="team"&&p.team>=Math.max(1,c.players)){tag.hidden=true;continue}
      const at=anchors[p.id];
      const r=clamp((18+6.5*caption(p).length)*scale,22,c.rosterSheets?138:89),h=(compact?16:21)*scale;
      if(Math.abs(at.depth)>1||at.y<38||at.y>height+10||at.x<2||at.x>width-2){tag.hidden=true;continue}
      const chip=chips.get(p.id);
      const offY=chip?chip.ry+4:2;
      const anchor=chip||at;
      let x=clamp(anchor.x,r+3,width-r-3),y=anchor.y+offY;
      let free=false;
      const candidates=chip?[[0,offY],[0,-h-offY],[chip.rx+r+4,-h*.5],[-chip.rx-r-4,-h*.5],
        [r*.62,offY],[-r*.62,offY],[0,offY+h+3],[0,-offY-h*2-3],
        [r*.66,-h-offY],[-r*.66,-h-offY],[chip.rx+r+3,offY],[-chip.rx-r-3,offY]]:
        [[0,2],[0,h+4],[r*.76,2],[-r*.76,2],[0,-h],[r+9,-h*.79],[-r-9,-h*.79],[r+13,-h-11],[-r-13,-h-11]];
      for(const [dx,dy] of candidates){
        const sx=clamp(anchor.x+dx,r+3,width-r-3),sy=anchor.y+dy;
        if(sy>height-h-7||sy<42||busy.some(([bx,by,bw,bh])=>Math.abs(sx-bx)<bw+r&&sy<by+bh&&sy+h>by))continue;
        free=true;x=sx;y=sy;break;
      }
      if(!free){
        const open=freeLane(anchor,r,h,width,height,busy);
        if(open){x=open.x;y=open.y;free=true}
      }
      if(!free){tag.hidden=true;continue}
      const dx=anchor.x-x,dy=anchor.y-(y+(y<anchor.y?h:0));
      const shifted=Math.abs(dx)>r*.71||Math.abs(dy)>h*.97+(chip?.ry||0);
      tag.classList.toggle("offset-tag",shifted);
      if(shifted){
        const slip=clamp(dx,-.67*r,.67*r),distance=Math.hypot(dx-slip,dy);
        tag.style.setProperty("--tail",`${slip.toFixed(1)}px`);
        tag.style.setProperty("--edge",y<anchor.y?"100%":"0%");
        tag.style.setProperty("--length",`${Math.round(distance)}px`);
        tag.style.setProperty("--theta",`${Math.atan2(dy,dx-slip).toFixed(3)}rad`);
      }
      tag.hidden=false;busy.push([x,y,r+2,h]);
      tag.style.transform=`translate3d(${Math.round(x)}px,${Math.round(y)}px,0) translateX(-50%)`;
      tag.classList.toggle("handler",p===m.owner);
      txt(tag.firstElementChild,p.number);txt(tag.lastElementChild,caption(p));
    }
  }
}

export const paused=a=>breakMenu(a,shotPlot);
export function leavePrompt(a){
  return `<div class="modal-box prompt"><h2>结束本场比赛？</h2><p>${a.gmGame?"当前比分不会写入王朝战绩，赛程保持不变。":a.match.cfg.career?"本场不会获得训练点，返回生涯后可重打这场比赛。":"本场比赛进度会丢失。"}</p>
    <div>${click("pause","继续暂停","outline")}${go("confirm-leave","确认退出")}</div></div>`;
}
const replayNames=["环绕","转播","底线","自由","特写"];
function moments(a){
  const r=a.replay,c=r.clip;
  if(!c)return "";
  const s=c.event,team=a.match.cfg.clubs[s.team];
  return `<div class="clip-bug" style="${colorVars(team)}">
      ${ico("playback:previous","left","上一个进球 · Z")}
      <div>${crest(team)}<span><small>${r.index+1} / ${a.highlights.list.length}　·　${c.period}　${a.match.timed?timeLabel(s.time):""}　${s.score.join(" - ")}</small>
      <b>${esc(s.player)}　${s.dunk?"扣篮":s.kind==="上篮"?"上篮":s.points===3?"三分":"投篮"}</b></span></div>
      ${ico("playback:next","right","下一个进球 · X")}
    </div>`;
}
export function showRange(r){
 if(!r.timeline||!el("in-mark"))return;
 const time=k=>k==null?"":videoTime(k*DT)+"."+Math.floor((k%60)/6);
 const lo=r.inPoint,hi=r.outPoint;
 txt(el("in-mark"),lo==null?"起点 I":"I "+time(lo));txt(el("out-mark"),hi==null?"终点 O":"O "+time(hi));
 const btn=el("loop-switch");
 btn.setAttribute("aria-pressed",String(r.repeat));btn.classList.toggle("looping",r.repeat);
 txt(btn,r.repeat?"循环中 L":"循环 L");
 el("loop-reset").disabled=lo==null&&hi==null;
 const segment=el("loop-band");segment.hidden=lo==null&&hi==null;
 segment.style.left=100*(lo??0)/r.end+"%";segment.style.width=100*((hi??r.end)-(lo??0))/r.end+"%";
 segment.classList.toggle("looping",r.repeat);
}
function timeline(r){
 const tape=r.frames;
 return `<div class="film-chapters" id="replay-steps">
   <div class="film-keys">
     ${click("playback:begin","从头","film-jump",'title="Home"')}
     ${click("playback:back10","−10 s","film-jump",'title="后退十秒　["')}
     ${click("playback:skip10","+10 s","film-jump",'title="前进十秒　]"')}
     ${click("playback:tail","近 30 秒","film-jump")}
   </div>
   <div class="chapter-list">${tape.periods.map((p,i)=>click("playback:chapter:"+i,p.label,"film-jump",`data-label="${p.label}" title="${videoTime(p.at*DT)}"`)).join("")}</div>
   <div class="loop-tools">
     ${click("playback:in","起点 I","film-jump",'id="in-mark" title="在当前时刻标记起点 I"')}
     ${click("playback:out","终点 O","film-jump",'id="out-mark" title="标记终点并循环 O"')}
     ${click("playback:repeat","循环 L","film-jump",'id="loop-switch" aria-pressed="false" title="循环片段或整场 L"')}
     ${click("playback:clear","×","film-jump",'id="loop-reset" title="清除标记 Delete" aria-label="清除循环标记"')}
   </div>
   ${tape.scores.length?`<div class="scoring">
     ${click("playback:previous","‹ 上一球","film-jump",'title="上次得分　Z"')}
     ${click("playback:next","下一球 ›","film-jump",'title="下次得分　X"')}
   </div>`:""}
 </div>`;
}
export function replayHud(a){
  const r=a.replay,full=r.timeline;
  const slider=`<input type="range" id="replay-slider" min="0" max="${r.end}" step="1" value="${Math.round(r.at)}" aria-label="回放进度">`;
  return `<div class="replay-hud ${full?"film-room":""}">
    <header><b>${icon("replay")} ${r.clip?"精彩回放":a.films?.current?"本地录像":"全场回放"}　<span>${r.clip?a.match.cfg.clubs[r.clip.event.team].id:"COURTLINE 27"}</span></b>
      ${full?`<strong id="replay-status"></strong>`:`<span>${a.input.padActive?"A 暂停　 /　 RB 镜头　 /　 LT RT 缩放　 /　 Y 清屏":"空格 暂停　 /　 ← → 逐帧　 /　 ↑ ↓ 调速　 /　 C 镜头　 /　 拖动旋转，滚轮缩放"}</span>`}
      <div class="replay-actions">
        ${!a.films?.current&&!r.clip?click("film-save",icon("film",16)+" 保存","outline",'title="保存到录像室 F2"'):""}
        ${r.clip?click("goal-film:"+r.clip.id,"看完整回合","outline"):""}
        ${click("playback:clean",icon("full",15)+" 清屏","outline",'title="H 清屏，点击画面或再按 H 恢复"')}
        ${click("stop-replay","结束回放 "+icon("cross",16),"outline")}
      </div></header>
    ${moments(a)}
    <div class="film-dock">
     ${full?timeline(r):""}
     <div class="replay-time">
      ${click("playback:accept","暂停","outline",'id="replay-toggle"')}
      ${click("playback:up",r.speed+"×","outline",'id="replay-rate" title="上下方向键调速"')}
      ${ico("playback:left","left","后退")}
      ${full?`<div class="film-track">${slider}
        <div class="goal-ticks"><span id="loop-band" hidden></span>${r.frames.scores.map(({at,event:s})=>`<i class="score-tick team-${s.team}" style="left:${100*at/r.end}%"></i>`).join("")}
          ${r.frames.periods.slice(1).map(p=>`<em style="left:${100*p.at/r.end}%"></em>`).join("")}</div>
      </div>`:slider}
      ${ico("playback:right","right","前进")}
      <output id="replay-time">${full?videoTime(r.seconds)+" / "+videoTime(r.end*DT):"0.00 s"}</output>
      ${click("playback:camera",replayNames[r.camera],"outline",'id="replay-camera"')}
     </div>
    </div></div>`;
}
function statsRows(m,t){
  const team=m.cfg.clubs[t];
  const all=m.summary(t);
  const row=(name,s,sec,plus,id)=>{
    const link=m.rotations&&id!=null?click("splits:"+t+":"+id,esc(name),"box-person",'title="查看此球员的出手分布"'):esc(name);
    return `<tr><td>${link}</td>${m.rotations?`<td>${sec==null?"—":minutes(sec)}</td>`:""}<td>${s.pts}</td><td>${s.reb}</td><td>${s.ast}</td><td>${s.stl}</td><td>${s.blk}</td><td>${s.tov}</td><td>${s.fgm}/${s.fga}</td><td>${s.tpm}/${s.tpa}</td>${m.timed&&m.cfg.n===5?`<td>${s.ftm}/${s.fta}</td><td>${s.pf}</td>`:""}${m.rotations?`<td class="box-net ${plus>0?"net-up":plus<0?"net-down":""}">${plus==null?"—":plus>0?"+"+plus:plus}</td>`:""}</tr>`;
  };
  return `<div class="box-detail" style="${colorVars(team)}">
    <div class="box-caption"><b>${team.id}　${team.city}${team.name}</b><span>命中率　${percent(all.fgm,all.fga)}</span></div>
    <table><thead><tr>${["球员",...(m.rotations?["时间"]:[]),"得分","篮板","助攻","抢断","盖帽","失误","投篮","三分",...(m.timed&&m.cfg.n===5?["罚球","犯规"]:[]),...(m.rotations?["+/-"]:[])].map(s=>`<th>${s}</th>`).join("")}</tr></thead>
    <tbody>${boxPlayers(m,t).map(p=>row("#"+p.number+" "+(p.fullName?p.name:p.tag),p.stats,p.seconds,p.plus,m.squads[t].indexOf(p))).join("")}${row("全队",all,null,m.score[t]-m.score[1-t])}</tbody></table>
  </div>`;
}
// Both teams’ attempts are oriented to the same basket for direct comparison.
export function shotPlot(m,t,who=null){
  const team=m.cfg.clubs[t],shots=m.shots.filter(e=>e.team===t&&!e.free&&(!who||e.uid===who.uid));
  const deep=shots.filter(e=>e.pts===3);
  const marks=shots.map(e=>{
    const x=80+e.z*10*(t?1:-1),y=(LENGTH-e.x*(t?-1:1))*10;
    const title=`<title>${esc(m.squads[t].find(p=>p.uid===e.uid)?.name||team.id)}　${e.made?"命中":"未中"}　${e.pts} 分</title>`;
    return e.made?`<circle cx="${x}" cy="${y}" r="2.38" fill="#bcff62" stroke="#16230e" stroke-width=".52">${title}</circle>`:
      `<path transform="translate(${x},${y})" d="M-2 -2L2 2M-2 2L2 -2" stroke="#ff674a" stroke-width="1.25">${title}</path>`;
  }).join("");
  const stat=v=>`${v.filter(e=>e.made).length} / ${v.length}`;
  const length=shots.some(e=>e.x*(t?-1:1)<-0.2)?290:153;
  return `<div class="shot-chart" style="${colorVars(team)}">
    <div class="box-caption"><b>${team.id}　${who?esc(who.name):team.name}</b><span>三分　${stat(deep)}</span></div>
    <svg viewBox="0 -4 160 ${length+8}" fill="none" aria-label="${team.name} 出手图">
      <g stroke="#747984">${diagram()}</g>${marks}
    </svg>
    <div class="plot-legend"><b>● 命中</b><i>× 未中</i><span>投篮　${stat(shots)}</span></div>
  </div>`;
}
function rackReport(m){
  return `<div class="rack-report">${RACKS.map((r,i)=>{
    const shots=m.shots.slice(i*RACK_SIZE,(i+1)*RACK_SIZE);
    const points=shots.reduce((sum,s)=>sum+(s.made?s.value:0),0);
    const spots=Array.from({length:RACK_SIZE},(_,j)=>{
      const shot=shots[j];
      return `<i class="${!shot?"":shot.made?"made":"missed"}">${!shot?"·":shot.made?"+"+shot.value:"×"}</i>`;
    });
    return `<div><b>0${i+1}　${r[2]}</b><div>${spots.join("")}</div><span>${points} / 6</span></div>`;
  }).join("")}</div>`;
}
function rotationLog(m){
 const list=m.transactions.slice().reverse().map(e=>{
   const c=m.cfg.clubs[e.team],at=m.timed?e.period+"　"+timeLabel(e.clock):minutes(e.at);
   const tag=e.pause?"战术暂停":e.why==="foul-out"?"六犯离场":e.why==="cpu"?"自动轮换":e.why==="stoppage"?"预约换人":"手动换人";
   return `<div style="${colorVars(c)}"><i>${at}</i><b>${c.id}</b>
     <span><small>${tag}</small>${e.pause?"双方休息":`${esc(e.in)}　接替　${esc(e.out)}`}</span>
     <strong>${e.score.join(" – ")}</strong></div>`;
 });
 return `<div class="timeline shifts">${list.join("")||"<p>还没有换人或战术暂停记录。</p>"}</div>`;
}
function resultBody(a){
  const m=a.match,practice=m.cfg.practice,pair=practice?[0]:[0,1];
  if(m.cfg.challenge&&a.resultTab==="box")return rackReport(m);
  if(a.resultTab==="changes")return rotationLog(m);
  if(a.resultTab==="chart"){
    const focus=a.shotFocus;
    return `<div class="result-flex plots">${pair.map(t=>shotPlot(m,t,focus?.team===t?focus:null)).join("")}</div>`+
       (focus?`<div class="plot-reset">${click("result:chart","显示两队全部出手","outline")}</div>`:"");
  }
  if(a.resultTab==="runs")return `<div class="timeline film-log">${m.history.slice().reverse().map((s,i)=>{
    const id=m.history.length-i-1,clip=a.highlights?.byId(id);
    const when=m.timed?`${s.period<=4?"Q"+s.period:"OT"+(s.period-4)}　${timeLabel(s.time)}`:"+"+s.points;
    const action=s.dunk?"扣篮":s.kind==="上篮"?"上篮":s.points===3?"三分命中":"两分命中";
    return `<div style="${colorVars(m.cfg.clubs[s.team])}"><i>${when}</i><b>${m.cfg.clubs[s.team].id}</b>
      <span>${esc(s.player)}　${m.cfg.challenge?(s.points===2?"双倍球":"三分命中"):s.free?"罚球命中":action}${s.assist?"　·　"+esc(s.assist)+"助攻":""}</span>
      ${clip?click("top-play:"+id,icon("play",15)+"回看","clip-link",`aria-label="回看 ${esc(s.player)} 的进球"`):a.tape?.scores[id]?click("goal-film:"+id,icon("play",15)+"回看","clip-link full-goal",`aria-label="回看 ${esc(s.player)} 的得分"`):"<span></span>"}
      <strong>${s.score.join(" — ")}</strong></div>`;
  }).join("")||"<p>暂无得分记录</p>"}</div>`;
  return `<div class="result-flex">${pair.map(t=>statsRows(m,t)).join("")}</div>`;
}
export function results(a){
  const m=a.match,done=m.phase==="final",club=m.cfg.clubs,practice=m.cfg.practice;
  const top=m.cfg.challenge?(done?(a.personalBest?"刷新纪录":"挑战结束"):"三分挑战"):done?(m.cfg.broadcast==="watch"?club[m.outcome].name+" 获胜":m.cfg.players===2?"P"+(m.outcome+1)+" 获胜":m.outcome?"惜败":"胜利"):practice?"自由训练":"比赛数据";
  const personal=m.cfg.career&&done?a.pro.result:null;
  const button=t=>click("result:"+t[0],t[1],a.resultTab===t[0]?"selected":"");
  return `<div class="modal-box postgame">
    <div class="result-title"><span>${done?"FINAL":"STATS"}　 /　 ${m.label}</span><h2>${top}</h2>
      <span>${personal?`评级 ${personal.level}　·　${personal.complete?"目标达成":"未达目标"}　＋${personal.credits} 点${a.pro.dirty[a.pro.slot]?" · 待另存":""}`:m.cfg.challenge?"本机最佳　"+a.bestThree+" / 30":done?a.gmGame?(a.gmError?"赛程写入失败":"王朝战绩已更新"):a.director.spectated?"观赛 · 不计个人战绩":"快速比赛":m.timed?timeLabel(m.time):""}</span></div>
    <div class="final-line">${m.cfg.challenge?`<b>${m.score[0]} / 30 分　·　命中 ${m.summary(0).fgm} / ${m.summary(0).fga}</b>`:practice?`<b>${club[0].name}　·　命中 ${m.summary(0).fgm} / ${m.summary(0).fga}</b>`:
      `<span style="${colorVars(club[0])}">${crest(club[0])}${club[0].name}</span>
      <b>${m.score[0]} <i>—</i> ${m.score[1]}</b>
      <span style="${colorVars(club[1])}">${club[1].name}${crest(club[1])}</span>`}</div>
    ${m.splits.length?`<div class="splits">${m.splits.map(g=>`<span>${g.label}　<b>${g.pts.join(" - ")}</b></span>`).join("")}</div>`:""}
    <div class="result-tabs">${[["box",m.cfg.challenge?"各点得分":"技术统计"],["chart","出手分布"],["runs","得分记录"],...(m.rotations?[["changes","换人记录"]]:[])].map(button).join("")}</div>
    <div class="result-scroll">${resultBody(a)}</div>
    <div class="after-actions">
      ${click("replay",icon("replay",18)+" 全场回放","outline",a.frames.length<4?"disabled":"")}
      ${click("film-save",icon("film",16)+" 保存录像","outline film-save-action",a.tape?.length<4?"disabled":"")}
      ${a.highlights?.list.length?click("top-play","精彩回放","outline best-go",'title="按 G 回看进球，Z 和 X 切换片段"'):""}
      ${done&&!a.gmGame&&!m.cfg.career?click("again","再来一场","outline"):""}
      ${go(done?"confirm-leave":"pause",done?m.cfg.career?"返回生涯":a.gmGame?"返回王朝":practice?"返回训练馆":"返回选队":"返回暂停")}
    </div>
  </div>`;
}
