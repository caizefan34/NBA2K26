import {Match} from "../src/simulation.js";
import {CLUB} from "../src/clubs.js";
for(const difficulty of [0,1,2]){
 const dist=[];let shots=0,tally=[0,0],greens=0,wins=0,threes=0,made=0,blocked=0,steals=0;
 const games=18;
 for(let seed=0;seed<games;seed++){
 const m=new Match({seed,difficulty,players:1,clubs:[CLUB.GSW,CLUB.LAL]});
 let last=0;
 for(let i=0;i<60*510&&m.phase!=="final";i++){
 const p=m.units[0],o=m.owner,s={};
 if(o===p){
  if(m.phase==="free"||p.x>=5.05||Math.hypot(p.x-12.65,p.z)<7.7||m.posTime>4.4||p.charge>0)s.shoot=p.charge<(p.window?.optimal||.65)-.024;
  else if(m.phase==="live"){s.x=1;s.sprint=true;if(Math.abs(p.z)>1.55)s.z=p.z<0?1:-1}
 }else if(m.poss===1&&m.phase==="live"){
  s.screen=true;
  if(o&&Math.hypot(o.x-p.x,o.z-p.z)<1.2){
   if(o.charging)s.shoot=true;
   else if(m.elapsed-last>2){s.move=true;last=m.elapsed}
  }
 }
 m.step([s,{}]);
 }
 for(const e of m.shots.filter(b=>b.team===0&&!b.free)){
  if(e.kind==="完美出手")greens++;
  if(e.kind==="盖帽")blocked++;
  shots++;if(e.pts===3)threes++;
  if(e.made)made++;dist.push(e.pressure);
 }
 for(let t=0;t<2;t++)tally[t]+=m.score[t];
 if(m.score[0]>m.score[1])wins++;
 steals+=m.summary(0).stl;
 }
 const fmt=n=>+n.toFixed(2);
 console.log({difficulty,wins,games,perGame:tally.map(q=>fmt(q/games)),fg:fmt(made/shots),shots,greens,threes,blocked,steals,pressure:fmt(dist.reduce((s,n)=>s+n,0)/shots),open:dist.filter(n=>n<.26).length});
}