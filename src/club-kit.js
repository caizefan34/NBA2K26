import {VENUES} from "./venues.js";
import {type,poly,star} from "./lettering.js";
import {drawMark} from "./crest.js";

const cream="#fffbf0",ink="#0e1522";
// Preserve light/dark contrast against a gold home uniform. Reserve players keep
// their own uniform number when taking over another player's controls.
export function kitColors(team,home,host){
  const gold=home&&team.id==="LAL",colored=home||host?.id==="LAL";
  const kit=gold?team.trim:colored?team.color:"#f6f6f5";
  const accent=gold?team.color:colored?cream:team.color;
  const trim=gold?team.color:colored?team.trim:team.color;
  const lettering=team.id==="CHI"&&colored?ink:team.id==="GSW"&&colored?team.trim:accent;
  return {kit,accent,trim,lettering,colored,gold};
}
export function jerseyDetails(c,team,dress){
  const {id}=team;
  if(id==="ORL"||id==="IND"){
    c.save();c.fillStyle=id==="ORL"?dress.colored?"#fffafb9c":"#151d2eaf":"#f6d17042";
    for(let k=-15;k<17;k++)c.fillRect(512+k*34,0,1.78,512);
    c.restore();
  }
  if(id==="POR"){
    c.save();c.translate(512,0);
    for(const [y,h,color] of [[397,31,dress.accent],[433,33,"#d72e46"]]){
      poly(c,[-213,y,214,y-164,214,y+h-164,-213,y+h],color);
    }
    c.restore();
  }
  if(id==="TOR"){
    for(let k=0;k<2;k++){
      const y=395+k*26;
      poly(c,[322,y-79,512,y,702,y-79,702,y-60,512,y+21,322,y-60],k?dress.accent:"#16141a");
    }
  }
  if(id==="PHX"||id==="DEN"){
    for(let k=0;k<3;k++){
      c.fillStyle=[team.trim,"#ee7338","#b13331"][k];
      c.fillRect(327,384+k*13,370,10);
    }
  }
}
function bridge(c,number,dress){
  c.save();c.translate(0,216);
  c.scale(1,.86);
  const color=dress.colored?"#ffce39":"#1d428a";
  if(!drawMark(c,"GSW",0,0,206,206)){c.restore();return false}
  for(const [label,sign] of [["GOLDEN STATE",-1],["WARRIORS",1]]){
    for(const [i,ch] of [...label].entries())if(ch!==" "){
      const a=(i-(label.length-1)/2)*.183;
      c.save();c.rotate(-a*sign);
      type(c,ch,0,sign*125,18,26,color,"block");c.restore();
    }
  }
  type(c,number,39,-35,number==="1"?19:32,49,"#ffce39","block","#193b7b");
  c.restore();return true;
}
export function wordmark(c,p,team,dress,front,arc){
  const {id}=team,n=String(p.number);
  const {lettering:fg,kit,accent,trim,colored,gold}=dress;
  const edge=gold?cream:colored?ink:cream;
  if(front&&id==="GSW"&&bridge(c,n,dress))return;
  const name=VENUES[id].nickname;
  c.save();c.translate(0,front?140:105);
  if(!front)arc(c,p.shirt||team.id,225,40,accent,edge);
  else if(id==="LAL"||id==="SAC"){
    c.save();c.transform(1,-.115,-.16,1,0,0);
    type(c,id==="LAL"?"LAKERS":"Kings",0,0,261,58,fg,id==="SAC"?"script":"serif",edge);
    c.restore();
  }else if(id==="ORL"){
    type(c,"M", -87,0,63,47,fg,"italic",edge);star(c,-35,0,27,5,fg);
    type(c,"GIC",54,0,117,48,fg,"italic",edge);
  }else if(["MIA","HOU","BKN","LAC","POR","SAS","MIL","UTA","TOR"].includes(id)){
    const word=({MIA:"HEAT",POR:"PORTLAND",BKN:"BROOKLYN",UTA:"UTAH",LAC:"CLIPPERS"})[id]||name;
    type(c,word,0,3,Math.min(247,word.length*46),50,fg,["MIA","TOR"].includes(id)?"italic":"block",edge,9);
  }else{
    const word=({BOS:colored?"BOSTON":"CELTICS",IND:"INDIANA",MIN:"WOLVES",WAS:"WASHINGTON",
      ATL:"ATLANTA",PHI:"PHILA",MEM:"MEMPHIS",NYK:"NEW YORK",OKC:"OKC",DEN:"DENVER",
      DAL:"DALLAS",NOP:"NEW ORLEANS",PHX:"PHOENIX",CHA:"CHARLOTTE"})[id]||name;
    arc(c,word,256,word.length>9?48:55,fg,dress.colored&&id==="CHI"?cream:edge);
  }
  c.restore();
  const y=front?265:262;
  c.fillStyle=fg;
  const outer=dress.colored&&id==="CHI"?cream:gold?cream:team.trim;
  c.lineWidth=12;c.strokeStyle=edge;c.strokeText(n,0,y,185);
  c.lineWidth=8;c.strokeStyle=outer;c.strokeText(n,0,y,185);
  c.lineWidth=2;c.strokeStyle=kit===trim?accent:kit;c.strokeText(n,0,y,185);
  c.fillText(n,0,y,185);
}
