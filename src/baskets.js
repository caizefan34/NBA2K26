import * as T from "three";
import {billboard,canvas,texture,displayFont} from "./graphics.js";
import {fixtures} from "./architecture.js";
import {drawMark} from "./crest.js";
import {gameTime,shotTime} from "./timeboard.js";

// A physical clock reads the same frozen simulation timestamp as the HUD.
// Use exact seven-segment strokes so the digits survive an oblique view.
const code=["abcdef","bc","abged","abgcd","fgbc","afgcd","afgecd","abc","abcdefg","abcdfg"];
const segments={a:[18,7,1],b:[33,19,0],c:[33,49,0],d:[18,61,1],e:[3,49,0],f:[3,19,0],g:[18,34,1]};
function digital(c,text,x,y,w,h,tint){
  c.save();c.translate(x,y);
  const step=s=>s==="."||s===":"?14:46;
  const run=[...text].reduce((k,s)=>k+step(s),0);
  c.scale(Math.min(w/run,h/69),h/69);c.translate(-run/2,-34);
  for(const s of text){
    c.fillStyle=tint;
    if(s==="."||s===":"){
      const dot=y=>{c.beginPath();c.arc(6,y,4.45,0,Math.PI*2);c.fill()};
      if(s===":"){dot(21);dot(46)}else dot(59);
    }else{
      for(const [k,[x,y,horizontal]] of Object.entries(segments)){
        const lit=(code[s]||"g").includes(k);
        c.fillStyle=lit?tint:"#39383d73";
        c.save();c.translate(x+5,y);if(!horizontal)c.rotate(Math.PI/2);
        c.beginPath();
        for(const [a,b] of [[-13,0],[-9,-4],[9,-4],[13,0],[9,4],[-9,4]])c.lineTo(a,b);
        c.closePath();c.fill();c.restore();
      }
    }
    c.translate(step(s),0);
  }
  c.restore();
}
export function clockFace(group,team,quality){
  const black="#0e1219",steel="#475668",silver="#a3b0bc",off="#d3dadf";
  const hardware=fixtures(group);
  const {panel,tube,bulb}=hardware;
  const y=4.363,z=-.494;
  for(const s of [-1,1]){
    panel(black,s*.403,y,z,.032,.703,.088);
    panel(black,0,y+s*.341,z,.83,.037,.101);
    panel(steel,.216*s,3.986,z,.049,.164,.068);
    panel(black,.216*s,3.992,z,.118,.06,.118);
    // Slotted braces, hinge heads and fasteners on the reverse of the glass.
    panel("#334257",s*.288,3.461,-.474,.057,.89,.046);
    for(const u of [-1,1]){
      panel(steel,u*.687,3.45+s*.432,-.469,.317,.041,.047);
      tube(silver,u*.805,3.45+s*.436,-.496,.017,.031,.017,Math.PI/2);
    }
    // Uprights, hinges, sliding feet and the seams between the pads.
    panel("#0b1018",s*.536,1.177,-2.838,.012,.032,1.144);
    panel("#121927",s*.534,1.206,-2.344,.028,1.462,.063);
    panel(team.trim,s*.521,1.911,-2.86,.035,.028,1.125);
    panel(black,s*.526,1.842,-2.89,.042,.032,1.126);
    panel("#0d1524",s*.369,2.338,-2.754,.163,1.51,.238,-.045);
    for(const h of [2.47,2.91,3.088]){
      tube(steel,s*.362,h,-2.742,.084,.154,.084,0,0,Math.PI/2);
      tube(silver,s*.454,h,-2.742,.043,.052,.043,0,0,Math.PI/2);
    }
    for(const r of [-2.62,-3.56]){
      tube(black,.573*s,.123,r,.114,.112,.114,0,0,Math.PI/2);
      tube(steel,.632*s,.129,r,.064,.018,.064,0,0,Math.PI/2);
    }
    if(quality){
      panel(team.color,s*.442,2.31,-2.9,.034,.418,.38);
      panel(black,s*.442,2.54,-2.9,.042,.029,.381);
      // Rack rails and cabling terminate under the support arm.
      for(let i=0;i<5;i++)panel("#27364c",.247*s,3.177,-.754-.386*i,.019,.174,.07);
      panel(black,s*.175,3.059,-1.641,.019,.036,2.083);
      panel("#172132",s*.812,3.439,-.464,.049,.885,.048);
    }
  }
  if(quality){
    // Compact backboard camera and recessed glass lens.
    panel(black,0,3.69,-.486,.192,.141,.136);
    tube("#141b25",0,3.692,-.426,.061,.069,.061,Math.PI/2);
    tube("#293b55",0,3.692,-.391,.047,.011,.047,Math.PI/2);
    bulb("#adcfe8",-.012,3.706,-.384,.019,.008,.007);
    bulb("#db392c",.077,3.738,-.416,.012,.012,.009);
    const patch=texture(canvas(72,170,ctx=>drawMark(ctx,"NBA",36,85,64,166)));
    billboard(group,patch,.084,.195,-.778,3.772,-.378,0,false,true);
    const crest=texture(canvas(152,152,ctx=>drawMark(ctx,team.id,76,76,148,145)));
    for(const side of [-1,1])billboard(group,crest,.424,.424,side*.541,1.464,-2.883,side*Math.PI*.5,false,true);
  }
  hardware.finish();

  const board=canvas(320,272,()=>{}),tex=texture(board,2);
  const surface=billboard(group,tex,.79,.668,0,y,z+.021,0,false,true);
  surface.material.depthWrite=false;
  const back=billboard(group,tex,.79,.668,0,y,z-.021,Math.PI,false,true);
  back.material.depthWrite=false;
  const c=board.getContext("2d");
  let last="";
  return m=>{
    const count=shotTime(m),game=m.timed||m.cfg.challenge?gameTime(m.time):m.cfg.practice?"GYM":m.score.join("-");
    const pulse=!m.cfg.practice&&(m.clock<=0||m.timed&&m.time<=0);
    const stamp=game+"/"+count+"/"+pulse;
    if(last===stamp)return;
    last=stamp;
    c.clearRect(0,0,320,272);
    c.fillStyle="#04080db0";c.fillRect(0,0,320,272);
    c.fillStyle="#090e17";c.fillRect(0,102,320,6);
    c.fillStyle=pulse?"#ff3922":team.trim;
    c.fillRect(0,0,320,5);c.fillRect(0,267,320,5);
    const alt=(text,y,h,ink)=>{c.fillStyle=ink;c.textAlign="center";c.font=displayFont(h);c.fillText(text,160,y,275)};
    if(game==="GYM")alt(game,82,70,off);
    else digital(c,game,160,53,297,92,"#ffce55");
    if(count==="FT")alt(count,237,114,off);
    else if(count!=="—")digital(c,count,160,185,270,151,"#ff3d26");
    else if(!m.cfg.practice)digital(c,"--",160,185,220,135,"#7d878c");
    else drawMark(c,team.id,160,184,206,125);
    tex.needsUpdate=true;
  };
}
