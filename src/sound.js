// Original, non-musical court sound effects synthesized in real time.
export class AudioCourt {
  constructor(){this.level=.5}
  start(){
    if(!window.AudioContext)return;
    if(!this.ctx){
      const ctx=this.ctx=new AudioContext();
      this.master=ctx.createGain();this.master.connect(ctx.destination);
      this.master.gain.value=this.level*.58;
      this.hiss=ctx.createBuffer(1,Math.floor(ctx.sampleRate*2.52),ctx.sampleRate);
      const data=this.hiss.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      const slap=ctx.createDelay();slap.delayTime.value=.096;
      const reflection=ctx.createGain();reflection.gain.value=.158;
      this.send=ctx.createGain();this.send.connect(slap);slap.connect(reflection);reflection.connect(this.master);
      this.send.connect(this.master);
    }
    if(this.ctx.state==="suspended")this.ctx.resume().catch(()=>{});
  }
  volume(value){this.level=value;if(this.master)this.master.gain.setTargetAtTime(value*.58,this.ctx.currentTime,.04)}
  effect(from,to,duration,loudness,type="sine",offset=0,resonance=1.3){
    const c=this.ctx;if(!c||!this.level)return;
    const time=c.currentTime+offset;
    const gain=c.createGain();gain.connect(this.send);
    const source=type==="noise"?c.createBufferSource():c.createOscillator();
    let f=source;
    if(type==="noise"){
      source.buffer=this.hiss;
      f=c.createBiquadFilter();f.type="bandpass";f.Q.value=resonance;
      source.connect(f);
    }else source.type=type;
    f.frequency.setValueAtTime(from,time);
    f.frequency.exponentialRampToValueAtTime(to,time+duration);
    f.connect(gain);
    gain.gain.setValueAtTime(.00001,time);
    gain.gain.exponentialRampToValueAtTime(loudness,time+Math.min(duration*.24,.018));
    gain.gain.exponentialRampToValueAtTime(.00001,time+duration);
    source.start(time);source.stop(time+duration+.03);
  }
  bed(on){
    if(!this.ctx)return;
    if(this.bedNode){this.bedNode.stop();this.bedNode=null}
    if(!on)return;
    const c=this.ctx;
    const source=c.createBufferSource();source.buffer=this.hiss;source.loop=true;
    const filter=c.createBiquadFilter();filter.type="bandpass";filter.frequency.value=665;filter.Q.value=.85;
    const v=c.createGain();v.gain.value=.059;source.connect(filter);filter.connect(v);v.connect(this.master);source.start();
    this.bedNode=source;
  }
  emit(event){
    const e=typeof event==="string"?{type:event}:event;
    const hit=(...args)=>this.effect(...args);
    switch(e.type){
      case "tick":hit(610,180,.062,.21,"triangle");break;
      case "open":hit(177,79,.18,.39,"triangle");hit(2800,640,.18,.21,"noise");break;
      case "bounce":hit(125+15*e.force,52,.184,.49*e.force);hit(750,185,.135,.37*e.force,"noise");break;
      case "steal":case "move":case "jump":
        hit(1300,2430,.149,.064,"sine");hit(2600,1000,.16,.19,"noise",.01,6);break;
      case "shot":case "pass":hit(1100,580,.153,.21,"noise");break;
      case "block":case "catch":hit(380,94,.12,.22,"triangle");hit(1270,270,.11,.45,"noise");break;
      case "rim":hit(313,185,.22,.33,"triangle");hit(524,460,.26,.154);hit(1750,645,.19,.45,"noise");break;
      case "score":
        hit(6600,1800,.54,.69,"noise");hit(1200,330,.36,.58,"noise",.08);
        if(e.dunk){hit(125,31,.479,.78);hit(338,160,.423,.36,"triangle")}
        break;
      case "cheer":
        for(let i=0;i<8;i++)hit(330+Math.random()*1600,600+Math.random()*600,1.25+Math.random(),.17,"noise",Math.random()*.43,1.1);
        break;
      case "foul":case "start":case "turnover":hit(2920,2560,.235,.095);hit(3035,2700,.21,.07);break;
      case "period":case "final":hit(191,186,.97,.16,"sawtooth");hit(244,243,.95,.13,"square");break;
    }
  }
}
