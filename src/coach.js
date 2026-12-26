// Possession-level coaching simulation using named, non-animated roster records.
// Values model an original game; they are not official NBA ratings.
import {clamp,randomStream} from "./clubs.js";
import {clock} from "./simulation.js";
export const offenses=[["flow","均衡"],["arc","外线投射"],["rim","强攻篮下"],["pick","高位挡拆"]];
export const defenses=[["switch","换防"],["drop","收缩"],["chase","贴防外线"],["press","全场紧逼"]];
const avg=(players,fn)=>players.reduce((s,p)=>s+fn(p),0)/players.length;
const inside=p=>/C/.test(p.pos)?1:/F/.test(p.pos)?.58:.08;
const shooting=p=>.83*p.off+.17*p.ovr;
const perimeter=p=>1-inside(p);
const big=p=>clamp(((p.cm||198)-183)/32);
const impact=(p,k)=>p[k]-Math.max(0,76-p.energy)*.29;
const check=(line)=>line.length===5&&new Set(line).size===5;
const freshStats=()=>({pts:0,reb:0,ast:0,blk:0,stl:0,tov:0,fgm:0,fga:0,tpm:0,tpa:0,ftm:0,fta:0,pf:0,seconds:0,plus:0});
const label=q=>q<=4?"Q"+q:"OT "+(q-4);
const value=p=>p.s.pts+1.3*p.s.reb+1.7*p.s.ast+2*p.s.stl+1.9*p.s.blk-1.3*p.s.tov-.62*(p.s.fga-p.s.fgm);

export class CoachGame {
  constructor({clubs,rosters,starters,home=0,seed=Date.now(),level=1}){
    this.random=randomStream(seed);
    this.clubs=clubs;this.home=home;this.level=level;
    this.players=rosters.map((list,t)=>list.filter(p=>!p.injury).map(p=>({
      ...p,team:t,s:freshStats(),energy:100,starting:starters[t].includes(p.id)
    })).sort((a,b)=>b.ovr-a.ovr));
    this.active=this.players.map((list,t)=>starters[t].map(id=>list.find(p=>p.id===id)).filter(Boolean));
    if(!this.active.every(check))throw new Error("每队需五名健康首发。");
    this.opening=this.active.map(a=>[...a]);
    this.q=1;this.time=720;this.poss=home;this.score=[0,0];this.splits=[];
    this.fouls=[0,0];this.log=[];this.done=false;this.run=[0,0];
    this.prefer=null;this.attacks=["flow","flow"];this.guards=["switch","switch"];
    this.botPlan();this.note("开场跳球，"+clubs[this.poss].name+"率先进攻。");
  }
  get label(){return label(this.q)}
  get minutes(){return this.q<=4?12:5}
  get currentScore(){return this.score.join(" – ")}
  get outcome(){return this.score[0]>this.score[1]?0:1}
  get mvp(){return this.players[this.outcome].slice().sort((x,y)=>value(y)-value(x))[0]}
  bench(t){return this.players[t].filter(p=>!this.active[t].includes(p))}
  stats(t){
    const s=freshStats();
    for(const p of this.players[t])for(const k in s)s[k]+=p.s[k];
    return s;
  }
  note(text,side=-1,pts=0){
    this.log.push({q:this.q,clock:clock(this.time),text,side,pts,score:this.score.slice()});
  }
  eligible(p){return p.s.pf<6||this.players[p.team].filter(x=>x.s.pf<6).length<5}
  sub(t,i,p,quiet=false){
    const old=this.active[t][i];
    if(!old||!p||p.team!==t||!this.bench(t).includes(p)||!this.eligible(p)||this.done)return false;
    this.active[t][i]=p;
    if(this.prefer===old)this.prefer=null;
    if(!quiet)this.note(`${p.name} 替换 ${old.name} 上场。`,t);
    return true;
  }
  rotate(t,starters=false){
    if(this.done)return;
    const score=p=>p.ovr-Math.max(0,85-p.energy)*.48+Math.min(3,p.s.pts*.25)-Math.max(0,p.s.pf-4)*4;
    const pool=this.players[t].filter(p=>this.eligible(p)).sort((a,b)=>score(b)-score(a));
    const list=[];
    for(const starter of this.opening[t]){
      const available=pool.filter(p=>!list.includes(p));
      const best=available.slice().sort((a,b)=>score(b)-score(a)+6*(Math.abs(inside(a)-inside(starter))-Math.abs(inside(b)-inside(starter))))[0];
      list.push(starters&&available.includes(starter)?starter:best);
    }
    if(check(list)){
      this.active[t]=list;
      if(t===0&&!list.includes(this.prefer))this.prefer=null;
    }
  }
  weighted(list,weight){
    const weights=list.map(p=>Math.max(.01,weight(p)));
    let roll=this.random()*weights.reduce((s,v)=>s+v,0);
    for(let i=0;i<list.length;i++)if((roll-=weights[i])<=0)return list[i];
    return list.at(-1);
  }
  botPlan(){
    const diff=this.score[1]-this.score[0],late=this.q>=4&&this.time<140;
    this.attacks[1]=late&&diff< -3?"arc":this.guards[0]==="drop"&&this.random()<.48?"arc":
      this.guards[0]==="chase"&&this.random()<.45?"rim":offenses[Math.floor(this.random()*4)][0];
    this.guards[1]=this.attacks[0]==="arc"&&this.random()<.61?"chase":
      this.attacks[0]==="rim"&&this.random()<.55?"drop":defenses[Math.floor(this.random()*4)][0];
  }
  spend(dt){
    for(let t=0;t<2;t++)for(const p of this.players[t]){
      const playing=this.active[t].includes(p);
      if(playing)p.s.seconds+=dt;
      const intensity=this.guards[t]==="press"?1.36:1;
      p.energy=clamp(p.energy+dt*(playing?-.031*intensity:.064),10,100);
    }
    this.time-=dt;
  }
  points(p,n){
    const t=p.team;
    p.s.pts+=n;this.score[t]+=n;this.run[t]+=n;this.run[1-t]=0;
    for(const q of this.active[t])q.s.plus+=n;
    for(const q of this.active[1-t])q.s.plus-=n;
  }
  rebound(t){
    const strength=k=>avg(this.active[k],p=>.7*big(p)+impact(p,"def")*.012);
    const side=this.random()<clamp(.228+(strength(t)-strength(1-t))*.29,.14,.38)?t:1-t;
    const who=this.weighted(this.active[side],p=>.72+2*big(p)+.9*inside(p)+(p.snapshotStats?.[1]||3)*.23);
    who.s.reb++;
    this.poss=side;this.second=side===t;
    return who.name+(this.second?" 抢下前场篮板。":" 收下篮板。");
  }
  possession(){
    if(this.done)return;
    const t=this.poss,u=1-t,allow=this.active[t],defense=this.active[u],atk=this.attacks[t],guard=this.guards[u];
    const isLate=this.time<60&&this.q>=4;
    const delta=this.score[t]-this.score[u];
    const pace=isLate&&delta<0?-3:isLate&&delta>0?4:0;
    const dt=Math.min(this.time,Math.floor(this.second?4+this.random()*9:8+this.random()*15+pace));
    const old=this.time;this.spend(dt);
    this.poss=u;this.second=false;
    const shooter=this.weighted(allow,p=>{
      const usage=.54+(p.snapshotStats?.[0]??12)/14;
      const pref=p===this.prefer?2.35:1;
      const style=atk==="arc"?.61+perimeter(p):atk==="rim"?.7+inside(p):1;
      return Math.max(.42,usage+(impact(p,"off")-80)*.023)*style*pref;
    });
    const passer=this.weighted(allow.filter(p=>p!==shooter),p=>.8+perimeter(p)*1.12+(p.snapshotStats?.[2]||0)*.45);
    const guarder=this.weighted(defense,p=>(1.31-Math.abs(inside(p)-inside(shooter)))*Math.max(.2,p.energy/100));
    const off=.55*impact(shooter,"off")+.35*avg(allow,p=>impact(p,"off"))+.1*impact(passer,"ovr");
    const def=.5*impact(guarder,"def")+.5*avg(defense,p=>impact(p,"def"));
    const diff=clamp((off-def)*.0043,-.126,.127)+(t===this.home?.012:0)+(this.level-1)*(t?1:-1)*.023;
    const focused=shooter===this.prefer;
    shooter.energy=clamp(shooter.energy-(focused?.45:.24),10,100);
    const shooterName=shooter.name;
    const turnover=clamp(.119-(off-def)*.0018+(guard==="press"?.055:0)+(atk==="pick"?.022:0)+(focused?.027:0),.035,.26);
    if(this.random()<turnover){
      shooter.s.tov++;
      const steal=this.random()<.65;
      if(steal)guarder.s.stl++;
      this.note(steal?guarder.name+" 预判传球完成抢断。":shooterName+" 进攻失误。",steal?u:t);
    }else{
      const deep=this.random()<clamp(({flow:.37,arc:.61,rim:.17,pick:.32})[atk]+.21*(perimeter(shooter)-.55)
        +(isLate&&delta<=-3?.24:0),.04,.9);
      const atRim=!deep&&this.random()<(atk==="rim"?.81:atk==="pick"?.69:.51);
      const n=deep?3:2;
      const foul=this.random()<(deep?.034:atRim?.206:.105)+(guard==="press"?.032:0);
      const shot=deep?"三分":atRim?"攻框":"跳投";
      const read=guard==="drop"?(deep?.064:atRim?-.086:.016):guard==="chase"?(deep?-.066:.054):
        guard==="press"?.019:atk==="pick"?-.032:0;
      const finish=atRim?big(shooter)*.063-.019:deep?.08*(perimeter(shooter)-.6):0;
      const block=!foul&&this.random()<(deep?.018:atRim?.092:.05)*(.64+big(guarder));
      const chance=clamp((deep?.376:atRim?.673:.45)+diff+read+finish+(atk==="pick"?.027:0)
        -(focused?.015:0)-(foul?.208:0)-(old<=3?.12:0),.08,.94);
      const made=!block&&this.random()<chance;
      let text=shooterName+" "+shot;
      if(made||!foul){shooter.s.fga++;if(deep)shooter.s.tpa++}
      if(made){
        this.points(shooter,n);shooter.s.fgm++;if(deep)shooter.s.tpm++;
        if(this.random()<(atk==="pick"?.8:deep?.73:.55)){
          passer.s.ast++;text=passer.name+" 助攻，"+text;
        }
        text+="命中";
      }else if(block){guarder.s.blk++;text+="被 "+guarder.name+" 封盖"}
      else if(!foul)text+="偏出";
      let plus=made?n:0;
      if(foul){
        this.fouls[u]++;guarder.s.pf++;
        const shots=made?1:n;let good=0;
        for(let i=0;i<shots;i++)if(this.random()<clamp(.744+(shooting(shooter)-76)*.005,.56,.94))good++;
        shooter.s.fta+=shots;shooter.s.ftm+=good;
        if(good>0)this.points(shooter,good);plus+=good;
        text+=`造成犯规，${shots} 罚 ${good} 中`;
      }
      if(!made&&!foul&&this.time>0)text+="，"+this.rebound(t);
      else text+="。";
      this.note(text,t,plus);
      if(guarder.s.pf>=6&&!this.eligible(guarder)){
        const next=this.bench(u).find(p=>this.eligible(p));
        this.sub(u,defense.indexOf(guarder),next);
      }
    }
    if(this.time<=0)this.endPeriod();
    else if(Math.floor(old/120)!==Math.floor(this.time/120)){this.botPlan();this.rotate(1)}
  }
  endPeriod(){
    const old=this.splits.at(-1)?.total||[0,0];
    this.splits.push({q:this.q,pts:this.score.map((v,i)=>v-old[i]),total:this.score.slice()});
    this.note(this.label+" 结束。");
    if(this.q>=4&&this.score[0]!==this.score[1]){
      this.done=true;this.note("终场，"+this.clubs[this.outcome].name+"获胜。");return;
    }
    for(const p of this.players.flat())p.energy=clamp(p.energy+(this.q===2?17:9),10,100);
    this.q++;this.time=this.minutes*60;this.fouls=[0,0];this.second=false;
    this.poss=this.q===2||this.q===3?1-this.home:this.q===4?this.home:Math.floor(this.random()*2);
    this.rotate(1);this.botPlan();
  }
  advance(scope){
    const q=this.q,start=this.time;
    if(this.done)return;
    do{
      this.possession();
      if(this.q!==q&&scope!=="all")break;
      if(scope==="all"&&(this.time%90<14||this.q!==q&&this.time===this.minutes*60))this.rotate(0);
    }while(!this.done&&(scope==="all"||scope==="period"||scope==="two"&&this.time>start-120));
  }
  recap(){
    const h=this.home,a=1-h;
    const boxScore={};
    for(const p of this.players.flat())if(p.s.seconds){
      boxScore[p.id]={id:p.id,team:this.clubs[p.team].id,name:p.name,espn:p.espn,...p.s,three:p.s.tpm};
    }
    return {homeId:this.clubs[h].id,awayId:this.clubs[a].id,homeName:this.clubs[h].name,awayName:this.clubs[a].name,
      totalH:this.score[h],totalA:this.score[a],homeWin:this.outcome===h,boxScore,mvp:boxScore[this.mvp.id],
      quarters:this.splits.map(s=>({q:s.q,home:s.pts[h],away:s.pts[a]})),lines:this.log.filter(x=>x.pts||x.side===-1).map(x=>
        `${label(x.q)}　${x.clock}　${x.text}　${x.score[h]}–${x.score[a]}`)};
  }
}
