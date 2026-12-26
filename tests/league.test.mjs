import {readFileSync} from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";

function context() {
  const saves = new Map();
  const ctx=vm.createContext({window:{},localStorage:{
    getItem:k=>saves.get(k),setItem:(k,v)=>saves.set(k,v)
  }});
  for(const file of ["rosters","data","playoff-schedule","broadcast","engine","save"])
    vm.runInContext(readFileSync(file+".js","utf8"),ctx);
  return ctx.window;
}
const {GameEngine, DynastySave, Broadcast}=context();
function season(id="NYK"){ const e=new GameEngine();e.newGame(id);return e; }

test("every team gets 41 home and 41 away fixtures, 29 opponents, no self matchup",()=>{
  const e=season(), home={}, away={}, pairs={};
  for(let index=0;index<82;index++){
    const list=e.fixtures(index);
    assert.equal(new Set(list.flatMap(g=>[g.home,g.away])).size,30);
    for(const g of list){
      assert.notEqual(g.home,g.away);
      home[g.home]=(home[g.home]||0)+1;
      away[g.away]=(away[g.away]||0)+1;
      (pairs[g.home]??=new Set()).add(g.away);
    }
  }
  for(const t of Object.keys(e.state.league)){
    assert.equal(home[t],41);assert.equal(away[t],41);
    assert.equal(pairs[t].size,29);
  }
});
test("manual results, commentary and bulk simulation share a calendar",()=>{
  const e=season();
  assert.equal(e.userTeam().wins,0);
  const g=e.nextGame(), home=g.home==="NYK";
  e.finishGame(g.key,home?38:21,home?21:38);
  assert.equal(e.userTeam().wins,1);
  assert.throws(()=>e.finishGame(g.key,80,90));
  assert.throws(()=>e.finishGame(e.nextGame().key,11,11));
  e.simNextUserGame();e.simWeek();
  assert.equal(e.state.gamesPlayed,3);
  for(const t of Object.values(e.state.league))assert.equal(t.wins+t.losses,3);
  for(let i=3;i<82;i++) {
    const next=e.nextGame();
    const h=next.home==="NYK";
    e.finishGame(next.key,h?50:40,h?40:50);
  }
  assert.equal(e.state.phase,"playoffs");
  assert.ok(e.state.achievements.includes("win_streak_5"));
  const rec=e.userTeam().wins;
  const first=e.nextGame();
  e.simNextUserGame();
  assert.equal(e.userTeam().wins,rec);
  assert.equal(e.nextGame().gameNum,2);
  assert.equal(e.state.playoffs.masterSchedule.filter(g=>g.played).length,8);
  assert.notEqual(e.nextGame().key,first.key);
  assert.equal(e.state.playoffs.currentDate,e.nextGame().date);
});
test("three seasons sim to completion with 1230 wins and 15 series per year",()=>{
  const e=season("SAS");
  for(let yr=0;yr<3;yr++){
    for(let i=0;i<28;i++) e.simWeek();
    assert.equal(e.state.phase,"playoffs");
    const teams=Object.values(e.state.league);
    for(const t of teams) assert.equal(t.wins+t.losses,82);
    assert.equal(teams.reduce((s,t)=>s+t.wins,0),1230);
    let count=0;
    while(e.state.phase==="playoffs" && ++count<=28) e.simPlayoffRound();
    assert.ok(count>=16 && count<=28);
    assert.equal(e.state.season,2027+yr);
    assert.equal(e.state.archive.at(-1).history.length,15);
    assert.equal(e.state.gamesPlayed,0);
  }
});
test("broadcast totals match quarters and actual scoring players",()=>{
  const e=season();
  for(let i=0;i<120;i++){
    const b=Broadcast.generate(e,"NYK","BOS");
    assert.notEqual(b.totalH,b.totalA);
    for(const [side,id,total] of [["home","NYK",b.totalH],["away","BOS",b.totalA]]){
      assert.equal(b.quarters.reduce((sum,q)=>sum+q[side],0),total);
      assert.equal(Object.values(b.boxScore).filter(p=>p.team===id).reduce((sum,p)=>sum+p.pts,0),total);
    }
    assert.equal(b.mvp.team,b.homeWin?"NYK":"BOS");
  }
});
test("save, reload and resolve real pending decisions, with one draft per year",()=>{
  const e=season();
  e.triggerAgentEvent();
  const blob=DynastySave.exportJson(e.state);
  const f=new GameEngine();f.loadState(DynastySave.importJson(blob));
  assert.equal(f.state.decisions.length,2);
  f.state.decisions[1].options[0].fn();
  f.state.decisions[0].options[1].fn();
  assert.equal(f.state.decisions.length,0);
  const n=f.userTeam().roster.length;
  f.draftPlayer("DR_0");f.draftPlayer("DR_1");
  assert.equal(f.userTeam().roster.length,n+1);
  DynastySave.save(1,f.state);f.simWeek();DynastySave.save(0,f.state);
  assert.equal(DynastySave.load(0).gamesPlayed,3);
  assert.equal(DynastySave.load(1).gamesPlayed,0);
  assert.throws(()=>DynastySave.importJson('{"state": {}}'));
});
test("legacy table is preserved but v1 random games do not contaminate opening night",()=>{
  const e=season();
  e.userTeam().wins=53;e.userTeam().losses=29;
  const s=JSON.parse(DynastySave.exportJson(e.state)).state;
  delete s.calendarVersion;
  const f=new GameEngine();f.loadState(s);
  assert.equal(f.state.legacyTable.find(t=>t[0]==="NYK")[1],53);
  assert.equal(f.userTeam().wins,0);
});
test("526 unique NBA roster entries, crew and draft pools stay separate",()=>{
  const e=season("PHI"),teams=Object.values(e.state.league);
  const roster=teams.flatMap(t=>t.roster);
  assert.equal(teams.length,30);
  assert.equal(roster.length,526);
  assert.equal(new Set(roster.map(p=>p.espn)).size,526);
  assert.equal(roster.filter(p=>p.snapshotStats).length,496);
  assert.equal(roster.filter(p=>p.realSalary).length,312);
  for(const p of roster)assert.ok(Number.isFinite(p.salary)&&p.salary>0);
  for(const p of [...e.state.freeAgents,...e.state.draftProspects])assert.ok(!roster.some(q=>p.name===q.name));
  assert.ok(e.userTeam().roster.some(p=>p.name==="LeBron James"));
  assert.equal(e.getTeam("LAL").roster.some(p=>p.name==="LeBron James"),false);
  assert.equal(e.getTeam("LAL").roster.find(p=>p.name==="Luka Doncic").jersey,"77");
});

test("regular and playoff ledgers equal each box, survive JSON reload, reset at next opener",()=>{
 const e=season("LAL"),s=e.state;
 e.simNextUserGame();
 for(let j=0;j<28;j++)e.simWeek();
 assert.equal(s.book.length,82);
 assert.equal(s.book.filter(g=>g.homeId==="LAL").length,41);
 const check=rows=>{
   for(const g of rows){
     assert.ok(g.homeId==="LAL"||g.awayId==="LAL");
     for(const i of [0,1]){
       const total=i?g.awayScore:g.homeScore;
       assert.equal(g.players[i].reduce((sum,p)=>sum+p[2],0),total);
       assert.equal(g.periods.reduce((sum,p)=>sum+p[i],0),total);
       assert.ok(g.players[i].every(p=>p[2]===2*p[5]+p[7]+(p[8]||0)));
     }
   }
 };
 check(s.book);
 const f=new GameEngine();
 f.loadState(DynastySave.importJson(DynastySave.exportJson(s)));
 assert.equal(JSON.stringify(f.state.book),JSON.stringify(s.book));
 for(let i=0;i<32&&f.state.season===2026;i++)f.simPlayoffRound();
 assert.equal(f.state.season,2027);
 const post=f.state.book.filter(g=>g.post);
 assert.ok(post.length<=28);
 check(post);
 f.simNextUserGame();
 assert.equal(f.state.book.length,1);
 assert.equal(f.state.book[0].season,2027);
 assert.equal(f.state.book[0].num,1);
});
test("a mismatched recap is rejected before the fixture can be consumed",()=>{
 const e=season("BOS"),g=e.nextGame(),r=Broadcast.generate(e,g.home,g.away);
 assert.throws(()=>e.finishGame(g.key,r.totalH,r.totalA,"执教",{...r,awayId:"other"}));
 assert.equal(e.state.gamesPlayed,0);assert.equal(e.state.book.length,0);
 e.finishGame(g.key,r.totalH,r.totalA,"执教",r);
 assert.equal(e.state.book[0].source,"执教");
 assert.equal(e.state.book[0].players[0].length,8);
 assert.equal(e.state.book[0].players[1].length,8);
});

test("trade preview uses proposal eligibility without altering the season",()=>{
 const e=season("GSW"),a=e.userTeam(),b=e.getTeam("BOS");
 a.roster[1].salary=3;b.roster[1].salary=8;
 const snapshot=JSON.stringify(e.state),x=a.roster[1].id,y=b.roster[1].id;
 assert.equal(e.checkTrade("BOS",[x],[y]).ok,true);
 for(const [mine,theirs] of [[[x],[]],[[x,x],[y]],[[x],["gone"]],[["gone"],[y]]]){
   const result=e.checkTrade("BOS",mine,theirs);
   assert.equal(result.ok,false);
   assert.equal(e.proposeTrade("BOS",mine,theirs).msg,result.msg);
 }
 assert.equal(JSON.stringify(e.state),snapshot);
 b.roster[1].salary=8.01;
 assert.equal(e.checkTrade("BOS",[x],[y]).ok,false);
});