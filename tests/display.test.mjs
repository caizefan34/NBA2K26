import test from "node:test";
import assert from "node:assert/strict";
import {dockSide} from "../src/hud-layout.js";
import {drape,panels,neck,underArm} from "../src/garment.js";
import {shirtLabel,shortName} from "../src/players.js";

test("a jersey is sewn at the sides and shoulders but open at the hem, sleeves and neckline",()=>{
 let joined=0,open=0;
 for(let i=0;i<=128;i++){
   const t=i/128,v=t*2-1;
   for(const [u,s,sewn] of [[v,1,Math.abs(v)>=neck],[-1,t,t<=underArm||t===1],[1,t,t<=underArm||t===1],[v,0,Math.abs(v)===1]]){
     const gap=drape(u,s,1).distanceTo(drape(u,s,-1));
     if(sewn){assert.ok(gap<1e-9,"seam "+u+","+s);joined++}
     else {assert.ok(gap>1e-5,"opening "+u+","+s);open++}
   }
 }
 assert.ok(open>185&&joined>175);
});
test("both sides of a uniform read left to right, including the wrapped back print",()=>{
 const g=panels(),{uv,position,normal}=g.attributes;
 const size=uv.count/2;
 assert.equal(size,97*81);assert.equal(g.index.count,96*80*12);
 for(let i=0;i<size;i++){
   assert.ok(Math.abs(uv.getX(i)+uv.getX(i+size)-.5)<1e-6);
   assert.equal(uv.getY(i),uv.getY(i+size));
   for(const k of [i,i+size]){
     assert.ok(normal.getZ(k)*(k<size?1:-1)>=-.0001);
     assert.ok([0,1,2].every(c=>Number.isFinite(position.array[k*3+c])));
   }
 }
 const center=97*40+48;
 assert.equal(uv.getX(center),.5);assert.equal(uv.getX(center+size),0);
 assert.ok(uv.getX(center+size-1)>uv.getX(center+size+1));
 g.dispose();
});
test("the score avoids the near corner, holds on a tie and prioritizes the ball",()=>{
 const mark=(x,weight=1,y=699)=>({x,y,r:21,h:125,weight});
 const dock=(side,...m)=>dockSide(side,1280,720,{w:358,h:70},m);
 assert.equal(dock(false,mark(988)),true);
 assert.equal(dock(true,mark(300)),false);
 assert.equal(dock(true,mark(300),mark(1250)),true);
 assert.equal(dock(false,mark(300),mark(1250)),false);
 assert.equal(dock(true,mark(122,9),mark(1100,1),mark(1050,6)),false);
 assert.equal(dock(false,mark(980,6,423),mark(1350),mark(927,9,950)),false);
});
test("legacy saves with no league ID retain compound family names and suffixes",()=>{
 for(const [name,print] of Object.entries({"Yang Hansen":"YANG","Tristan da Silva":"DA SILVA","Sergio de Larrea":"DE LARREA",
   "David Jones Garcia":"JONES GARCIA","Jimmy Butler III":"BUTLER III","Luka Dončić":"DONČIĆ","Gary Trent Jr.":"TRENT JR.",
   "Shai Gilgeous-Alexander":"GILGEOUS-ALEXANDER","":"—"}))assert.equal(shirtLabel({name},{}),print);
 assert.equal(shortName("斯蒂芬·库里"),"库里");assert.equal(shortName("杨瀚森"),"杨瀚森");
});


import {shortAdapter,frameSummary} from "../src/performance.js";
test("the performance readout describes the actual driver instead of the requested adapter",()=>{
 assert.equal(shortAdapter("ANGLE (NVIDIA, NVIDIA GeForce RTX 5070 Laptop GPU (0x00002D58) Direct3D11 vs_5_0 ps_5_0, D3D11)"),"NVIDIA GeForce RTX 5070 Laptop GPU");
 assert.equal(shortAdapter("ANGLE (Intel, Intel(R) Graphics (0x00007D67) Direct3D11 vs_5_0 ps_5_0, D3D11)"),"Intel Graphics");
 assert.equal(shortAdapter("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))"),"软件渲染");
 assert.equal(shortAdapter("WebKit WebGL"),"设备名称不可用");
});
test("a few long frames affect both measured FPS and tail latency",()=>{
 const ms=[...Array(18).fill(10),80,60];
 const data=frameSummary(ms);
 assert.deepEqual(data,{fps:62.5,ms:16,p95:60,max:80,slow:2});
 assert.equal(frameSummary([]),null);
});
