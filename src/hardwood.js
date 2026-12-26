import {PI,TAU,canvas,mark2d} from "./graphics.js";
import {LENGTH as L,WIDTH as W,FT,RIM,BOARD,INK_ARC,INK_TURN,INK_CORNER,INK_ANGLE,LANE,
  CIRCLE,FOUL,RESTRICTED,STRIPE} from "./court.js";
import {VENUES} from "./venues.js";
import {type,baselines,facility} from "./lettering.js";
import {stain,border,insideArc,laneDesign,corners,centerMark} from "./court-details.js";
import {parquet,scuffs} from "./parquet.js";

const dark="#152132",white="#fffcf5";
function line(c,x,z,u,v,ink){
  c.beginPath();c.moveTo(x,z);c.lineTo(u,v);c.strokeStyle=ink;c.stroke();
}
function arc(c,x,z,r,ink,from=0,to=TAU){
  c.beginPath();c.arc(x,z,r,from,to);c.strokeStyle=ink;c.stroke();
}
function area(c){
  c.beginPath();c.moveTo(L,-INK_CORNER);c.lineTo(INK_TURN,-INK_CORNER);
  c.arc(RIM,0,INK_ARC,PI+INK_ANGLE,PI-INK_ANGLE,true);c.lineTo(L,INK_CORNER);
}
function key(c,v){
  c.save();c.lineWidth=STRIPE;
  const zColor=v.id==="NYK"||v.id==="MIA"?v.inside:v.lane;
  c.strokeStyle=v.lane;c.strokeRect(FOUL,-LANE,L-FOUL,2*LANE);
  arc(c,FOUL,0,CIRCLE,v.foul,PI*.5,PI*1.5);
  // Repeated dashes meet both ends of the free-throw line symmetrically.
  const step=PI*CIRCLE/23;
  c.setLineDash([step,step]);arc(c,FOUL,0,CIRCLE,v.inside,-PI/2,PI/2);c.setLineDash([]);
  for(const s of [-1,1]){
    if(["MIA","NYK","gym"].includes(v.id))line(c,FOUL,s*CIRCLE,L,s*CIRCLE,zColor);
    line(c,RIM,s*RESTRICTED,BOARD,s*RESTRICTED,v.inside);
    for(const ft of [7,8,11,14,17]){
      const x=L-ft*FT;
      line(c,x,s*LANE,x,s*(LANE+.5*FT),v.mark);
    }
    const x=L-13*FT,z=11*FT;
    line(c,L,s*z,L-.5*FT,s*z,v.mark);
    line(c,x,s*z,x,s*(z+.5*FT),v.mark);
  }
  arc(c,RIM,0,RESTRICTED,v.inside,PI/2,PI*1.5);
  c.restore();
}
// A single drawing describes both the 36 m × 18 m WebGL floor and the
// setup preview. Quality -1/-2 is reserved for the preview and thumbnail.
export function courtArt(team,style="main",quality=1){
  const gym=style==="gym",night=style==="night",quick=quality<0;
  const venue=VENUES[team.id];
  const v=gym?{...venue,id:"gym",wood:"maple",lines:dark,inside:dark,lane:dark,mark:dark,foul:dark,hash:dark,edge:dark,middle:dark,key:"#823e1028"}:
    night?{...venue,id:"night",lines:"#8cf3ea",inside:white,lane:white,mark:white,edge:white,middle:"#acffff",foul:"#8ffaff",
      hash:white,apron:"#111e32",key:"#00786e",letters:white,left:venue.nickname,right:team.market,signature:team.city+team.name,signatureInk:"#8be5db"}:venue;
  const w=quality===-2?576:quality===-1?1728:quality===0?2048:4096;
  return canvas(w,w/2,c=>{
    c.translate(w/2,w/4);c.scale(w/36,w/36);
    parquet(c,v,quick);
    if(night){c.fillStyle="#081327d9";c.fillRect(-18,-9,36,18)}
    if(!gym){
      stain(c,v);border(c,v);
      baselines(c,night?{...v,id:venue.id,signature:venue.name.toUpperCase()}:v);
    }
    for(const side of [1,-1]){
      c.save();if(side<0)c.rotate(PI);
      c.save();area(c);c.clip();
      if(night){c.fillStyle="#5cd3ec19";c.fillRect(4,-7,11,14)}
      else insideArc(c,v);
      c.restore();laneDesign(c,v);
      c.lineWidth=STRIPE;
      area(c);c.strokeStyle=v.lines;c.stroke();
      key(c,v);
      for(const s of [-1,1])line(c,19*FT,s*W,19*FT,(W-3*FT)*s,v.hash);
      c.restore();
    }
    c.lineWidth=STRIPE;c.strokeStyle=v.edge;
    c.strokeRect(-L,-W,L*2,W*2);
    line(c,0,-W,0,W,v.middle);
    if(!gym){
      for(const s of [-1,1])line(c,s*4*FT,-W,s*4*FT,-W-.993,white);
      if(!night){facility(c,v);corners(c,v.id)}
      else for(const s of [-1,1])type(c,venue.name.toUpperCase(),3.63*s,5.64*s,5.52,.71,"#acffff","block");
      centerMark(c,venue);
      // On several floors the narrow centre stripe continues over the mark.
      if(!["BKN","LAC","TOR","CHI","NYK","SAC","PHI","GSW","LAL","BOS","ORL"].includes(v.id)){
        c.globalAlpha=.22;line(c,0,-3.19,0,3.19,v.middle);c.globalAlpha=1;
      }
    }else{
      arc(c,0,0,CIRCLE,dark);mark2d(c,0,0,1.27,dark,"#e3b585");
      c.lineWidth=.026;
      for(const x of [5.15,10.65])for(const z of [-4.8,4.8])arc(c,x,z,.4,"#5a34197c");
    }
    if(!quick)scuffs(c);
  });
}
