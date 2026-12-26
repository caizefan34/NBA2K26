// Read the active WebGL adapter once per context. A request for the discrete
// adapter is not evidence that the browser/driver actually selected it.
export function shortAdapter(description){
  const raw=String(description||"").trim();
  if(/SwiftShader|llvmpipe|Microsoft Basic Render/i.test(raw))return "软件渲染";
  const product=raw.match(/^ANGLE \([^,]+,\s*(.+?)(?:\s+\(0x[\da-f]+\)|\s+Direct3D\d+|,\s*(?:OpenGL|D3D|Metal|Vulkan)|\)$)/i);
  const label=(product?.[1]||raw).replaceAll("(R)","").replaceAll("(TM)","");
  return label&&label!=="WebKit WebGL"?label:"设备名称不可用";
}
export function rendererName(renderer){
  try{
    const gl=renderer.getContext(),debug=gl.getExtension("WEBGL_debug_renderer_info");
    return shortAdapter(gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER));
  }catch{return shortAdapter("")}
}
export function frameSummary(samples){
  if(!samples.length)return null;
  const sorted=samples.slice().sort((a,b)=>a-b);
  const mean=samples.reduce((a,b)=>a+b,0)/samples.length;
  return {fps:1000/mean,ms:mean,p95:sorted[Math.ceil(sorted.length*.95)-1],max:sorted.at(-1),
    slow:samples.reduce((n,t)=>n+(t>50?1:0),0)};
}
export class FrameDisplay{
  constructor(){
    this.el=document.createElement("aside");
    this.el.id="performance-live";this.el.hidden=true;
    document.body.appendChild(this.el);
    this.reset();
  }
  reset(){
    this.last=null;this.values=[];this.next=0;this.stats=null;
    this.el.hidden=true;
  }
  update(a,now){
    const r=a.view?.renderer;
    if(!a.cfg.performance||!r||a.busy||!(a.match&&!a.paused||a.tour||a.studio||a.replay?.playing)){
      if(this.last!==null)this.reset();
      return;
    }
    if(this.last!==null){
      const dt=now-this.last;
      if(dt>0&&dt<2000)this.values.push(dt);
      else if(dt>=2000)this.reset();
    }
    this.last=now;
    if(this.values.length>180)this.values.shift();
    if(now<this.next)return;
    this.next=now+350;
    const stats=this.stats=frameSummary(this.values);
    this.el.hidden=false;
    const line=stats?`${stats.fps.toFixed(0)} FPS   ${stats.ms.toFixed(1)} ms   P95 ${stats.p95.toFixed(1)} ms`:"正在采样…";
    this.el.textContent=`${line}\n${a.view.gpu}   ·   ${r.domElement.width}×${r.domElement.height}`;
  }
}
