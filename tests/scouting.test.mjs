import test from "node:test";
import assert from "node:assert/strict";
import {CLUB} from "../src/clubs.js";
import {matchRoster} from "../src/players.js";
import {ability,skills} from "../src/scouting.js";
import {Match,shotWindow} from "../src/simulation.js";
import {beginPass} from "../src/handling.js";
import {reboundValue} from "../src/boards.js";
globalThis.window={};
await import("../rosters.js");
const {pool,starters,directory}=await import("../src/league.js");
const {details}=window.NBA_SNAPSHOT;
const make=id=>matchRoster(CLUB[id],starters(pool[id]),pool[id],details);
const attr=p=>ability(p,details[p.espn]);
test("Each marker uses the ratings shown in its file, grouped by identity, not by jersey or rotation slot",()=>{
 const byId=new Map(directory.map(p=>[p.espn,p])),source={};
 for(const id of Object.keys(pool)){
   for(const p of make(id)){
     const q=byId.get(p.espn);
     assert.equal(q.name,p.fullName);
     const data=attr(q);
     assert.equal(p.current,q.snapshotStats?.[3]??null);
     assert.equal(p.uid,id+"-"+q.espn);
     assert.equal(p.backName,details[q.id].shirt);
     for(const [k] of skills){
       assert.equal(p[k],data[k]);assert.ok(Number.isInteger(p[k])&&p[k]>=48&&p[k]<=99);
     }
     assert.ok(p.name&&p.tag&&p.number&&p.usage>0);
     source[p.season]=(source[p.season]||0)+1;
   }
 }
 assert.deepEqual(source,{"本季样本":496,"上季样本":18,"位置估算":12});
});
test("Splits distinguish perimeter volume, rim protection and passing, including the effect of dynasty development",()=>{
 const rating=name=>attr(directory.find(p=>p.name===name));
 const a=rating("Stephen Curry"),b=rating("Rudy Gobert"),c=rating("Nikola Jokic");
 assert.ok(a.shoot>b.shoot+23&&a.tendency>b.tendency+.3&&b.rimDef>a.rimDef+16);
 assert.ok(c.creation>b.creation+15&&c.glass>a.glass+15);
 const p=directory.find(p=>p.ovr===74),d=attr(p);
 const e=attr({...p,off:p.off+5,def:p.def+7,ovr:p.ovr+4});
 assert.ok(e.finish>d.finish&&e.shoot>d.shoot&&e.glass>d.glass);
});
test("Pass speed, reach on rebounds and timing windows actually consume individual skills",()=>{
 const m=new Match({clubs:[CLUB.GSW,CLUB.LAL],rosterSheets:[make("GSW"),make("LAL")],seed:44});
 const p=m.owner,q=m.teams[0][1],x=p.x,z=p.z;
 p.creation=50;const slow=beginPass(m,p,q,false).duration;
 p.creation=95;assert.ok(beginPass(m,p,q,false).duration<slow);
 p.glass=92;const high=reboundValue(m,p,{x,z,y:1,t:.42});
 p.glass=55;assert.ok(reboundValue(m,p,{x,z,y:1,t:.42})<high);
 p.x=7.55;p.z=0;p.mid=54;const a=shotWindow(p);p.shoot=99;
 assert.deepEqual(shotWindow(p),a);p.mid=96;assert.ok(shotWindow(p).tolerance>a.tolerance);
});
