import test from "node:test";
import assert from "node:assert/strict";
import {MatchTape} from "../src/tape.js";
import {packFilm,unpackFilm,summary} from "../src/film-store.js";
import {Replay} from "../src/replay.js";
import {Match} from "../src/simulation.js";

test("Whole-minute film blocks survive structured cloning without sharing a live graph",()=>{
 const m=new Match({seed:99,period:120,players:0,liveBench:true}),tape=new MatchTape(m);
 for(let i=0;i<7513;i++){
    tape.advance(m);m.drain();
    if(i===1122){m.plans[0].offense="pick";tape.commit(m)}
 }
 const {parts,meta}=packFilm(tape,summary(m,{arena:"main"},0));
 const saved=unpackFilm(meta,parts.map(part=>structuredClone(part)));
 const preview=saved.stage();
 assert.equal(parts.length,3);assert.equal(preview.owner,preview.all[preview.owner.id]);
 assert.notEqual(preview.owner,tape.keys[0].state.owner);assert.equal(preview.teams[0][0],preview.squads[0][0]);
 for(const at of [0,1123,1800,7199,7200,7201,4317,3601,3599,3600,7513]){
   assert.deepEqual(saved.read(at),tape.read(at));
 }
 assert.throws(()=>unpackFilm({...meta,version:0},parts));
 assert.throws(()=>unpackFilm(meta,parts.slice(1)));
 const truncated=structuredClone(parts);truncated[1].keys.splice(2,1);
 assert.throws(()=>unpackFilm(meta,truncated));
});
test("A-B loops preserve overshoot at non-integer speed and cancel on an out-of-range seek",()=>{
 const r=new Replay({periods:[{at:0,label:"Q1"}],length:501},true,true);
 r.seek(91);assert.equal(r.mark("in"),true);
 r.seek(54);assert.equal(r.mark("out"),false);
 r.seek(111);assert.equal(r.mark("out"),true);
 r.speed=1.5;assert.equal(r.step(.5),false);assert.equal(r.at,96);
 r.seek(0);assert.equal(r.repeat,false);
 r.mark("repeat");assert.equal(r.at,91);r.mark("clear");
 assert.equal(r.inPoint,null);assert.equal(r.outPoint,null);assert.equal(r.repeat,false);
 r.seek(500);assert.equal(r.mark("in"),false);r.mark("repeat");assert.equal(r.at,0);
 r.speed=4;r.step(4.4);assert.ok(Math.abs(r.at-56)<1e-6);
});