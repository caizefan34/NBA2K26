import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {CLUBS} from "../src/clubs.js";
import * as T from "three";
import {netting} from "../src/net.js";
import {officials,positionOfficial} from "../src/officials.js";
import {snap} from "../src/replay.js";
import {expression} from "../src/expression.js";
import {visiblePossession,facePass} from "../src/handling.js";
import {Match,HEIGHT,RIM,LENGTH,WIDTH} from "../src/simulation.js";
import {art} from "../src/crest.js";

const binary=n=>readFileSync(new URL("../src/"+n+".bin",import.meta.url));
const heads=binary("sculpts"),arms=binary("arms"),deltas=binary("expressions");
const n=heads.readUInt32LE(8),nf=heads.readUInt32LE(12);
const na=arms.readUInt32LE(0),nfA=arms.readUInt32LE(4);
test("Each club has its own mark and a complete jersey wordmark",()=>{
 assert.equal(new Set(CLUBS.map(t=>art[t.id])).size,30);
 for(const t of CLUBS){
   assert.ok(t.market.length>=4&&t.market.length<18);
   assert.ok(art[t.id].startsWith("M"));
 }
});
test("Baked corner UVs have an exact match for each source quad",()=>{
 for(const [name,quads] of [["head",nf],["arms",nfA],["legs",binary("legs").readUInt32LE(4)]]){
   assert.equal(binary(name+"-uv").length,quads*4*4,name);
 }
});
test("The 12 face profiles share a continuous 52-vertex neck with the animated torso",()=>{
 assert.equal(heads.readUInt32LE(4),12);
 const quadEdges=new Map();
 for(let f=0;f<nf;f++){
   const quad=[0,1,2,3].map(j=>heads.readUInt16LE(16+f*8+2*j));
   for(let i=0;i<4;i++){
     const a=quad[i],b=quad[(i+1)%4],id=Math.min(a,b)*n+Math.max(a,b);
     quadEdges.set(id,(quadEdges.get(id)||0)+1);
   }
 }
 const boundary=new Set();
 for(const [id,k] of quadEdges)if(k===1){boundary.add(Math.floor(id/n));boundary.add(id%n)}
 const top=[];
 for(let i=0;i<na;i++){
   const pos=[0,4,8].map(k=>arms.readFloatLE(56+12*i+k));
   if(pos[1]>.597)top.push({pos,body:arms.readFloatLE(56+12*na+16*i)});
 }
 for(let shape=0;shape<12;shape++){
   const offset=16+8*nf+shape*(6+7*n)+6;
   const used=new Set();
   for(const i of boundary){
     const pos=[0,.788,.033].map((pivot,k)=>pivot+heads.readInt16LE(offset+i*6+k*2)/1e5);
     if(pos[1]>.621)continue;
     const match=top.find(p=>Math.hypot(...p.pos.map((x,j)=>pos[j]-x))<.00001);
     assert.ok(match,"No torso vertex within 10 microns for head "+shape+" at "+i);
     assert.equal(match.body,1);
     for(let j=0;j<4;j++)assert.equal(deltas.readIntLE(6*(j*n+i),6),0);
     assert.ok(pos[1]-.788<=-.164&&pos[2]-.033<=.057);
     used.add(match);
   }
   assert.equal(used.size,52);
 }
});

test("Referee crew stays outside play and reproduces three point signals from replay data",()=>{
  const m={cfg:{n:5},all:Array.from({length:10},(_,id)=>({id})),units:[],net:[0,0],
    elapsed:2.3,score:[0,0],ball:{type:"shot",t:.32,points:3,x:7,z:.8}};
  assert.deepEqual(officials(m,true),[]);
  assert.deepEqual(officials({cfg:{practice:true}}),[]);
  const crew=officials(m);
  assert.equal(officials({...m,cfg:{n:3}}).length,1);
  const before=structuredClone(m);
  for(const p of crew)positionOfficial(p,m);
  assert.deepEqual(crew.map(p=>p.id),[10,11,12]);
  assert.deepEqual(crew.map(p=>[p.signal,p.scored]),[[1,0],[1,0],[0,0]]);
  assert.deepEqual(m,before);
  const original=structuredClone(crew),frame=snap(m);
  Object.assign(m.ball,{x:-RIM,type:"net",t:.35});
  for(const p of crew)positionOfficial(p,m);
  assert.deepEqual(crew.map(p=>[p.signal,p.scored]),[[1,1],[0,0],[1,1]]);
  m.ball.points=2;
  for(let t=0;t<32;t+=.17){
    m.elapsed=t;
    for(const p of crew){
      positionOfficial(p,m);
      assert.ok(Math.abs(p.x)>LENGTH||Math.abs(p.z)>WIDTH);
      assert.equal(p.signal+p.scored,0);
    }
  }
  for(const p of crew)positionOfficial(p,frame);
  assert.deepEqual(crew,original);
});
test("Twelve fixed loops, a 168-strand net and deterministic knot positions on both backboards",()=>{
  for(const side of [-1,1]){
    const parent=new T.Group();
    const update=netting(parent,side,new T.MeshBasicMaterial());
    const [yarn,loops,lines]=parent.children;
    assert.deepEqual([loops.count,yarn.count],[12,168]);
    const m={net:[0,0],ball:{x:side*(RIM+.005),y:HEIGHT-.214,z:side*.071,type:"net"}};
    const positions=lines.geometry.attributes.position;
    update(m);const rest=positions.array.slice();
    const i=side>0?0:1;
    m.net[1-i]=.3;update(m);assert.deepEqual(positions.array,rest);
    m.net[i]=.44;update(m);
    const swish=positions.array.slice();
    assert.notDeepEqual(swish,rest);
    assert.ok(yarn.instanceMatrix.array.every(Number.isFinite));
    for(let j=0;j<positions.count;j++){
      const p=new T.Vector3().fromBufferAttribute(positions,j);
      assert.ok(p.distanceTo(new T.Vector3(.071,HEIGHT-.214,-.005))>.1419);
      if(Math.abs(rest[j*3+1]-HEIGHT+.014)<.0001)assert.deepEqual(p.toArray(),Array.from(rest.slice(j*3,j*3+3)));
    }
    m.net[i]=0;update(m);assert.deepEqual(positions.array,rest);
    m.net[i]=.44;update(m);assert.deepEqual(positions.array,swish);
  }
});

test("Pass and catch are drawn hand to hand in live play and replay without changing the simulation",()=>{
  const m=new Match({seed:333});
  const p=m.owner,q=m.teams[0][1];
  m.passTo(p,q);
  const nx=q.x-p.x,nz=q.z-p.z,d=Math.hypot(nx,nz);
  const original=()=>JSON.stringify([m.ball.x,m.ball.y,m.ball.z,m.ball.type,m.ball.t,p.angle,q.angle,m.score]);
  const draw=()=>{
    const before=original(),v=visiblePossession(m),r=visiblePossession(snap(m));
    assert.deepEqual(v.passPose,r.passPose);
    for(const key of ["x","y","z"])assert.equal(v.ball[key],r.ball[key]);
    if(v.passPose)assert.ok(Number.isFinite(facePass(q,v.passPose).angle));
    assert.equal(before,original());
    return v;
  };
  const start=draw();
  assert.equal(start.passPose.flight,true);
  assert.ok(Math.hypot(start.ball.x-p.x,start.ball.z-p.z)>.49);
  const length=b=>((b.x-p.x)*nx+(b.z-p.z)*nz)/d;
  let prev=length(start.ball);
  for(let i=0;i<60&&!m.owner;i++){
    m.stepBall();const v=draw();
    assert.ok(length(v.ball)>=prev-1e-7);prev=length(v.ball);
  }
  assert.equal(m.owner,q);
  const catchFrame=draw();
  assert.equal(catchFrame.passPose.catchStep,1);
  assert.ok(Math.hypot(catchFrame.ball.x-q.x,catchFrame.ball.z-q.z)>.49);
  for(let i=0;i<15;i++){m.stepBall();draw()}
  assert.equal(visiblePossession(m),m);
});

test("Blink, effort, breathing and celebration are bounded and replayable for all 150 profiles",()=>{
  assert.equal(deltas.length,n*6*4);
  for(let j=0;j<4;j++)assert.ok(deltas.subarray(j*n*6,(j+1)*n*6).some(x=>x));
  for(let sculpt=0;sculpt<150;sculpt++){
    const p={sculpt,run:false,energy:1,celebrate:0};
    let peak=0;
    for(let i=0;i<320;i++){
      const e=expression(p,i/60,0);
      assert.ok(Object.values(e).every(v=>v>=0&&v<=1));
      peak=Math.max(peak,e.blink);
      assert.equal(expression(p,i/60,1).blink,0);
    }
    assert.ok(peak>.95);
    const frame=expression(p,2.7,.31);
    expression(p,90,.91);
    assert.deepEqual(expression(p,2.7,.31),frame);
    assert.equal(expression({...p,celebrate:.44},2.7,0).cheer,1);
  }
});
