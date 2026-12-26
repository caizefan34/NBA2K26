import {clamp} from "./clubs.js";
import {RIM} from "./court.js";

export const families=["pick","arc","rim","drive","horns"];
export const familyName={pick:"高位挡拆",arc:"底线兜出",rim:"低位策应",drive:"突破分球",horns:"双肘手递手"};
export const plansFor=()=>[0,1].map(()=>({
 history:[],last:[],switches:0,help:0,
 lines:Object.fromEntries(families.map(k=>[k,{calls:0,passes:0,looks:0,score:0,tov:0,fgm:0,fga:0,three:0,rim:0}])),
 defense:"switch",why:"对位换防",until:0
}));
export function chosenDefense(m,t){
 const p=m.plans[t];
 return (m.benchBook[t].pinned||t<m.cfg.players||t===0&&m.cfg.broadcast==="coach"||!m.cfg.liveBench||m.cfg.n!==5)?
   p.defense:m.benchBook[t].defense;
}
const sign=t=>t?-1:1;
export function adapt(m,t){
 const defense=m.benchBook[t],data=m.benchBook[1-t].history;
 if(m.benchBook[t].pinned||t<m.cfg.players||t===0&&m.cfg.broadcast==="coach")return;
 if(m.timed&&m.period>=m.cfg.periods&&m.time<32&&m.score[1-t]-m.score[t]>0){
   defense.defense="press";defense.why="落后抢时间";return;
 }
 if(data.length<4||m.elapsed<defense.until)return;
 let threes=0,inside=0,creator=0,high=0;
 for(const a of data){
   if(a.three)threes+=1+.44*a.make;
   if(a.rim)inside+=1+.48*a.make;
   if(a.kind==="pick"||a.kind==="horns")high+=1;
   if(a.who===data.at(-1).who)creator++;
 }
 const [look,why]=threes>=4.8?["chase","连续外线出手，追防射手"]:
    inside>=4.08?["drop","篮下受压，内线沉退"]:
    creator>=3&&data.at(-1).make?["trap","限制连续主攻点"]:
    high>=3&&data.slice(-3).some(a=>a.make)?["trap","提前夹击挡拆"]:
    ["switch","保持对位，逢掩护换防"];
 if(defense.defense!==look)m.push("adjust",{team:t,look,why});
 defense.defense=look;defense.why=why;defense.until=m.elapsed+Math.min(41,m.cfg.period*.31);
}
export function callFamily(m,t,point,center,focus){
 const requested=m.plans[t].offense;
 if(requested!=="flow")return requested;
 const team=m.teams[t],trend=m.benchBook[t],def=chosenDefense(m,1-t);
 if(m.timed&&m.period>=m.cfg.periods&&m.time<19&&m.score[1-t]-m.score[t]>=3)return "arc";
 if(focus&&focus===point&&point.shoot>point.finish+7)return m.random()<.56?"pick":"drive";
 const wings=team.filter(q=>q!==center&&q!==point);
 const shot=Math.max(...wings.map(q=>q.shoot+(q.tendency??.38)*8-3));
 const pass=point.creation??point.speed;
 const marker=m.teams[1-t].find(p=>p.mark===center);
 const post=(center.finish-79)*.023+clamp((center.height-(marker?.height||2.01))*3.9,-.3,.55);
 // Weights depend on the five on the floor, defensive approach and the
 // outcome of recent attempts. They choose an action, never a make or miss.
 const weight={
   pick:1.55+(pass-78)*.025+(def==="trap"?.27:0),
   arc:.79+(shot-76)*.053+(def==="drop"?.62:def==="chase"?-.41:0),
   rim:.65+post+(def==="drop"?-.35:0),
   drive:.93+(point.speed-80)*.024+(def==="chase"?.58:def==="drop"?-.38:0),
   horns:.72+((center.creation??72)-72)*.036+(def==="press"||def==="trap"?.36:0)
 };
 if(focus){
    if(focus===center)weight.rim+=2.15;
    else if(focus!==point)weight[focus.shoot>focus.finish?"arc":"drive"]+=1.66;
 }
 let total=0;
 for(const kind of families){
    const recent=trend.history.filter(h=>h.kind===kind);
    const multiple=trend.last.at(-1)===kind?(trend.last.at(-2)===kind?.1:.5):1;
    const eff=recent.reduce((n,a)=>n+(a.make?.125:-.085),0);
    weight[kind]=Math.max(.08,weight[kind]+eff)*multiple;
    total+=weight[kind];
 }
 let draw=m.random()*total;
 return families.find(k=>(draw-=weight[k])<0)||"pick";
}
export function recordCall(m,s){
 const book=m.benchBook[s.t];
 book.last.push(s.kind);if(book.last.length>3)book.last.shift();
 book.lines[s.kind].calls++;
}
export function recordPlay(m,t,type,p=null,value=0){
 const s=m.route;
 if(!s?.managed||s.t!==t)return;
 const book=m.benchBook[t],line=book.lines[s.kind];
 switch(type){
  case "score":line.score+=value;break;
  case "pass":line.passes++;break;
  case "lost":line.tov++;break;
  case "shot":{
    line.fga++;
    const rim=Math.hypot(RIM-p.x*sign(t),p.z)<3.15;
    if(value.points===3)line.three++;
    if(rim)line.rim++;
    if(value.made)line.fgm++;
    if(value.pressure<.34)line.looks++;
    book.history.push({kind:s.kind,who:p.uid,make:+value.made,three:value.points===3,rim});
    if(book.history.length>7)book.history.shift();
    break;
  }
 }
}
