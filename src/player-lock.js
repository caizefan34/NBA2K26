import {RIM} from "./court.js";

const d=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const edge=(k,input,last)=>input[k]&&!last[k];

// The career contract signs one of the club's own court characters. Its
// name, appearance and number follow the UID even when it starts on the bench.
export function signPlayer(m){
  const c=m.cfg.career;
  if(!c)return;
  if(m.cfg.rosterSheets||m.cfg.n!==5||m.cfg.players!==1||m.cfg.practice||m.cfg.to)throw Error("生涯阵容不兼容");
  const slot=c.role%5,p=m.squads[0][c.role];
  if(!p||p.uid!==c.uid)throw Error("生涯合同与本队阵容不匹配");
  if(c.role>=5){
    const q=m.teams[0][slot];
    q.index=q.id=-1;q.played=q.starter=false;
    p.index=p.id=slot;p.played=p.starter=true;
    m.teams[0][slot]=m.all[slot]=p;
    m.squads[0][c.role]=q;m.squads[0][slot]=p;
  }
  Object.assign(p,c.skills);
  m.lock={uid:p.uid,slot,screens:0,nextCall:0,flash:"",until:0,cutUntil:0,
     lastScreen:-20,screenTarget:"",sidelined:false};
  m.autoSub[0]=true;
}
export const locked=m=>m.lock&&m.teams[0][m.lock.slot];
export function syncLock(m){
  const p=locked(m);
  if(!p)return;
  m.lock.sidelined=p.uid!==m.lock.uid;
  m.units[0]=p;
}
function feedback(m,label,seconds=1.45){
  m.lock.flash=label;m.lock.until=m.elapsed+seconds;
}
function callPass(m,p){
  const l=m.lock,o=m.owner;
  if(!o||o===p||p.team!==o.team||l.nextCall>m.elapsed)return;
  l.nextCall=m.elapsed+.65;
  if(o.charging||o.gather||o.pickup||o.fumble>0||o.pass>.09)return feedback(m,"队友正在处理球");
  if(m.crossed&&p.x<0)return feedback(m,"先过半场再要球");
  if(d(p,o)<1.19)return feedback(m,"拉开接球空间");
  if(d(p,o)>17)return feedback(m,"接应距离太远");
  p.pick=0;l.cutUntil=0;m.pickPlay=null;
  m.passTo(o,p);feedback(m,"接球准备",.65);
}
function getOpen(m,p,input,last){
 const l=m.lock;
 const moving=Math.hypot(input.x||0,input.z||0)>.08;
 const want=m.ball.type==="pass"&&m.ball.to===p;
 if(input.screen&&m.owner&&!m.owner.gather){
   l.cutUntil=0;
   const o=m.owner,q=m.nearest(o,1);
   const side=input.z?Math.sign(input.z):p.z>o.z?1:-1;
   if(!l.pick||l.pick.owner!==o.uid||d(l.pick,o)>3.65){
      l.pick={owner:o.uid,x:q.x-.21,z:q.z+side*.69};
   }
   const spot=l.pick;
   m.pickPlay={x:spot.x,z:spot.z,leader:o,player:p,end:m.elapsed+.67,side};
   if(d(p,spot)<.54){
      p.pick=.185;m.pickPlay.set=true;
      feedback(m,"挡住防守人后松开，向篮下顺下",.42);
   }else feedback(m,"靠近持球人掩护",.38);
   m.to(p,spot,1,true);return;
 }
 if(l.pick){
   if(m.pickPlay?.set&&p.pick>0){l.cutUntil=m.elapsed+.98;p.pick=0}
   l.pick=null;if(m.pickPlay?.player===p)m.pickPlay=null;
 }
 if(edge("move",input,last)&&!want){
   l.cutUntil=m.elapsed+1.14;feedback(m,"空切 · 按传球键要球",1);
 }
 if(moving){l.cutUntil=0;m.move(p,input.x||0,input.z||0,input.sprint,1,true)}
 else if(l.cutUntil>m.elapsed&&!want)m.to(p,{x:RIM-1.03,z:p.z<0?-1.08:1.08},1,true);
 else if(m.cfg.assist!==false||want)m.teammate(p);
 else m.move(p,0,0,false,1,true);
}
function stayWith(m,p,input,last){
 const moving=Math.hypot(input.x||0,input.z||0)>.08;
 const assignment=p.mark||m.teams[1][p.index];
 const guard=input.pass?m.owner||m.ball:assignment;
 if(edge("move",input,last))m.steal(p);
 if(edge("shoot",input,last))m.block(p);
 if((input.screen||!moving&&m.cfg.assist!==false||input.pass)&&p.jump<=0){
    const gap=input.pass?.73:1.24;
    m.to(p,{x:guard.x-gap+(input.x||0)*1.15,z:guard.z*.94+(input.z||0)*1.15},input.screen||input.pass?1:.85,true);
 }else m.move(p,input.x||0,input.z||0,input.sprint,1,true);
}
export function userOffBall(m,p,input,last){
 p.defending=m.poss!==0;
 if(m.ball.type==="loose"||m.ball.type==="shot"){
   if(edge("shoot",input,last))m.block(p);
   if(Math.hypot(input.x||0,input.z||0)>.08)m.move(p,input.x||0,input.z||0,input.sprint,1,true);
   else if(m.cfg.assist!==false){
     const spot=m.ball.type==="shot"?m.ball.target:m.ball;
     if(d(p,spot)<5.35)m.to(p,spot,.91,true);
     else m.move(p,0,0,false,1,true);
   }else m.move(p,0,0,false,1,true);
 }else if(p.defending)stayWith(m,p,input,last);
 else getOpen(m,p,input,last);
}
export function beforeLock(m,input){
 const p=locked(m);
 if(!p||m.lock.sidelined)return;
 if(p===m.owner){m.lock.pick=null;m.lock.cutUntil=0;return}
 if(edge("pass",input,m.lastInput[0]))callPass(m,p);
}
export function setPick(m,player){
 if(!m.lock||player.uid!==m.lock.uid||m.owner?.team!==0||m.owner===player)return;
 m.lock.lastScreen=m.elapsed;m.lock.screenTarget=m.owner.uid;
 feedback(m,"有效掩护",.83);
}
export function creditPick(m,p){
 const l=m.lock;
 if(!l||p.uid!==l.screenTarget||m.elapsed-l.lastScreen>4.1||m.ball.free)return;
 l.screens++;l.lastScreen=-20;l.screenTarget="";
 feedback(m,"掩护助攻 +1",2.2);
}
