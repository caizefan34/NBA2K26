import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {kitColors} from "../src/club-kit.js";
import {snap,sample} from "../src/replay.js";
import {CLUBS} from "../src/clubs.js";
import {VENUES,titles,homeId} from "../src/venues.js";
import {FT,IN,RIM,BOARD,LENGTH,WIDTH,ARC,CORNER,HEIGHT,FOUL,LANE,CIRCLE,STRIPE,RESTRICTED,
        ELBOW,INK_CORNER,INK_ARC,INK_TURN,diagram} from "../src/court.js";
import {deep,Match,RACKS} from "../src/simulation.js";
const ids=CLUBS.map(t=>t.id);
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,x+" != "+y);

test("All 30 clubs have distinct home venues and complete floor profiles",()=>{
  assert.equal(ids.length,30);
  assert.deepEqual(Object.keys(VENUES).sort(),[...ids].sort());
  assert.equal(new Set(Object.values(VENUES).map(t=>t.name)).size,30);
  for(const id of ids){
    const v=VENUES[id];
    assert.equal(v.id,id);
    for(const field of ["name","city","nickname","left","right","wood","detail"])assert.ok(v[field],id+" "+field);
    for(const field of ["lines","middle","hash","inside","edge","lane","seat","letters","mark"])
      assert.match(v[field],/^#[0-9a-f]{6}$/i,id+" "+field);
    assert.ok(v.size>=4&&v.size<8);
  }
  assert.equal(VENUES.GSW.city,"旧金山");assert.equal(VENUES.LAC.name,"Intuit Dome");
  assert.equal(VENUES.BKN.wood,"herringbone");assert.equal(VENUES.BOS.wood,"parquet");
  assert.equal(VENUES.NYK.name,"Madison Square Garden");assert.equal(VENUES.PHI.name,"Xfinity Mobile Arena");
  assert.ok(titles.LAL.length===17&&titles.BOS.length===18);
  for(const years of Object.values(titles))assert.deepEqual(years,[...new Set(years)].sort());
  // The 1948 Baltimore Bullets were a separate, defunct franchise.
  const seasons=Array.from({length:80},(_,i)=>1947+i).filter(year=>year!==1948);
  assert.deepEqual(Object.values(titles).flat().sort(),seasons);
});

test("Local SVG sources are self-contained, unmodified NBA CDN team and league marks",()=>{
  const root=new URL("../src/emblems/",import.meta.url);
  const files=JSON.parse(readFileSync(new URL("sources.json",root),"utf8"));
  const addresses=new Set();
  assert.deepEqual(Object.keys(files).sort(),[...ids,"NBA"].sort());
  for(const [id,entry] of Object.entries(files)){
    const svg=readFileSync(new URL(id+".svg",root));
    assert.equal(createHash("sha256").update(svg).digest("hex"),entry.sha256);
    assert.match(entry.source,/^https:\/\/cdn\.nba\.com\/logos\/nba\//);
    assert.doesNotMatch(svg.toString(),/<(?:script|image|foreignObject|iframe|animate|set)\b|@import|on\w+\s*=|href\s*=\s*["'][^#]/i);
    if(id!=="NBA"){
      assert.ok(entry.floorReference.startsWith("https://appimages.nba.com/"),id);
      assert.ok(entry.floorReference.endsWith("/"+id+"_CT_1.jpg"),id);
      assert.ok(decodeURIComponent(entry.floorReference).includes("/"+entry.club+"/"),id);
    }
    addresses.add(entry.source);
  }
  assert.equal(addresses.size,31);
});

test("All 870 matchups have contrasting home/road kits, including the Lakers in gold",()=>{
  const luminance=hex=>{
    const rgb=hex.slice(1).match(/../g).map(c=>Number.parseInt(c,16)/255);
    return rgb.reduce((sum,c,i)=>sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4),0);
  };
  for(const a of CLUBS)for(const b of CLUBS)if(a.id!==b.id){
    const host=kitColors(a,true,a),road=kitColors(b,false,a);
    assert.equal(host.kit,a.id==="LAL"?a.trim:a.color);
    assert.equal(road.colored,a.id==="LAL");
    const x=luminance(host.kit),y=luminance(road.kit);
    assert.ok((Math.max(x,y)+.05)/(Math.min(x,y)+.05)>2.2,a.id+" / "+b.id);
  }
});

test("Rewinding a basket restores the scoring side independently of later crowd reactions",()=>{
  const m=new Match({homeSide:1});
  const idle=snap(m);
  m.lastScore={team:1};m.led=1;
  const first=snap(m);
  m.lastScore.team=0;m.led=.46;
  const second=snap(m);
  assert.equal(idle.scoredBy,undefined);
  assert.equal(sample([first,second],.5).scoredBy,1);
  assert.equal(sample([first,second],1).scoredBy,0);
  assert.equal(second.cfg.homeSide,1);
});

test("Quick and scheduled games select the host's court, even for a road game",()=>{
  const sides=["GSW","LAL"];
  assert.equal(homeId({sides}),"GSW");
  assert.equal(homeId({sides,gmGame:{userHome:false}}),"LAL");
  assert.equal(homeId({sides,gmGame:{userHome:true}}),"GSW");
});

test("Floor, release model and shot chart use NBA dimensions in metres",()=>{
  near(LENGTH*2,94*FT);near(WIDTH*2,50*FT);
  near(LENGTH-BOARD,4*FT);near(BOARD-RIM,15*IN);near(HEIGHT,10*FT);
  near(BOARD-FOUL,15*FT);near(LANE*2,16*FT);near(CIRCLE,6*FT);near(RESTRICTED,4*FT);
  near(ARC,23*FT+9*IN);near(WIDTH-CORNER,3*FT);near(STRIPE,2*IN);
  near(Math.hypot(ELBOW-RIM,CORNER),ARC);
  near(Math.hypot(INK_TURN-RIM,INK_CORNER),INK_ARC);
  near(INK_ARC+STRIPE*.5,ARC);near(INK_CORNER+STRIPE*.5,CORNER);
  const svg=diagram();assert.ok(svg.includes(String(LENGTH-RIM))&&svg.includes(String(ARC)));
  assert.doesNotMatch(svg,/undefined|NaN/);
});

test("A location on the line counts two points on either end, including both corners",()=>{
  for(const team of [0,1]){
    const at=(x,z)=>deep({team,x:(team?-1:1)*x,z});
    for(const s of [1,-1]){
      for(let i=0;i<=30;i++){
        const z=CORNER*s*i/30,x=RIM-Math.sqrt(ARC*ARC-z*z);
        assert.equal(at(x,z),false);assert.equal(at(x-.001,z),true);assert.equal(at(x+.001,z),false);
      }
      for(let i=0;i<=10;i++){
        const x=ELBOW+(LENGTH-ELBOW)*i/10;
        assert.equal(at(x,s*CORNER),false);
        assert.equal(at(x,s*(CORNER+.001)),true);
        assert.equal(at(x,s*(CORNER-.001)),false);
      }
    }
    for(const [x,z] of RACKS)assert.equal(at(x,z),true);
  }
  for(const [x,pts] of [[RIM-ARC,2],[RIM-ARC-.003,3]]){
    const m=new Match({n:1,practice:true,seed:42});
    const p=m.owner;p.x=x;p.z=0;
    for(let i=0;i<39;i++)m.step([{shoot:true},{}]);
    m.step([{},{}]);assert.equal(m.shots.at(-1)?.pts,pts);
  }
});
