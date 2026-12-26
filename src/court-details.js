import {PI,TAU} from "./graphics.js";
import {LENGTH as L,WIDTH as W,LANE,CIRCLE,FOUL} from "./court.js";
import {type,disk,star,poly} from "./lettering.js";
import {titles} from "./venues.js";
import {drawMark} from "./crest.js";

const white="#fffaf3",navy="#07132f",purple="#37105c";
function rect(c,x,y,w,h,fill){c.fillStyle=fill;c.fillRect(x,y,w,h)}
function leaf(c,x,y,s,fill){
  c.save();c.translate(x,y);c.scale(s,s);
  poly(c,[-.05,.92,-.05,.55,-.57,.66,-.49,.44,-.99,.02,-.79,-.02,-.88,-.34,-.59,-.28,-.47,-.42,-.29,-.12,-.42,-.74,-.2,-.61,0,-1,.21,-.61,.42,-.74,.29,-.12,.47,-.42,.59,-.28,.88,-.34,.79,-.02,.99,.02,.49,.44,.57,.66,.05,.55,.05,.92],fill);c.restore();
}
function honey(c,cubes){
  const r=.797,l=r*.866;
  c.save();
  for(let i=-14;i<=14;i++)for(let j=-8;j<=8;j++){
    c.save();c.translate(l*(2*i+(j%2)),r*1.5*j);
    if(cubes){
      poly(c,[0,-r,l,-r/2,0,0,-l,-r/2],"#fff8d846");
      poly(c,[0,r,0,0,-l,-r/2,-l,r/2],"#64270038");
    }else poly(c,[0,-r,l,-r/2,l,r/2,0,r,-l,r/2,-l,-r/2],null,"#37d2ed76",.028);
    c.restore();
  }
  c.restore();
}
function skyline(c,denver){
  c.save();c.translate(0,W);
  if(denver){
    poly(c,[-6.69,0,-4.26,-3.61,-3.7,-3.34,-2.97,-3.91,-2.63,-3.66,-1.09,-4.83,0,-4.11,1.09,-4.83,2.54,-3.86,3.18,-4.23,4.3,-3.51,4.6,-3.92,6.69,0],"#c08c4b85");
    c.globalCompositeOperation="destination-out";
  }
  const fill=denver?"#fff":"#544c4850";
  const towers=denver?[.31,1.02,1.73,1.32,1.77,1.77,2.08,1.26,1.54,2.51,3.21,1.64,1.88,1.64,1.45,1.26,1.92,1.5,.92,.55]:
    [1,1.83,1.25,1.26,.74,1.24,1.94,2.11,3.61,2.63,3.95,3.36,1.33,2.78,1.14,1.94,1.56,1.52,.88,1.05];
  for(const [i,height] of towers.entries()){
    const x=(i-10)*.519;
    rect(c,x,-height,.52,height,fill);
    if(i%6===1)poly(c,[x,-height,x+.256,-height-.29,x+.52,-height],fill);
  }
  if(!denver){
    rect(c,-3.29,-2.44,.36,2.44,fill);disk(c,-3.11,-2.56,.65,fill);
    rect(c,.21,-4.51,.055,.65,fill);
  }
  c.restore();
}
export function stain(c,v){
  if(v.id==="CHA")honey(c,true);
  if(v.id==="UTA"){
    poly(c,[-L,-W,L,-W,L,4,12,1.2,10,.83,8,-1.7,7,-.77,3.62,-4.09,2.58,-3.22,0,-5.34,-2.58,-3.22,-3.62,-4.09,-7,-.77,-8,-1.7,-10,.83,-12,1.2,-L,4],"#90613249");
  }
  if(v.id==="DEN"){
    // Punch skyline silhouettes out of the mountain stain, leaving the
    // original wood visible through the gaps.
    const mask=document.createElement("canvas");
    const m=c.getTransform();
    mask.width=c.canvas.width;mask.height=c.canvas.height;
    const g=mask.getContext("2d");g.setTransform(m);skyline(g,true);
    c.drawImage(mask,-18,-9,36,18);
  }
  if(v.id==="DAL")skyline(c,false);
}
export function border(c,v){
  c.save();c.beginPath();c.rect(-18,-9,36,18);c.rect(-L,-W,L*2,W*2);c.clip("evenodd");
  if(v.apron)rect(c,-18,-9,36,18,v.apron);
  switch(v.id){
    case "DEN":rect(c,-18,-9,36,18,"#905e2838");break;
    case "MIL":poly(c,[-18,-3.1,18,9.15,18,9,-18,9],"#ddc19a");break;
    case "MEM":
      for(let i=0;i<37;i++)for(let k=0;k<3;k++){
        const x=-18+i*.99,dy=W+.23;
        rect(c,x,dy+k*.32,.79,.112,"#3a6592");rect(c,x+.86,dy,.083,.79,"#3a6592");
      }break;
    case "POR":
      poly(c,[-18,-9,-3.65,-9,-18,5.35],"#ce0228");poly(c,[18,9,5.78,9,18,-3.22],"#ce0228");break;
    case "MIN":
      for(const side of [-1,1]){
        for(const y of [-.84,0,.84]){
          c.save();c.translate(side*(L+.65),y);c.rotate(-side*PI/2);
          pine(c,0,0,.53);c.restore();
        }
      }
      pine(c,-1.96,W+.65,.48);break;
    case "UTA":
      for(let s=0;s<3;s++)poly(c,[-18,9,-18,7-3*s,-1.4+2*s,-9,1.4-2*s,-9,18,7-3*s,18,9,15-3*s,9,0,-6.3-3*s,-15+3*s,9],["#aa8bc4","#815194","#51216b"][s]);
      break;
    case "TOR":leaf(c,5.47,W+.72,.545,white);break;
    case "DET":disk(c,0,0,10.14,white);disk(c,0,0,9.86,"#bd052c");disk(c,0,0,8.51,white);disk(c,0,0,8.23,"#be062a");break;
    case "NOP":
      poly(c,[-18,-9,-12,-9,-13,-1,-9,6,16,3,18,-9,18,9,-18,9],"#23202b");
      for(const p of [-1,0,1])type(c,"⚜",p*.68,W+.6,.52,.58,"#cfa266","regular");break;
    case "CHI":
      for(const p of [-3,-1,1,3])star(c,p*1.48,W+.696,1.12,6,"#cb0026",.37);
      break;
    case "BKN":
      for(let p=-15.38;p<15.38;p+=.43)for(const j of [-1,1]){
        if(j===1||Math.abs(p)>1.62&&Math.abs(Math.abs(p)-8)>2.48)rect(c,p,j*(W+.69)-.154,.312,.308,"#e7e6e9");
      }break;
    case "CHA":honey(c,false);break;
    case "PHX":
      for(let i=0;i<4;i++)for(const s of [-1,1])rect(c,-5.61+i*1.49,s*W-.33-i*.36,11.22-i*2.98,.68+i*.73,"#351b7152");
      break;
    case "HOU":
      for(let i=0;i<4;i++){
        c.save();c.scale(i%2?1:-1,i<2?1:-1);
        const fade=c.createLinearGradient(11,0,14.3,0);fade.addColorStop(0,"#ffd83e00");fade.addColorStop(1,"#ffda39");
        poly(c,[10.7,W+.79,14.2,W+.65,18,W+.65,18,W+.95,14.14,W+.94,14.14,W+.79],fade);c.restore();
      }break;
  }
  c.restore();
}
function pine(c,x,y,k){
  c.save();c.translate(x,y);c.scale(k,k);
  for(let j=0;j<3;j++)poly(c,[0,-.96+j*.61,.54+j*.15,-.23+j*.61,-.54-j*.15,-.23+j*.61],"#0a9542");
  c.restore();
}
export function insideArc(c,v){
  if(v.id==="TOR"){
    rect(c,4,-7,L-4,14,"#89603466");
    c.save();c.translate(12.07,-6.6);leaf(c,0,0,2.84,"#f8e4bdbe");
    for(let i=0;i<=2;i++){
      const x=-1.92+i*1.34;
      poly(c,[x-1.05,1.81,x+.66,-.12,x+1.41,-.87,x+.32,.58],"#9c744689");
    }
    c.restore();
  }else if(v.id==="DEN")rect(c,4,-7,L-4,14,"#af7b33a3");
  else if(v.id==="CHA")rect(c,4,-7,L-4,14,"#e7be7ce6");
}
export function laneDesign(c,v){
  c.save();c.beginPath();c.rect(FOUL,-LANE,L-FOUL,LANE*2);c.clip();
  if(v.key)rect(c,FOUL,-LANE,L-FOUL,2*LANE,v.key);
  switch(v.id){
    case "MIA":
      for(const s of [-1,1])rect(c,FOUL,s*(LANE+CIRCLE)/2-(LANE-CIRCLE)/2,L-FOUL,LANE-CIRCLE,"#bf0727");
      break;
    case "CHA":honey(c,false);break;
    case "SAC":disk(c,FOUL,0,CIRCLE,"#231f21");break;
    case "BOS":case "DEN":
      c.save();c.translate(v.id==="BOS"?11.21:9.13,0);c.rotate(-PI/2);
      if(v.id==="BOS")type(c,"6",0,0,3.31,4.19,"#07885991","block");
      else type(c,"5280",0,0,2.08,.53,"#a4aaba70","block","",6);
      c.restore();break;
    case "POR":
      for(let n=0;n<5;n++){
        const x=10.45+.39*n;
        poly(c,[x,LANE,x+.21,LANE,L,LANE+x+.21-L,L,LANE+x-L],"#120f1f");
      }break;
    case "UTA":
      for(let i=0;i<5;i++)poly(c,[FOUL,-LANE,L,-LANE,L,3.04-1.68*i,L-.31,LANE+1-1.68*i,FOUL-.64,-LANE],"#37055a64");
      break;
  }
  c.restore();
}
function corner(c,id){
  switch(id){
    case "NYK":break;
    case "PHI":
      for(let j=0;j<13;j++){
        const a=j*TAU/13;
        star(c,Math.sin(a)*.789,-Math.cos(a)*.789,.167,5,"#0c3d7f");
      }
      break;
    case "LAL":
      disk(c,0,0,.83,purple);disk(c,0,0,.77,"#fdb61f");disk(c,0,0,.72,purple);
      c.save();c.transform(1,0,-.4,1,0,0);
      type(c,"L",0,0,1.81,1.66,"#ffbf19","serif","#281443");type(c,"L",0,0,1.58,1.47,purple,"serif");
      c.restore();break;
    case "CLE":type(c,"CAVS",0,0,2.53,1.18,"#926f345e","italic");break;
    case "WAS":type(c,"wizards",0,0,2.71,.58,"#071f48","italic");break;
    case "IND":drawMark(c,id,0,0,1.84,1.75);break;
    case "CHA":drawMark(c,id,0,0,2.32,2.3);break;
    case "SAS":
      poly(c,[-1.13,-.14,-.4,-.14,-.4,-.93,.05,-.93,.05,-.68,.92,-.56,.95,.17,.62,.18,.25,.54,.26,.99,-.07,.88,-.51,.19,-.83,.27],"#a09b95",navy,.055);
      drawMark(c,id,.13,-.018,.84,1);break;
    case "HOU":
      poly(c,[-1.13,-.99,1.13,-.99,0,1.05],"#c71b21",navy,.08);
      poly(c,[-1,-.9,1,-.9,0,.88],null,"#ffc722",.044);
      type(c,"ROCKETS",0,-.584,1.48,.267,white,"block");type(c,"R",0,.023,.459,.658,white,"italic");break;
  }
}
export function corners(c,id){
  for(const s of [-1,1]){
    c.save();c.translate(s*11.78,-s*4.77);corner(c,id);c.restore();
    if(id==="CHI"||id==="NOP")for(const sign of [-1,1]){
      c.save();c.translate(s*(id==="CHI"?9.48:11.86),sign*(id==="CHI"?3.91:4.51));
      if(id==="CHI"){if(sign===1)c.rotate(PI);drawMark(c,id,0,0,2.08,1.92)}
      else{c.rotate(-s*PI/2);type(c,"⚜",0,0,2.52,3.01,"#ac753b59","regular")}
      c.restore();
    }
  }
}
function typeArc(c,string,r,start,end,fill){
  const n=string.length;
  for(let i=0;i<n;i++)if(string[i]!==" "){
    c.save();c.rotate(start+(end-start)*i/(n-1));c.translate(0,-r);
    if(start>end)c.rotate(PI);
    type(c,string[i],0,0,.27,.36,fill);c.restore();
  }
}
function stars(c){
  const years=titles.LAL.map(year=>String(year).slice(-2));
  for(let i=0;i<years.length;i++){
    const row=i<8?-1:1;
    const angle=row===-1?(i-3.5)*.277:(12-i)*.261;
    const x=2.78*Math.sin(angle),y=row*2.36*Math.cos(angle);
    star(c,x,y,.275,5,purple);type(c,"’"+years[i],x,y+.013,.173,.095,white,"block");
  }
}
export function centerMark(c,v){
  const {id,size}=v;
  if(id==="LAL")stars(c);
  if(id==="ORL"||id==="LAC"){
    disk(c,0,0,size*.5,id==="ORL"?"#040a1d":"#d81e39");disk(c,0,0,size*.484,navy);
    typeArc(c,id==="LAC"?"LOS ANGELES":"ORLANDO",size*.42,-1.19,1.19,white);
    c.save();c.rotate(PI);typeArc(c,id==="LAC"?"CLIPPERS":"MAGIC",size*.431,.997,-.997,white);c.restore();
    drawMark(c,id,id==="LAC"?0:-.787,0,id==="LAC"?3.97:5.17,3.96);
  }else if(id==="SAC"){
    c.save();c.rotate(-.159);c.transform(1,0,-.258,1,0,0);
    poly(c,[-3.46,1.03,3.34,.592,3.26,.907,-3.25,1.49],"#221131");
    type(c,"Kings",0,0,size,2.72,"#211336","script","#311948");c.restore();
  }else if(!drawMark(c,id,0,0,size,size)){
    disk(c,0,0,2.26,v.apron||navy);type(c,id,0,0,3.69,1.42,white,"block",navy);
  }
}
