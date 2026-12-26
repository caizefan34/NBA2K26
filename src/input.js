// Match inputs are consumed on fixed simulation ticks. A quick tap survives long frames.
export const layouts=[
 {up:"KeyW",down:"KeyS",left:"KeyA",right:"KeyD",shoot:"Space",pass:"KeyJ",move:"KeyK",screen:"KeyL",sprint:"ShiftLeft"},
 {up:"ArrowUp",down:"ArrowDown",left:"ArrowLeft",right:"ArrowRight",shoot:"Enter",pass:"Slash",move:"Period",screen:"Comma",sprint:"ShiftRight"}
];
const dead=x=>Math.abs(x)<.18?0:(x-Math.sign(x)*.18)/.82;
const axis=(down,positive,negative)=>Number(down(positive))-Number(down(negative));
const clamp=n=>Math.min(1,Math.max(-1,n));
export class Controls {
  constructor(commands){
    this.commands=commands;
    this.held=new Set();this.buffer=new Set();this.padState=[];
    this.mode="menus";this.players=1;this.virtual={x:0,z:0};this.padActive=false;
    this.touch=matchMedia("(pointer:coarse)").matches;
    window.addEventListener("keydown",e=>{
      if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
      if(e.code==="F11"){e.preventDefault();if(!e.repeat)this.commands("full");return}
      if(this.mode!=="game")return;
      if(e.code==="KeyY"){
        e.preventDefault();if(!e.repeat)this.commands("director-guide");return;
      }
      const call=this.players===0?({KeyZ:"director-rate:-1",KeyX:"director-rate:1",KeyQ:"director-follow",KeyH:"director-clean",Space:"pause",
        ArrowLeft:"director-rate:-1",ArrowRight:"director-rate:1",ArrowUp:"direct",ArrowDown:"rotation"})[e.code]:null;
      if(call||e.code==="KeyF"||!this.players&&/^Digit\d$/.test(e.code)){
        e.preventDefault();
        if(!e.repeat)this.commands(call||(e.code==="KeyF"?"direct":"director-quick:"+e.code.slice(-1)));
        return;
      }
      if(["Escape","KeyP","KeyC","KeyR","KeyB","KeyT","KeyN","KeyG","KeyV"].includes(e.code)){
        e.preventDefault();
        if(!e.repeat)this.commands(({KeyC:"camera",KeyR:"replay",KeyB:"baseline",KeyT:"rotation",KeyN:"names",KeyG:"top-play",KeyV:"toggle-shirts"})[e.code]||"pause");
        return;
      }
      if(!this.players)return;
      if([...[...Object.values(layouts[0]),...Object.values(layouts[1])],"Digit1","Digit2","Digit3","Digit4","Digit5"].includes(e.code)){
        e.preventDefault();
        if(!e.repeat){this.held.add(e.code);this.buffer.add(e.code)}
      }
    });
    window.addEventListener("keyup",e=>this.held.delete(e.code));
    window.addEventListener("blur",()=>{this.clear();if(this.mode==="game")this.commands("pause")});
    document.addEventListener("visibilitychange",()=>{
      if(document.hidden){this.clear();if(this.mode==="game")this.commands("pause")}
    });
  }
  clear(){this.padRepeat=null;this.held.clear();this.buffer.clear();this.virtual.x=this.virtual.z=0}
  set(mode,players=1){this.mode=mode;this.clear();this.players=players}
  touchZone(root){
    const pad=root.querySelector(".stick");
    if(!pad)return;
    const knob=pad.querySelector("i");
    const drag=e=>{
      if(!pad.hasPointerCapture(e.pointerId))return;
      const r=pad.getBoundingClientRect();
      const x=e.clientX-r.x-r.width/2,y=e.clientY-r.y-r.height/2;
      const d=Math.max(r.width*.33,Math.hypot(x,y));
      this.virtual={x:x/d,z:y/d};
      knob.style.transform=`translate(${x/d*r.width*.27}px,${y/d*r.width*.27}px)`;
    };
    pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);drag(e)};
    pad.onpointermove=drag;pad.onlostpointercapture=()=>{this.virtual={x:0,z:0};knob.style.transform=""};
    for(const btn of root.querySelectorAll("[data-pad]")){
      const code=layouts[0][btn.dataset.pad];
      btn.onpointerdown=e=>{
        e.preventDefault();btn.setPointerCapture(e.pointerId);this.held.add(code);this.buffer.add(code);
        btn.classList.add("held");
      };
      btn.onlostpointercapture=()=>{this.held.delete(code);btn.classList.remove("held")};
    }
  }
  poll(){
    const list=Array.from(navigator.getGamepads?.()??[]).filter(g=>g?.connected&&g.buttons.length>=10);
    this.pads=list;
    if(this.padActive!==!!list.length){this.padActive=!!list.length;this.commands("device")}
    list.forEach((g,i)=>{
      const now=g.buttons.map(b=>b.pressed);
      now[12] ||= g.axes[1]<-.62;now[13] ||= g.axes[1]>.62;
      now[14] ||= g.axes[0]<-.62;now[15] ||= g.axes[0]>.62;
      const old=this.padState[i]||[];
      const pressed=(id)=>now[id]&&!old[id];
      this.padState[i]=now;
      if(this.mode==="game"){
        if(pressed(9))this.commands("pad-menu");
        else if(pressed(8))this.commands("camera");
        else if(pressed(5))this.commands("replay");
        else if(this.players===0){
          if(pressed(0))this.commands("pause");
          else if(pressed(1))this.commands("director-clean");
          else if(pressed(3)||pressed(12))this.commands("direct");
          else if(pressed(13))this.commands("rotation");
          else if(pressed(14)||pressed(15))this.commands("director-rate:"+(pressed(14)?-1:1));
        }
      }else if(i===0){
        const keys=[[9,"start"],[0,"accept"],[1,"back"],[2,"extra"],[3,"preferences"],
          [4,"lb"],[5,"rb"],[6,"lt"],[7,"rt"],[12,"up"],[13,"down"],[14,"left"],[15,"right"]];
        const edge=keys.find(([button])=>pressed(button));
        const time=performance.now();
        if(edge){
          const [button,action]=edge;
          this.padRepeat=button>=12?{button,action,next:time+365}:null;
          this.commands(action);
        }else if(this.padRepeat){
          if(!now[this.padRepeat.button])this.padRepeat=null;
          else if(time>=this.padRepeat.next){
            this.padRepeat.next=time+136;this.commands(this.padRepeat.action);
          }
        }
      }
    });
    this.padState.length=list.length;
    if(!list.length)this.padRepeat=null;
  }
  read(){
    const down=k=>this.held.has(k)||this.buffer.has(k);
    const result=layouts.map((layout,i)=>{
      const key=action=>down(layout[action]);
      const alt=i===0&&this.players===1;
      const g=this.pads?.[this.players===2&&this.pads?.length===1?i-1:i];
      const pad=id=>!!g?.buttons[id]?.pressed;
      let x=axis(key,"right","left"),z=axis(key,"down","up");
      if(alt){x+=axis(down,"ArrowRight","ArrowLeft");z+=axis(down,"ArrowDown","ArrowUp")}
      if(i===0){x+=this.virtual.x;z+=this.virtual.z}
      if(g){
        x+=dead(g.axes[0]||0)+axis(pad,15,14);z+=dead(g.axes[1]||0)+axis(pad,13,12);
      }
      return {x:clamp(x),z:clamp(z),shoot:key("shoot")||pad(2),pass:key("pass")||pad(0),
        move:key("move")||pad(1),screen:key("screen")||pad(4)||pad(6),sprint:key("sprint")||pad(7),
        direct:i===0?([1,2,3,4,5].find(n=>down("Digit"+n))||0):0};
    });
    this.buffer.clear();return result;
  }
}
