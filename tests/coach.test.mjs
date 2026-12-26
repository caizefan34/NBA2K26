import {strict as assert} from "node:assert";
import test from "node:test";
import {CoachGame,offenses,defenses} from "../src/coach.js";
import {CLUB,CLUBS} from "../src/clubs.js";
globalThis.window={};
await import("../rosters.js");
const {pool,starters}=await import("../src/league.js");
function game(seed=23,home=0){
  const clubs=[CLUBS[seed%30],CLUBS[(seed+17)%30]];
  const rosters=clubs.map(c=>pool[c.id]);
  return new CoachGame({clubs,rosters,home,seed,starters:rosters.map(r=>starters(r).map(p=>p.id))});
}
test("coach rotations respect bench, foul-outs, focus, and quarter clocks",()=>{
  const m=game();const out=m.active[0][2],incoming=m.bench(0)[1];
  assert.ok(!m.sub(0,0,m.active[0][4]));
  assert.ok(!m.sub(0,1,m.bench(1)[0]));
  m.advance("one");assert.ok(m.time<720&&m.time>=696);
  m.prefer=out;
  assert.ok(m.sub(0,2,incoming));assert.equal(m.prefer,null);
  out.s.pf=6;assert.ok(!m.sub(0,2,out));
  m.rotate(0,true);assert.ok(!m.active[0].includes(out));
  m.advance("two");assert.ok(m.time<600&&m.time>=550);
  m.advance("period");assert.equal(m.q,2);assert.equal(m.time,720);
  assert.equal(m.stats(0).seconds,3600);
});
test("every club, strategy and home assignment: totals, shots, fouls, time and recap agree",()=>{
  for(let seed=0;seed<120;seed++){
    const m=game(seed,seed%2);
    m.attacks[0]=offenses[seed%4][0];m.guards[0]=defenses[Math.floor(seed/4)%4][0];
    m.advance("all");assert.ok(m.done);assert.notEqual(m.score[0],m.score[1]);
    assert.equal(m.splits.length,m.q);
    const b=m.recap();
    assert.equal(b.totalH,m.score[m.home]);
    assert.equal(b.totalA,m.score[1-m.home]);
    assert.equal(b.mvp.team,m.clubs[m.outcome].id);
    for(const t of [0,1]){
      const s=m.stats(t);
      assert.equal(s.seconds,5*(4*720+(m.q-4)*300));
      assert.equal(m.splits.reduce((v,q)=>v+q.pts[t],0),m.score[t]);
      assert.equal(s.pts,m.score[t]);assert.equal(2*s.fgm+s.tpm+s.ftm,s.pts);
      assert.equal(s.plus,5*(s.pts-m.score[1-t]));assert.ok(s.ast<=s.fgm);
      assert.ok(s.ftm<=s.fta&&s.fgm<=s.fga&&s.tpm<=s.tpa);
      assert.equal(m.log.filter(l=>l.side===t).reduce((v,l)=>v+l.pts,0),s.pts);
      assert.ok(m.players[t].every(p=>p.energy<=100&&p.energy>=10&&p.s.pf<=6));
    }
  }
});
test("tied fourth periods keep going, completed games are immutable to advance",()=>{
  const m=game(0,1);m.q=4;m.time=0;m.endPeriod();
  assert.equal(m.q,5);assert.equal(m.time,300);
  m.advance("all");
  const score=m.score.slice();assert.notEqual(score[0],score[1]);m.advance("one");assert.deepEqual(m.score,score);
});
