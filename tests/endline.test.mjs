import test from "node:test";
import assert from "node:assert/strict";
import {cameras,courtCommands} from "../src/views.js";
import {shotTime,gameTime} from "../src/timeboard.js";
import {Match} from "../src/simulation.js";
import {snap} from "../src/replay.js";
import {boardCue} from "../src/displays.js";

test("The six camera presets keep both players' commands screen-relative on each possession",()=>{
  assert.equal(new Set(cameras.map(v=>v[0])).size,6);
  const input=Object.freeze([Object.freeze({x:.25,z:-.9,pass:true,direct:3}),
    Object.freeze({x:-.6,z:0,shoot:true})]);
  for(const [mode] of cameras)for(const t of [0,1]){
    const mapped=courtCommands(input,mode,t);
    if(mode!=="baseline"){assert.equal(mapped,input);continue}
    assert.deepEqual(mapped[0],{x:t?-.9:.9,z:t?-.25:.25,pass:true,direct:3});
    assert.deepEqual(mapped[1],{x:0,z:t?.6:-.6,shoot:true});
    const forward=courtCommands([{x:0,z:-1}],"baseline",t)[0];
    assert.deepEqual(forward,{x:t?-1:1,z:0});
  }
});

test("Attacking up from either end reduces the distance to the correct basket",()=>{
  for(const t of [0,1]){
    const m=new Match({seed:311,players:2,n:1});
    m.reset(t,true);
    const p=m.owner,x0=p.x;
    for(let i=0;i<9;i++)m.step(courtCommands([{x:0,z:-1},{x:0,z:-1}],"baseline",t));
    assert.ok((p.x-x0)*(t?-1:1)>.09);
    assert.equal(p.z,0);
  }
});

test("Scoring LEDs follow the host in live and replayed road games",()=>{
  for(const homeSide of [0,1]){
    const m=new Match({homeSide});
    m.led=.87;m.lastScore={team:homeSide,points:3,dunk:false};
    const three=snap(m);assert.equal(boardCue(three),"THREE");
    m.lastScore={team:homeSide,points:2,dunk:true};
    assert.equal(boardCue(m),"SLAM");assert.equal(boardCue(snap(m)),"SLAM");
    m.lastScore.team=1-homeSide;assert.equal(boardCue(m),"");
    assert.equal(boardCue(snap(m)),"");assert.equal(boardCue(three),"THREE");
    m.led=0;m.poss=1-homeSide;m.clock=6.9;
    assert.equal(boardCue(m),"DEFENSE");m.time=5;
    assert.equal(boardCue(m),"");
  }
});

test("Backboard and HUD clocks keep tenths, survive fixed-step roundoff, and expire together",()=>{
  for(const [t,label] of [[121,"2:01"],[120.0000000001,"2:00"],[60,"1:00"],[59.9,"59.9"],[59.8999999,"59.9"],[.153,"0.2"],[.006,"0.1"],[0,"0.0"]])
    assert.equal(gameTime(t),label);
  const m=new Match({seed:10,period:60});
  for(const [t,label] of [[24,"24"],[23.000000001,"23"],[5,"5"],[4.91,"5"],[4.9,"4.9"],[2.14,"2.2"],[.002,"0.1"],[0,"0.0"]]){
    m.clock=t;assert.equal(shotTime(m),label);
  }
  m.clock=m.time=3.1;assert.equal(shotTime(m),"—");
  m.clock=3.3;assert.equal(shotTime(m),"—");
  m.phase="free";assert.equal(shotTime(m),"FT");
  m.phase="live";m.cfg.practice=true;assert.equal(shotTime(m),"—");
  m.cfg.practice=false;m.cfg.to=11;assert.equal(shotTime(m),"3.3");
});
