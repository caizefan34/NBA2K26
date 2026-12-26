import {clamp,mix} from "./clubs.js";
import {RIM,outsideThree} from "./court.js";
import {adapt,callFamily,chosenDefense,recordCall} from "./bench-book.js";
import {helpRead,marking,screenExchange} from "./matchups.js";

const dir=t=>t?-1:1;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const range=p=>Math.hypot(RIM-dir(p.team)*p.x,p.z);
const deep=p=>outsideThree(p.x-dir(p.team)*RIM,p.z);
const best=(list,score)=>{
 let candidate,top=-Infinity;
 for(const q of list){
   const v=score(q);if(v>top){top=v;candidate=q}
 }
 return candidate;
};
const find=(m,t,uid)=>m.teams[t].find(p=>p.uid===uid);
const pull=(list,fn)=>list.splice(list.indexOf(best(list,fn)),1)[0];
const finishRank=q=>q.finish+(q.height-1.92)*48+q.energy*5;
const shooter=q=>q.shoot+((q.tendency??.37)-.37)*18+q.energy*3;
const leadRank=q=>(q.creation??q.speed+(q.role===0?6:0))*.59+q.speed*.32+q.energy*3;
export function laneRisk(m,p,q){
 const dx=q.x-p.x,dz=q.z-p.z;
 let risk=0;
 for(const d of m.other(p)){
    const a=((d.x-p.x)*dx+(d.z-p.z)*dz)/(dx*dx+dz*dz||1);
    if(a>.116&&a<.887)risk=Math.max(risk,clamp(1-Math.hypot(p.x+a*dx-d.x,p.z+a*dz-d.z)/.89));
 }
 return risk;
}
const now=(m,s)=>m.elapsed-s.at;
const stage=(m,s,name)=>{
 if(name!==s.stage){s.stage=name;s.at=m.elapsed;s.spot=null;s.step++;s.next=0}
};
const swap=(s,a,b)=>{[s.roles[a],s.roles[b]]=[s.roles[b],s.roles[a]]};

// Roles are selected from the current lineup at a dead ball or a new
// call. The ball, assignments and the open runner can change independently.
function start(m,p){
 const t=p.team,team=m.teams[t],plan=m.plans[t],available=team.slice();
 adapt(m,1-t);
 const focus=find(m,t,plan.focus),advance=p.x*dir(t);
 let point=best(team,q=>leadRank(q)+(q===p?3.72:0));
 if(advance>1.88||m.human(p))point=p;
 let center=best(team,q=>q===point?-Infinity:finishRank(q));
 const kind=callFamily(m,t,point,center,focus);
 if(focus&&focus!==p&&(kind==="rim"||kind==="arc")&&focus===point)point=p;
 if(kind==="drive"&&focus&&!m.human(p))point=focus;
 if(kind==="arc"&&!focus&&!m.human(p)&&p===point&&advance<3.5&&
    shooter(point)>Math.max(...team.filter(q=>q!==point).map(shooter))+3){
    point=best(team,q=>q===p?-Infinity:leadRank(q));
 }
 available.splice(available.indexOf(point),1);
 center=pull(available,q=>(q===focus&&kind==="rim"?90:0)+finishRank(q)
    -(q===focus&&kind!=="rim"?92:0)-(q.uid===m.lock?.uid&&kind==="pick"?80:0));
 const wing=pull(available,q=>shooter(q)+(q===focus?100:0));
 const weak=pull(available,q=>shooter(q));
 const safety=available[0];
 const full=clamp((m.cfg.period-60)/420);
 const late=m.timed&&m.period>=m.cfg.periods&&m.time<37;
 const chase=late&&m.score[t]<m.score[1-t];
 const extent=late&&m.score[t]>m.score[1-t]?Math.min(m.time,m.clock)-2.75:
   (4.13+2.03*m.random()+full*(6.14+5.84*m.random()))*
   (plan.pace==="fast"?.66:plan.pace==="slow"?1.31:1)*(chase?.46:1);
 const release=Math.min(extent,m.clock+m.posTime-1.65,m.time+m.posTime-1.62);
 // Minimise criss-crossing on the break. Score both mirrors and
 // exchange the weak-side positions when this gives us shorter lanes.
 const align=1.17*wing.z+.61*center.z-.74*weak.z-.51*safety.z;
 const side=plan.side||(Math.abs(align)>1.69?Math.sign(align):m.random()<.5?1:-1);
 const target=focus||(kind==="rim"?center:kind==="arc"||kind==="horns"?wing:kind==="drive"?point:null);
 const s={t,managed:true,matched:true,version:m.lineupVersion,kind,side,dir:dir(t),big:center.uid,
    roles:[point,center,wing,weak,safety].map(q=>q.index),target:target?.uid||null,
    step:0,at:m.elapsed,stage:"entry",first:p.uid,carrier:p.uid,
    passes:0,screen:false,sent:false,help:null,release,kick:false,created:m.posTime,
    actionAt:Math.max(0,release-({pick:3.22,arc:3.16,drive:2.34,rim:3.22,horns:4.01})[kind]),
    choice:m.random(),second:m.random(),finishRead:m.random(),routes:[],next:0,decision:"推进前场",urgent:false};
 if(m.human(p))s.actionAt=Math.min(s.actionAt,m.posTime+1);
 recordCall(m,s);
 return s;
}
// Authored locations are in metres on the attacking half. X and Z are
// mirrored independently for the two baskets and the selected screen side.
function place(s,i,x,z,speed=.8,task="拉开"){
 const slot=s.roles[i];
 s.routes[slot]={x:x*s.dir,z:z*s.side,speed,task};
}
function placeAll(s,shape){
 for(let i=0;i<5;i++)place(s,i,...shape[i]);
}
function advanceShape(s,lead){
 const spots=[[-.7,-1.1],[4.8,2.59],[7.34,6.28],[7.48,-6.21],[2.3,-3.81]];
 spots[0][0]=4.81;
 for(let i=0;i<5;i++){
    const [x,z]=spots[i];
    place(s,i,i?Math.min(lead+x+3.84,[0,8.61,11.53,11.63,5.68][i]):x,z,.973,i?"落位":"推进");
 }
}
function baseShape(s){
 switch(s.kind){
   case "pick":placeAll(s,[[4.67,-.68],[7.83,2.51],[11.42,6.8],[11.76,-6.87],[6.51,-5.03]]);break;
   case "arc":placeAll(s,[[4.84,-.38],[9.46,3.83],[11.81,6.85],[11.5,-6.91],[6.62,-5.21]]);break;
   case "drive":placeAll(s,[[5.31,-1.62],[10.84,-2.95],[11.51,6.92],[11.62,-6.84],[6.74,5.13]]);break;
   case "rim":placeAll(s,[[6.34,4.98],[10.83,2.24],[11.48,6.85],[11.37,-6.92],[5.36,-2.24]]);break;
   case "horns":placeAll(s,[[4.46,0],[7.55,2.37],[11.65,6.82],[11.62,-6.73],[7.61,-2.53]]);break;
 }
}
function offer(s,q,how,cue,next,hold=false){
 s.order={kind:hold?"show":"pass",dest:q.uid,how,next};
 s.decision=cue;
}
function shot(s,label,style=""){
 s.decision=label;s.order={kind:"shot",style};
}
function aim(s,p,x,z,strength,description,burst=0){
 const mark=s.roles.indexOf(p.index);
 place(s,mark,x,z,strength,description);
 s.decision=description;s.order={kind:"go",burst};
}
function hold(s,p,label){
 aim(s,p,p.x*s.dir,p.z*s.side,0,label);
}
function mesh(m,s,big,runner,x,z,on){
 const spot=s.mesh={x:x*s.dir,z:z*s.side,side:s.side,runner:runner.uid,setter:big.uid,on};
 if(!s.screen&&big.uid!==m.lock?.uid&&!m.pickPlay){
   s.screen=true;m.push("screen",{team:s.t,player:big.name,kind:s.kind});
 }
 place(s,s.roles.indexOf(big.index),x,z,.933,"掩护");
 if(dist(big,spot)<.56&&big.uid!==m.lock?.uid){
    s.planted??=m.elapsed;big.pick=.108;
 }
 if(on&&s.planted&&m.elapsed-s.planted>.08)screenExchange(m,s,runner,big);
 return (s.planted&&m.elapsed-s.planted>.122);
}
function vacate(s,p){
 // Keep an outlet when a receiver unexpectedly takes the ball to a
 // different area (a manual pass, broken play or a closeout attack).
 const others=s.routes.filter((r,i)=>i!==p.index);
 const free=[[5,-.3],[5.9,4.46],[6.11,-4.82],[11.69,-6.82],[11.55,6.81],[10.25,-2.91]];
 for(const r of others)if(r.task==="拉开"&&dist(p,r)<2.3){
    const next=best(free,([x,z])=>{
      const q={x:x*s.dir,z:z*s.side};
      let gap=dist(q,p);
      for(const target of others)if(target!==r)gap=Math.min(gap,dist(q,target));
      return Math.min(3.2,gap)-.094*dist(r,q);
    });
    r.x=next[0]*s.dir;r.z=next[1]*s.side;
 }
}
function kick(m,s,p,limit=.72){
 if(s.kick||!s.help||range(p)>5.33)return;
 const support=find(m,1-s.t,s.help);
 if(!support)return;
 const hold=dist(support,p);
 const trap=s.cover==="trap"||chosenDefense(m,1-s.t)==="trap";
 const under=range(p)<2.85;
 const relief=s.kind==="drive"?2.54:s.kind==="rim"?1.48:1.93;
 if(hold>(trap?2.21:relief))return;
 if(s.kind==="rim"&&(!trap&&s.second<.85||trap&&s.choice<.41)&&m.coverage(p)<.94)return;
 if(s.kind==="pick"&&p.uid===s.big&&under&&m.coverage(p)<.72)return;
 if(!trap&&s.kind!=="drive"&&(p.uid===s.target||p.finish>83)&&s.finishRead<.48)return;
 if(!trap&&under&&p.finish>78&&s.choice<.41)return;
 const option=best(m.teams[s.t],q=>{
    if(p===q||!deep(q)||range(q)>8.61||dist(q,p)<2.1||q.pick>0||q.shoot<65)return -Infinity;
    const free=m.coverage(q),cut=laneRisk(m,p,q);
    if(cut>limit||free>.49)return -Infinity;
    return (q.uid===s.helped?.52:0)-.91*cut-1.91*free+.023*q.shoot-.033*dist(q,p);
 });
 if(option)offer(s,option,"kick","吸引协防 · 分底角","finish");
 return option;
}
function motor(m,s,p){
 const d=range(p),coverage=m.coverage(p),u=p.x*s.dir,v=p.z*s.side,t=now(m,s);
 const barely=Math.min(m.clock,m.time)<2.43;
 const catchAge=m.lastPass?.to===p?m.elapsed-m.lastPass.when:99;
 const shotThree=deep(p)&&d<8.68;
 const open=coverage<.34;
 const green=s.kickTo===p.uid||p.uid===s.target||s.kind==="horns"||s.kind==="arc";
 const value=p.tendency??clamp(.3+.014*(p.shoot-70),.11,.6);
 const guard=marking(m,p)||m.nearest(p,1-s.t);
 const beat=guard&&(guard.x-p.x)*s.dir<.07;
 if(s.mesh)s.mesh.on=false;
 if(s.kind==="pick"||s.kind==="horns"){
   place(s,0,5.72,4.03,.84,"回传点");
   place(s,1,10.92,-1.72,.91,"顺下");
   if(s.kind==="horns"){place(s,0,11.39,-6.75);place(s,3,5.67,-4.58);place(s,4,5.31,.26)}
 }else if(s.kind==="arc"){
   place(s,0,4.59,-.71);place(s,1,10.68,-1.38,.79,"卡位");
 }else if(s.kind==="rim"){
   place(s,0,4.68,.33);place(s,1,10.61,2.43);
 }
 if(s.kind==="drive"&&p.index===s.roles[0]){
   place(s,1,11.6,-2.61,.74,"潜伏篮下");
   place(s,4,5.89,4.19,.82,"安全回传");
 }
 vacate(s,p);
 if(s.kind==="pick"&&p.uid===s.big&&range(p)>2.3&&catchAge<.64)place(s,0,5.41,3.01,.82,"外弹");
 if(catchAge<.132&&d>2.47&&!barely)return hold(s,p,"接球站稳");
 if(!barely&&d>1.92&&coverage>.39&&kick(m,s,p))return;
 const power=p.finish+40*(p.height-1.95)+clamp((s.dir*p.vx)/4)*5;
 if(d<1.94||d<2.17&&(open||beat||power>=84))return shot(s,"冲击篮筐","finish");
 if(s.kind==="rim"&&p.uid===s.big&&d<3.54&&coverage>.54&&!barely&&t<.337){
    aim(s,p,11.48,1.84,.34,"背身要位");s.backDown=true;return;
 }
 if(s.kind==="rim"&&p.uid===s.big&&d<4.14&&d>2.28&&
     (coverage>.57||p.finish<82)&&s.finishRead<.48&&t>.32&&!beat){
    return shot(s,"翻身跳投");
 }
 const set=catchAge<1.95||t<.84;
 if(shotThree&&set&&!s.penetrate&&(barely||
    (coverage<(green?.58:.38)&&p.shoot>65&&s.second<.43+value+(s.kickTo===p.uid?.44:0))||
    (open&&p.shoot>=78&&value>.28))){
    return shot(s,green?"接球三分":"空位远投");
 }
 if(shotThree&&green&&!s.penetrate&&coverage<.38&&p.shoot>71&&value>.24)return shot(s,"外线起手");
 const stopSpace=d>=3.43&&d<6.56&&!beat;
 const pullUp=p.mid??p.shoot;
 const read=s.finishRead+(s.cover==="drop"?-.22:0)+(coverage>.59?.17:0);
 if(stopSpace&&t>.143&&(coverage<.53||s.kind==="arc")&&
       (read<.27+(pullUp-75)*.011&&pullUp>67||open&&s.choice>.778)){
    return shot(s,"急停中投");
 }
 // Running through a clear lane is valuable. Gather near the rim for
 // power finishes; start earlier only when a shot blocker closes the gap.
 const attack=beat||coverage<.28||power>85&&coverage<.51||s.finishRead<.18;
 if(d<4.06&&d>3.23&&!attack&&coverage>.48&&s.choice<.37&&t>.29){
   return shot(s,"抛投越过内线","runner");
 }
 if(d<3.27&&(t>.36||u>10.61)&&!attack){
   return shot(s,coverage>.39&&s.second<.66?"换步终结":"跑篮",coverage>.39&&s.second<.66?"euro":"finish");
 }
 if(d<8.58&&(barely||t>3.19))return shot(s,shotThree?"压哨三分":"急停跳投");
 // Commit to one shoulder. Recomputing the sign every frame makes the
 // dribbler oscillate in front of his defender.
 if(!s.penetrate){
   const openSide=s.firstDrive||(guard&&Math.abs(v-guard.z*s.side)>.26?(v>guard.z*s.side?1:-1):v>0?-1:1);
   s.penetrate={at:m.elapsed,z:clamp(v+openSide*1.72,-5.27,5.27),side:openSide};
 }
 const cut=s.penetrate;
 const outside=d>4.01&&!beat&&m.elapsed-cut.at<.59;
 aim(s,p,outside?Math.min(11.52,u+3.39):12.1,outside?cut.z:.51*Math.sign(v||1),1,
    beat?"攻筐":s.kind==="arc"?"扑防反切":"攻击空隙",outside&&guard&&dist(guard,p)<2.11?cut.side:0);
}


// Multiple actions can share the same entry. A long possession first
// brings the ball to a wing and back through the second side.
function enter(m,s,p,point,big,wing,weak,safety){
 const plan=m.plans[s.t],u=p.x*s.dir,d=range(p),a=now(m,s);
 const quick=plan.pace==="fast",patient=plan.pace==="slow";
 const early=(m.posTime-s.created)<4.51;
 if(u<2.89&&d>7.71){
   advanceShape(s,u);
   if(p!==point&&a>.23&&dist(p,point)>2.1&&point.x*s.dir>u-2.59&&laneRisk(m,p,point)<.63){
     offer(s,point,"outlet","交给组织者","entry");return true;
   }
   const runner=best(m.teams[s.t],q=>{
      if(q===p||dist(p,q)>13.8||q.x*s.dir<Math.max(6.31,u+3.51)||q.x*s.dir>12.9||Math.abs(q.z)>4.17)return -Infinity;
      return -range(q)-m.coverage(q)*4-laneRisk(m,p,q)*2;
   });
   if(runner&&(!patient||m.clock<9)&&m.coverage(runner)<.19&&laneRisk(m,p,runner)<.49&&
       (quick||s.choice<.32)&&range(runner)<4.41){
      offer(s,runner,"lead","长传快下","finish");return true;
   }
   aim(s,p,5.06,s.kind==="rim"?3.69:-.85,quick||u<0?.99:patient?.74:.86,quick?"抢攻推进":"推进前场");
   return true;
 }
 if(early&&d<3.72&&m.coverage(p)<.59){
    stage(m,s,"finish");return false;
 }
 if(p!==point&&a<2.24&&point.x*s.dir>.6&&dist(point,p)>1.34&&
       (laneRisk(m,p,point)<.75||a>1.12)){
    offer(s,point,s.target===point.uid?"focus":"swing","主控接应","entry");return true;
 }
 if(p!==point&&a<1.72){
   aim(s,p,5.82,-4.61,.72,"等持球人到位");return true;
 }
 if(p!==point){
    swap(s,0,s.roles.indexOf(p.index));s.big=m.teams[s.t][s.roles[1]].uid;
    stage(m,s,"setup");return true;
 }
 if(s.actionAt-m.posTime>3.56&&s.passes<2&&dist(p,weak)<12&&weak.x*s.dir>2.29){
    stage(m,s,"swing");return false;
 }
 stage(m,s,"setup");return false;
}
function swing(m,s,p,point,big,wing,weak,safety){
 const a=now(m,s),left=s.actionAt-m.posTime;
 placeAll(s,[[4.69,-.42],[8.34,2.71],[10.47,6.78],[7.2,-5.83],[10.9,-2.18]]);
 const length=clamp(left/3,.51,1.43);
 if(s.stage==="swing"){
   if(left<2.22){stage(m,s,"setup");return false}
   if((dist(weak,s.routes[weak.index])<1.81||a>.97)&&laneRisk(m,p,weak)<.78){
     offer(s,weak,"swing","分到弱侧","return");return true;
   }
   aim(s,p,4.93,-1.98,.7,"侧翼转移");return true;
 }
 place(s,0,5.07,1.77,.77,"换边接应");place(s,4,10.98,-6.84,.81,"沉到底角");
 place(s,1,7.95,-.79,.72,"高位接应");
 if(p===weak&&a<length&&left>1.46){
   if(m.coverage(weak)<.18&&deep(weak)&&range(weak)<8.24&&weak.shoot>78&&s.second<.26&&a>.19){
      shot(s,"弱侧空位");return true;
   }
   aim(s,p,6.47,-5.17,.61,"观察弱侧");return true;
 }
 if(p===weak&&left>2.42&&laneRisk(m,p,big)<.64&&s.choice>.38){
   offer(s,big,"swing","内线过渡","reverse");return true;
 }
 if(p===big&&a<length*.62&&left>1.23){
   aim(s,p,7.81,.51,.47,"高位策应");return true;
 }
 if(p!==point&&dist(p,point)>.9){
    offer(s,point,"swing","转回强侧","setup");return true;
 }
 stage(m,s,"setup");return false;
}
function setupPlay(m,s,p,point,big,wing,weak,safety){
 const a=now(m,s),d=range(p),mark=s.routes[point.index],toGo=s.actionAt-m.posTime;
 if(d<3.72||p!==point){stage(m,s,"finish");return false}
 // A coach sees the same green light as a human ball handler.
 if(toGo>0&&a<7.8){
   const sweep=.5+.5*Math.sin(a*1.24-.81);
   const lane=s.kind==="rim"?3.23+sweep*1.77:-2.44+3.34*sweep;
   const x=RIM-Math.sqrt(7.85**2-lane**2);
   place(s,4,6.41+.61*sweep,-5.31,.76,"外线换位");
   place(s,3,10.84+sweep,-6.85);
   if(a>2.76&&toGo>1.26&&m.coverage(p)<.25&&deep(p)&&d<8.3&&p.shoot>76&&s.choice>.73){
      shot(s,"防守放空 · 出手");return true;
   }
   aim(s,p,x,lane,.62,planLabel(m,s));return true;
 }
 if(dist(p,mark)>1.03&&a<1.71&&m.clock>3.8&&!m.human(p)){
   aim(s,p,mark.x*s.dir,mark.z*s.side,.838,"落位发起");return true;
 }
 stage(m,s,s.kind==="pick"?"ballScreen":s.kind==="arc"?"downScreen":s.kind==="drive"?"attackGap":
    s.kind==="rim"?"feed":"elbow");return false;
}
function planLabel(m,s){
 return m.timed&&m.period>=m.cfg.periods&&m.time<37&&m.score[s.t]>m.score[1-s.t]?"控时间":"重新拉开";
}
function pick(m,s,p,point,big,wing,weak,safety){
 const a=now(m,s),def=chosenDefense(m,1-s.t);
 if(p!==point){stage(m,s,"finish");return false}
 const spot=s.screenSpot??={x:clamp(p.x*s.dir+1.12,4.83,7.79),z:clamp(p.z*s.side+1.03,-2.99,3.73)};
 const {x,z}=spot;
 if(s.stage==="ballScreen"){
    const planted=mesh(m,s,big,point,x,z,false);
    if(!planted&&a<2.19&&m.clock>2.92){
      aim(s,p,x-1.25,z-1.15,.56,"等掩护落位");return true;
    }
    stage(m,s,"use");return false;
 }
 if(s.stage==="use"){
    mesh(m,s,big,point,x,z,true);
    if(a<.58&&dist(p,{x:x*s.dir,z:(z+1.57)*s.side})>.49){
       aim(s,p,x+.08,z+1.67,.986,"绕过掩护");return true;
    }
    if(!s.exchanged)screenExchange(m,s,point,big);
    s.pop=big.shoot>75&&(def==="drop"||def==="switch"&&s.choice<.21);
    if(big.uid!==m.lock?.uid){big.pick=0;big.roll=s.pop?0:2.31}
    s.mesh.on=false;stage(m,s,"roll");return false;
 }
 const inside=range(big),d=range(p),pressure=m.coverage(p),space=m.coverage(big);
 const path=laneRisk(m,p,big),shootBig=s.pop;
 const short=def==="trap"&&!shootBig;
 place(s,1,shootBig?5.52:short&&a<.92?8.76:11.72,shootBig?-2.91:short&&a<.92?-.8:-1.24,.999,shootBig?"外弹":short?"短顺下":"顺下");
 if(shootBig)place(s,4,8.57,-6.76,.85,"拉开");
 const separation=dist(p,big);
 if(a>.21&&separation>1.65&&path<.78&&(
   shootBig&&deep(big)&&space<.57||
   !shootBig&&(inside<3.05&&space<.71||inside<4.77&&space<.47||short&&inside<5.28&&space<.64)||
   !shootBig&&pressure>.45&&space<pressure-.14&&inside<4.82)){
   offer(s,big,shootBig?"pop":"roll",shootBig?"挡拆外弹":short?"夹击 · 短顺下":"传给顺下内线","finish");
   return true;
 }
 if(a<.38&&def==="drop"&&p.shoot>=72&&deep(p)&&d<8.45&&pressure<.43&&s.choice<.69){
    shot(s,"对手沉退 · 急停三分");return true;
 }
 if(a>.44&&pressure>.42&&kick(m,s,p))return true;
 if(a>.42&&d<6.11&&pressure<.48&&s.choice<.27&&(p.mid??p.shoot)>71){
    shot(s,"绕掩护急停");return true;
 }
 if(a>1.55||d<3.46||a>1.03&&pressure>.46){stage(m,s,"finish");return false}
 const shift=a<.5?1.98:2.64;
 aim(s,p,Math.min(10.47,x+2.84),clamp(z+shift,.9,4.21),a<.6?.81:.55,shootBig?"观察外弹":"读顺下路线");return true;
}
function downScreen(m,s,p,point,big,wing,weak,safety){
 const a=now(m,s),def=chosenDefense(m,1-s.t);
 if(p!==point){stage(m,s,"finish");return false}
 const dx=9.29,dz=4.59;
 if(s.stage==="downScreen"){
   const planted=mesh(m,s,big,wing,dx,dz,false);
   if(a<1.89&&(dist(wing,s.routes[wing.index])>2||!planted)&&m.clock>3.47){
      aim(s,p,4.84,1.15,.61,"内线下掩护");return true;
   }
   const man=marking(m,wing);
   // A top-lock overplays the exit towards the arc. Cut behind that
   // defender; if he trails the screen, curl or flare into the gap.
   const sealed=man&&man.z*s.side>4.81&&man.x*s.dir<wing.x*s.dir-.28;
   s.flare=def==="chase"||sealed&&s.choice<.38?"back":
      def!=="drop"&&s.choice<.27?"curl":"arc";
   stage(m,s,"flare");return false;
 }
 if(a<.85)mesh(m,s,big,wing,dx,dz,true);
 else{if(s.mesh)s.mesh.on=false;place(s,1,10.38,-1.62,.76,"清空强侧")}
 const back=s.flare==="back",curl=s.flare==="curl";
 if(back)place(s,2,11.93,.94,1,"反跑切入");
 else if(curl)place(s,2,8.17,2.79,1,"内切兜出");
 else place(s,2,6.57,5.05,.986,"兜出三分");
 const d=range(wing),space=m.coverage(wing),lane=laneRisk(m,p,wing);
 if(a>.38&&dist(p,wing)>1.7&&(lane<.82&&
     (back&&d<3.39||curl&&d<5.85||!back&&!curl&&deep(wing)&&wing.x*s.dir<8.61)||a>1.48&&lane<.96)){
    offer(s,wing,"focus",back?"封上路 · 反跑":curl?"追防 · 内切":"射手兜出","finish");return true;
 }
 if(a>1.16&&dist(big,p)>1.54&&m.coverage(big)<.42&&space>.55&&laneRisk(m,p,big)<.67){
   offer(s,big,"slip","掩护人拆入","finish");return true;
 }
 if(a>2.29){stage(m,s,"finish");return false}
 aim(s,p,back?5.89:4.82,back?3.79:.89,.7,back?"等反跑切入":"等射手借掩护");return true;
}


function post(m,s,p,point,big,wing,weak,safety){
 const a=now(m,s);
 if(s.stage==="feed"){
   if(p===big){stage(m,s,"split");return false}
   place(s,1,10.91,2.06,.88,"低位要球");
   if(range(big)<3.97&&dist(big,p)>1.76&&(laneRisk(m,p,big)<.68||a>1.24)){
      offer(s,big,"focus","吊入低位","split");return true;
   }
   if(a>2.22){stage(m,s,"finish");return false}
   aim(s,p,7.52,5.91,.79,"侧翼找传球角度");return true;
 }
 if(p!==big){stage(m,s,"finish");return false}
 place(s,0,5.09,.04,.87,"退回弧顶");
 place(s,2,11.58,-.93,.971,"空切");
 place(s,3,7.43,-6.23,.85,"弱侧接应");
 place(s,4,5.91,-3.93);
 if(a>.197&&s.help){
   if(range(wing)<2.91&&m.coverage(wing)<.49&&laneRisk(m,p,wing)<.69&&dist(wing,p)>1.52){
     offer(s,wing,"cut","低位分空切","finish");return true;
   }
   if(kick(m,s,p))return true;
 }
 if(a>.83||range(p)<1.64||m.coverage(p)<.28){
   stage(m,s,"finish");return false;
 }
 aim(s,p,11.71,1.58,.38,"低位背打");s.backDown=true;return true;
}
function elbow(m,s,p,point,big,wing,weak,safety){
 const a=now(m,s);
 if(s.stage==="elbow"){
    place(s,1,7.58,2.27,.94,"肘区策应");place(s,4,7.53,-2.46,.92,"弱侧肘区");
    if(dist(s.routes[big.index],big)<1.46&&dist(p,big)>1.28&&
       (laneRisk(m,p,big)<.66||a>1.19)){
       offer(s,big,"hub","给高位策应","handoff");return true;
    }
    if(a>2.26){stage(m,s,"finish");return false}
    aim(s,p,5.06,.09,.69,"双肘落位");return true;
 }
 if(p!==big){stage(m,s,"finish");return false}
 place(s,0,6.73,-5.75,.96,"清空强侧");place(s,4,11.26,-2.31,.9,"高低位");
 const denial=chosenDefense(m,1-s.t)==="chase"&&s.choice>.26;
 if(denial)place(s,2,11.86,1.2,1,"反跑");
 else place(s,2,6.38,3.04,1,"手递手");
 if(a>.31&&denial&&range(wing)<3.58&&laneRisk(m,p,wing)<.73){
    offer(s,wing,"cut","假手递手 · 反跑","finish");return true;
 }
 if(!denial&&dist(wing,p)<1.89&&a>.18){
    offer(s,wing,"handoff","手递手交接","curl");return true;
 }
 if(a>.64&&m.coverage(safety)<.3&&range(safety)<3.33&&laneRisk(m,p,safety)<.53){
    offer(s,safety,"cut","高低位连线","finish");return true;
 }
 if(a>2.13){stage(m,s,"finish");return false}
 aim(s,p,7.56,3.23,.51,denial?"阅读贴防":"等侧翼接球");return true;
}
function curl(m,s,p,point,big,wing,weak,safety){
 const a=now(m,s);
 if(p!==wing||a>.48){if(s.mesh)s.mesh.on=false;stage(m,s,"finish");return false}
 place(s,0,6.52,-5.38);place(s,4,11.32,-2.33);
 const link=s.link??={x:big.x*s.dir,z:big.z*s.side};
 mesh(m,s,big,wing,link.x,link.z,true);
 aim(s,p,6.27,.68,.92,"借身体掩护绕出");
 return true;
}
function gap(m,s,p,point,big,wing,weak,safety){
 const a=now(m,s);
 if(p!==point||range(p)<4.21||a>1.54){stage(m,s,"finish");return false}
 const mark=marking(m,p);
 if(s.firstDrive==null){
   // Drift to the short corner on the strong side, lift opposite the ball.
   s.firstDrive=mark&&mark.z*s.side<p.z*s.side+.29?1:-1;
 }
 const side=s.firstDrive;
 place(s,1,11.48,-side*2.58,.84,"底线潜伏");
 place(s,2,11.98,side*6.87,.95,"底角下沉");
 place(s,3,9.39,-side*6.75,.84,"弱侧上提");
 place(s,4,5.82,side*4.25,.78,"弧顶接应");
 if(a>.28&&kick(m,s,p))return true;
 if(a>.37&&range(p)<5.57&&m.coverage(big)<.26&&dist(p,big)>1.5&&range(big)<3.43&&laneRisk(m,p,big)<.63){
    offer(s,big,"cut","喂到篮下","finish");return true;
 }
 aim(s,p,a<.42?8.72:11.26,a<.42?side*2.22:side*.81,1,"突破第一道防线",a<.29&&mark&&dist(p,mark)<2?side:0);return true;
}
const actions={entry:enter,swing,return:swing,reverse:swing,setup:setupPlay,ballScreen:pick,use:pick,roll:pick,
   downScreen,flare:downScreen,feed:post,split:post,attackGap:gap,elbow,handoff:elbow,curl};
function changedHands(m,s,p){
 const called=s.waiting;
 const expected=called?.dest===p.uid;
 s.waiting=null;s.penetrate=null;s.burstAt=null;s.backDown=false;
 if(s.mesh)s.mesh.on=false;
 s.carrier=p.uid;
 if(p.uid===s.target)s.sent=true;
 if(expected&&called.how==="kick"){s.kick=true;s.kickTo=p.uid}
 stage(m,s,expected?called.next:p.uid===s.big&&s.kind==="rim"?"split":"finish");
 s.at=m.elapsed;
}
export function onDish(m,p,q){
 const s=m.route;
 if(!s?.managed||s.t!==p.team)return;
 const order=s.order;
 s.passes++;
 s.waiting=order?.dest===q.uid?order:null;
 if(!s.waiting&&s.stage==="entry"&&s.roles[0]===q.index)s.waiting={dest:q.uid,next:"entry",how:"outlet"};
 if(!s.waiting)return;
 const how=s.waiting.how;
 m.push("create",{team:p.team,kind:how,uid:q.uid});
 if(how==="handoff"){
    // An actual short transfer. The recipient can continue over the
    // screener's shoulder without waiting for a full-length chest pass.
    m.ball.wind=.068;m.ball.duration=.196;m.ball.height=.046;m.ball.handOff=true;
 }
}
export function readFive(m,p){
 if(!m.route?.managed||m.route.t!==p.team||m.route.version!==m.lineupVersion)m.route=start(m,p);
 const s=m.route;
 if(s.carrier!==p.uid)changedHands(m,s,p);
 if(m.elapsed<s.next&&s.order&&!p.charging&&!p.gather)return;
 if(p.charging||p.gather){s.decision=p.gather?"起步攻筐":"投篮";s.order=null;return}
 s.next=m.elapsed+.046;s.order=null;s.backDown=false;
 const men=s.roles.map(i=>m.teams[s.t][i]);
 helpRead(m,s,p);baseShape(s);
 if(Math.min(m.clock,m.time)<1.13){shot(s,"压哨出手",range(p)<2.36?"finish":"");return}
 if(p.pickup&&m.ball.t<p.pickup.duration*.68){
   if(p.x*s.dir<2.8)advanceShape(s,p.x*s.dir);
   hold(s,p,"接稳来球");return;
 }
 const manual=m.pickPlay;
 if(manual?.leader===p&&manual.end>m.elapsed){
   if(!manual.set){hold(s,p,"等待掩护");return}
   const side=manual.side||s.side;
   aim(s,p,manual.x*s.dir+.6,(manual.z+side*1.62)*s.side,.91,"借掩护突破");return;
 }
 if(m.posTime>s.release+3.66&&s.stage!=="finish"&&p.x*s.dir>1.42)stage(m,s,"finish");
 for(let cycle=0;cycle<5;cycle++){
   const action=actions[s.stage];
   if(!action)break;
   if(action(m,s,p,...men))return;
 }
 motor(m,s,p);
}
// Keep passing and shooting decisions under the human player's control.
// The off-ball group still executes the selected action.
export function runFive(m,p){
 const s=m.route,a=s?.order;
 if(!a||s.t!==p.team||s.carrier!==p.uid){m.move(p,0,0,false,1,false);return true}
 const dest=s.routes[p.index];
 if(a.kind==="shot"){
   const d=range(p),guard=marking(m,p)||m.nearest(p,1-p.team);
   const side=a.style==="euro"&&guard?p.z>guard.z?1:-1:0;
   m.beginShot(p,!!a.style||d<1.84,side);
   if(!p.gather)m.move(p,0,0,false,1,false);
 }else if(a.kind==="pass"){
   const target=find(m,p.team,a.dest);
   if(!target||target===p||p.pickup||p.fumble>0||p.skill>.183||p.pass>.12){
     m.move(p,0,0,false,1,false);return true;
   }
   m.passTo(p,target);m.move(p,0,0,false,1,false);
 }else{
   if(a.burst&&!s.burstAt&&p.cool<=0&&!p.pickup&&p.pass<=0&&!p.gather){
      s.burstAt=m.elapsed;
      m.crossover(p,s.dir,a.burst*s.side,s.choice<.18);
   }
   if(dest)m.to(p,dest,dest.speed,false);
   if(s.backDown){
      const defender=marking(m,p);
      p.facing=defender?Math.atan2(p.x-defender.x,p.z-defender.z):Math.atan2(-s.dir,-p.z*.21);
   }
 }
 return true;
}
export function runRoute(m,p){
 const s=m.route,spot=s?.routes?.[p.index];if(!spot||s.t!==p.team)return false;
 if(p.pick>0){m.move(p,0,0,false,1,true);return true}
 if(p.roll>0&&s.stage!=="roll"&&s.stage!=="finish")return false;
 let x=spot.x,z=spot.z;
 const gain=spot.task==="掩护"||spot.task==="手递手"?0:
   spot.task==="拉开"||spot.task==="回传点"?1:.53;
 // Local avoidance keeps adjacent cutters from trying to occupy a single
 // passing lane. Preserve screen contact and do not move the carrier.
 if(gain>0)for(const mate of m.teams[p.team]){
    if(mate===p)continue;
    const dx=p.x-mate.x,dz=p.z-mate.z,r2=dx*dx+dz*dz;
    if(r2>9.93||r2<.0001)continue;
    const r=Math.sqrt(r2),magnitude=gain*clamp((2.28-r)*1.17,0,1.72)/r;
    x+=dx*magnitude;z+=dz*magnitude;
    if(spot.task!=="拉开"&&spot.task!=="落位"||Math.abs(spot.x-p.x)<1.35)continue;
    const dx2=dx+(p.vx-mate.vx)*.235,dz2=dz+(p.vz-mate.vz)*.235;
    if(dx2*dx2+dz2*dz2>3.37)continue;
    const sign=dz2>.12?1:dz2<-.12?-1:p.index>mate.index?1:-1;
    z+=sign*2.53;
    if(dx*dir(p.team)<0)x-=dir(p.team)*.62;
 }
 m.to(p,{x:clamp(x,-13.51,13.51),z:clamp(z,-7.1,7.1)},spot.speed,true);return true;
}
