import * as T from "three";
import {canvas,texture,vec,billboard,TAU} from "./graphics.js";
import {fixtures} from "./architecture.js";
import {randomStream} from "./clubs.js";
import {VENUES} from "./venues.js";
import {type} from "./lettering.js";
import {drawMark} from "./crest.js";

// The end stands meet the sidelines on a diagonal. Bridge the space above
// each passage with a short seating bay, leaving the entry floor open.
export function concourse(parent,team,crowd,quality){
  const rng=randomStream(790+team.index),v=VENUES[team.id];
  const trim=team.id==="CHI"||team.id==="BKN"?"#d3d7dc":team.trim;
  const route=texture(canvas(768,152,c=>{
    c.fillStyle="#080e1a";c.fillRect(0,0,768,152);
    c.fillStyle=team.color;c.fillRect(0,3,768,143);
    c.fillStyle="#060b1759";c.fillRect(0,3,768,96);
    for(const x of [79,689])drawMark(c,team.id,x,72,119,105);
    type(c,v.nickname,384,55,428,66,"#fff7f0","italic","",11);
    type(c,v.name.toUpperCase(),384,118,409,23,"#eaeaf1","bold","",14);
    c.fillStyle=trim;c.fillRect(0,145,768,7);
  }));
  const black="#0d1320",chrome="#656d77";
  const tops=[team.color,team.color,"#eef0f3","#30435d","#8d746a","#64737a",team.trim,"#1a1d27"];
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const g=new T.Group();
    g.position.set(sx*18.137,0,sz*9.27);
    const angle=Math.atan2(-sx,-sz);
    g.rotation.y=angle;parent.add(g);
    const {panel,bulb,finish}=fixtures(g);
    panel("#20222c",0,-.082,-2.79,3.56,.154,7.28);
    panel("#080b14",0,1.45,-6.29,3.41,3.14,.22);
    for(const s of [-1,1]){
      panel(black,1.55*s,1.232,-2.85,.38,2.61,5.82);
      panel(team.color,s*1.566,1.135,.137,.424,2.34,.154);
      panel(trim,s*1.416,1.125,.229,.043,2.24,.02);
      panel("#272f43",s*2.55,1.31,-1.21,1.757,2.69,.275);
      panel(team.color,s*1.313,.971,-3.12,.119,.637,5.88);
      bulb(trim,s*1.248,1.317,-3.096,.013,.043,5.844);
      for(let j=0;j<4;j++){
        panel(chrome,s*1.203,.492,-.167-j*1.58,.049,.97,.061);
        bulb("#a1acb8",s*1.197,.43,-.211-j*1.58,.057,.115,.076);
      }
      panel(chrome,1.2*s,.94,-2.96,.073,.068,6.07);
      // Low padded rails separate the tunnel from the adjacent seating.
      panel(black,s*1.281,.313,.568,.239,.621,1.011);
      panel(team.color,s*1.28,.642,.567,.247,.101,1.031);
    }
    panel("#0b1220",0,2.55,-3.09,3.66,.28,6.42);
    for(let i=0;i<4;i++)bulb(i===0?"#fff3d8":"#a8bece",0,2.387,-.76-i*1.55,1.323,.057,.154);
    bulb("#50ba7c",0,2.01,-5.388,.42,.173,.031);
    panel(black,0,2.659,-.177,4.266,.739,.61);
    billboard(g,route,3.916,.733,0,2.666,.141);
    panel(black,0,3.295,-1.11,5.14,.651,2.37);
    if(quality){
      for(const x of [-1.38,-.46,.46,1.38]){
        panel("#3b434d",x,3.26,.097,.904,.602,.044);
        for(let d=0;d<5;d++)panel("#121927",x,3.04+d*.101,.129,.82,.046,.029);
      }
      for(let i=0;i<6;i++){
        panel("#222735",(i-2.5)*.66,3.88,-.69,.575,.678,.136,-.1);
        if(rng()>.18)crowd.push({seat:vec((i-2.5)*.66,3.376,-.421).applyAxisAngle(vec(0,1,0),angle).add(g.position),
          ry:angle,top:tops[Math.floor(rng()*tops.length)],face:i%2?"#d5a181":"#845140",
          height:.91+randHeight(),phase:rng()*TAU,fan:rng()<.51});
      }
    }
    // Close the negative space between adjacent tiers and their ribbon boards.
    panel("#0d1521",0,6.34,-8.43,7.31,6.7,.414);
    for(const x of [-1,1]){
      panel("#262f42",x*2.68,6.184,-2.138,1.28,6.39,.151);
      for(let j=0;j<10;j++)panel("#151b29",x*2.68,3.7+.559*j,-2.033,1.282,.363,.092);
    }
    panel("#111624",0,4.812,-1.88,5.768,.538,.411);
    bulb(team.color,0,4.69,-1.603,5.733,.051,.087);
    if(quality)for(let r=0;r<6;r++){
      const h=5.09+r*.51,z=-2.052-r*.908;
      panel("#121622",0,h-.252,z,5.667,.522,1.12);
      for(let i=0;i<8;i++){
        const x=(i-3.5)*.684;
        panel(v.seat,x,h+.729,z-.213,.528,.574,.102,-.08);
        if(rng()>.07)crowd.push({seat:vec(x,h,z).applyAxisAngle(vec(0,1,0),angle).add(g.position),
          ry:angle,top:tops[Math.floor(rng()*tops.length)],face:i%3?"#bf876a":"#654238",
          height:.91+randHeight(),phase:rng()*TAU,fan:rng()<.46});
      }
    }
    finish();
  }
  function randHeight(){return rng()*.166}
}
