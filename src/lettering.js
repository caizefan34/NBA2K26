import {PI,TAU,displayFont} from "./graphics.js";
import {drawMark} from "./crest.js";
import {LENGTH,WIDTH} from "./court.js";

const ink="#0b1b3e",paper="#fffaf4";
const fonts={block:displayFont(150),italic:displayFont(150,true),bold:'900 150px "Arial Black",Arial,sans-serif',
  regular:"700 150px Arial,sans-serif",serif:"bold 150px Georgia,serif",script:'bold italic 150px "Brush Script MT","Segoe Script",Georgia,serif'};
export function type(c,str,x,y,w,h,fill,font="bold",edge="",track=0){
  c.save();c.translate(x,y);
  c.font=fonts[font];c.textAlign="center";c.textBaseline="alphabetic";
  if(track)c.letterSpacing=track+"px";
  const m=c.measureText(str);
  const cap=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
  c.scale(w/Math.max(m.width,1),h/Math.max(cap,1));
  const dy=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5;
  if(edge){c.lineJoin="round";c.strokeStyle=edge;c.lineWidth=9;c.strokeText(str,0,dy)}
  c.fillStyle=fill;c.fillText(str,0,dy);c.restore();
}
export function poly(c,coords,fill,stroke="",thick=.03){
  c.beginPath();
  for(let i=0;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
  c.closePath();
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=thick;c.strokeStyle=stroke;c.stroke()}
}
export function disk(c,x,y,r,fill){
  c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
}
export function star(c,x,y,r,n,color,inside=.44){
  const coords=[];
  for(let i=0;i<n*2;i++){
    const a=i*PI/n-PI*.5,size=i%2?r*inside:r;
    coords.push(x+size*Math.cos(a),y+size*Math.sin(a));
  }
  poly(c,coords,color);
}
function chase(c,x,y,size,fill){
  c.save();c.translate(x,y);c.scale(size,size);
  for(let i=0;i<4;i++){
    poly(c,[-.23,-.5,.2,-.5,.5,-.2,-.23,-.2],fill);c.rotate(PI/2);
  }
  c.restore();
}
function stacked(c,a,b,fill=ink,w=4.22,sub=w*.68,kind="bold"){
  type(c,a,0,-.43,w,.78,fill,kind);
  type(c,b,0,.45,sub,.58,fill,"regular","",11);
}
// Floor lettering is set in available typefaces. It is aligned to the
// scorer's table and readable from the broadcast side on both halves.
function wordmark(c,v){
  switch(v.id){
    case "ATL":
      for(let i=0;i<3;i++)disk(c,-1.94+i*.32,i===1?-.63:-.31,.22,"#cf1623");
      type(c,"State Farm",.53,-.46,3.89,.71,"#cb1222","italic");type(c,"ARENA",0,.43,2.24,.58,ink);break;
    case "BOS":
      c.fillStyle="#008859";c.fillRect(-2.44,-.43,1,.86);
      type(c,"TD",-1.94,0,.9,.56,paper);type(c,"GARDEN",.53,0,3.82,.51,"#141523","bold","",14);break;
    case "BKN":stacked(c,"BARCLAYS","CENTER","#007aae",4.19,4.11);break;
    case "CHA":
      type(c,"Spectrum",0,-.38,4.16,.91,ink);type(c,"CENTER",.9,.41,2.04,.41,ink);break;
    case "CHI":
      type(c,"UNITED",-.56,-.35,3.51,.49,"#163478","bold","",29);
      type(c,"CENTER",-.56,.35,3.51,.49,"#163478","bold","",24);
      c.fillStyle="#123474";c.fillRect(1.41,-.58,1.18,1.18);
      c.save();c.beginPath();c.rect(1.41,-.58,1.18,1.18);c.clip();c.strokeStyle=paper;c.lineWidth=.03;
      for(let i=1;i<=5;i++){c.beginPath();c.ellipse(1.41,.63,.13+i*.185,.1+i*.214,-.53,0,TAU);c.stroke()}c.restore();break;
    case "CLE":
      type(c,"Rocket Arena",0,0,5.27,.68,"#701733");break;
    case "DAL":
      type(c,"American",-.36,-.55,2.61,.45,ink,"regular");
      type(c,"Airlines",-.13,.03,2.15,.48,ink,"regular");type(c,"Center",-.1,.59,1.94,.4,ink,"regular");
      poly(c,[.88,-.47,1.34,-.47,1.66,-.02,1.22,-.02],"#12618c");poly(c,[1.27,.03,1.68,.03,2.12,.62,1.68,.62],"#cb1c2e");break;
    case "DEN":
      type(c,"Ball",-.43,-.29,2.23,1.05,"#101423","script");type(c,"Arena",.6,.47,2.13,.59,"#101423");break;
    case "DET":type(c,"Platinum Equity",0,0,5.04,1.14,"#151322","script");break;
    case "GSW":
      type(c,"CHASE",-1.74,0,2.68,.54,"#092e71","bold","",8);chase(c,.09,0,.59,"#0a3880");
      type(c,"CENTER",1.95,0,2.69,.54,"#092e71","bold","",5);break;
    case "HOU":
      c.fillStyle="#bf081c";c.fillRect(-2.13,-.55,1.11,1.11);
      c.strokeStyle=paper;c.lineWidth=.045;
      for(const [rx,ry] of [[.45,.31],[.15,.31],[.37,.12]]){
        c.beginPath();c.ellipse(-1.57,ry===.12?-.11:0,rx,ry,0,0,TAU);c.stroke();
      }
      type(c,"TOYOTA",.63,-.31,2.96,.48,ink);type(c,"CENTER",.63,.31,2.86,.42,ink,"regular","",18);break;
    case "IND":stacked(c,"❯ GAINBRIDGE","FIELDHOUSE",ink,4.59,2.89,"block");break;
    case "LAC":stacked(c,"INTUIT","DOME","#0060a1",3.16,3.16);break;
    case "LAL":
      star(c,-1.8,0,.816,6,"#102253",.87);
      type(c,"C",-1.8,0,.81,.77,"#fff");
      type(c,"crypto.com",.83,-.24,3.2,.55,"#102253");type(c,"ARENA",.22,.35,1.97,.34,"#102253","bold","",17);break;
    case "MEM":type(c,"FedExForum",0,0,5.77,.84,"#121522");break;
    case "MIA":
      poly(c,[-2.67,.06,-1.35,-.65,-1.74,-.13,-.72,-.13,-2.04,.69,-1.61,.11],"#121215");
      type(c,"Kaseya",.88,-.36,3.08,.81,"#0a0a10");type(c,"Center",.88,.48,3.08,.63,"#0a0a10","regular");break;
    case "MIL":type(c,"fiserv.forum",0,0,5.1,1.25,"#130d1a","block");break;
    case "MIN":
      disk(c,0,-.69,.36,paper);disk(c,0,-.69,.25,"#b79973");disk(c,0,-.69,.14,paper);
      type(c,"TARGET",0,-.04,2.84,.46,paper);type(c,"CENTER",0,.54,2.84,.46,paper);break;
    case "NOP":
      for(let i=0;i<3;i++)star(c,(i-1)*.41,i===1?-.69:-.51,.22,4,"#ae1631");
      type(c,"SMOOTHIE KING",0,.06,4.14,.43,"#a51526");type(c,"CENTER",0,.54,1.73,.32,ink);break;
    case "NYK":
      type(c,"MADISON SQUARE GARDEN",0,-.45,5.64,.59,"#102963","block","",14);
      type(c,"CHASE",-.3,.42,2.42,.46,ink,"bold","",11);chase(c,1.24,.42,.53,ink);break;
    case "OKC":
      type(c,"paycom",0,-.35,4.54,.86,"#00652b");type(c,"center",0,.48,2.85,.59,"#0a0b11","italic");break;
    case "ORL":stacked(c,"K I A","CENTER",ink,3.41,3.4);break;
    case "PHI":stacked(c,"xfinity mobile","A R E N A","#2b1460",4.52,2.42,"regular");break;
    case "PHX":
      type(c,"mortgage",0,-.57,3.9,.68,"#210e28");type(c,"matchup",0,.14,3.46,.61,"#210e28");type(c,"Center",0,.69,1.63,.34,"#210e28");break;
    case "POR":stacked(c,"moda","c e n t e r",blackInk,3.34,3.22);break;
    case "SAC":
      type(c,"Golden 1",-.91,0,3.22,.67,"#ffcf2f","bold","#25171e");type(c,"CENTER",1.72,0,2.03,.39,blackInk);break;
    case "SAS":
      star(c,-1.99,0,.77,15,ink,.32);
      type(c,"Frost Bank",.85,-.27,3.54,.65,"#191321","serif");type(c,"C E N T E R",.82,.41,2.55,.34,"#191321");break;
    case "TOR":stacked(c,"Scotiabank","Arena","#c00025",4.93,2.8);break;
    case "UTA":
      poly(c,[-2.61,.23,-2.31,-.31,-2.01,.23],"#b8192a");type(c,"DELTA CENTER",.45,0,4.38,.43,ink,"regular","",14);break;
    case "WAS":
      c.save();c.rotate(-.24);c.beginPath();c.ellipse(0,.21,1.97,.4,0,PI,TAU);c.strokeStyle="#c61022";c.lineWidth=.11;c.stroke();c.restore();
      type(c,"Capital One",0,-.03,3.63,.59,"#062857","italic");type(c,"Arena",1.04,.54,1.75,.42,"#062857");break;
  }
}
const blackInk="#181326";
export function facility(c,v){
  for(const side of [-1,1]){
    c.save();
    const top=["BOS","ATL","MIL","DEN"].includes(v.id);
    const x=side*({GSW:3.83,NYK:3.63,PHI:3.54,LAC:4.02,LAL:3.66,BKN:3.03,MIL:3.43}[v.id]||3.58);
    const y=({BOS:5.41,GSW:5.94,LAL:5.51,NYK:5.22,DEN:5.21,CHI:5.51,MIN:5.32}[v.id]||5.6)*(top?-1:side);
    c.translate(x,y);
    wordmark(c,v);c.restore();
  }
  if(v.id==="BOS")type(c,"Red Auerbach",0,WIDTH-.45,3.07,.57,"#093f26","script");
}
export function baselines(c,v){
  for(const side of [-1,1]){
    c.save();c.translate((LENGTH+.79)*side,4.53);c.rotate(side*PI/2);
    const words=(side===-1?v.left:v.right).split("|");
    const style=["LAL","MIA","PHI","ORL"].includes(v.id)?"italic":["ATL","CHI","LAC"].includes(v.id)?"serif":v.id==="BKN"?"regular":"block";
    const fill=side===-1&&v.id==="MIL"?"#20432e":v.id==="POR"&&side===-1?"#bd1234":v.letters;
    const size={ATL:1.49,GSW:.56,NYK:.48,BOS:.69,LAL:1.19,CHI:.73,OKC:.45,DAL:.63,CLE:1.22,PHI:1.12,DEN:1.27,MIN:.7,MIA:1.15}[v.id]||.89;
    const w={LAL:4.49,CHI:4.09,ATL:5.75,MIA:4.81,GSW:5.88,LAC:6.12}[v.id]||6.15;
    if(v.id==="LAL")c.transform(1,0,-.23,1,0,0);
    for(let i=0;i<words.length;i++){
      const h=words.length===1?size:v.id==="CHI"?.56:i===0?.39:.69;
      const weight=words.length===1||v.id==="CHI"?"":"bold";
      const by=words.length===1?0:v.id==="CHI"?i*.65-.32:i*.656-.36;
      type(c,words[i],0,by,w,h,fill,weight||style,v.id==="CHA"?ink:"",v.id==="NYK"?43:9);
    }
    c.restore();
  }
  if(v.signature){
    const tiny=["ATL","LAC","SAC"].includes(v.id);
    const w={BOS:.83,DAL:3.82,IND:5.75,MIN:3,POR:3,UTA:3,CHA:5.4,PHI:5}[v.id]||9.6;
    type(c,v.signature,0,WIDTH+.71,w,tiny?.44:.89,v.signatureInk||v.letters,
      v.id==="PHI"?"script":v.id==="IND"?"italic":"block",v.id==="CHA"?ink:"",tiny?21:3);
  }
  // The league emblem sits between the substitution marks at the scorer's table.
  drawMark(c,"NBA",0,-WIDTH-.644,.55,1.18);
}
