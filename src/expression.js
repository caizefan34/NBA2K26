import {clamp} from "./clubs.js";
import {ease} from "./handling.js";

// Drive the four relative morphs strictly from a player's pose and the
// simulation clock. Different blink phases keep individual reactions distinct
// when a highlight rewinds, without consuming any of the match's randomness.
export function expression(p,elapsed,load){
  const id=p.sculpt;
  const interval=3.13+(id%13)*.121;
  const t=(elapsed+1.21+(id*.7389)%interval)%interval;
  const pulse=ease(t/.069)*(1-ease((t-.076)/.119));
  const blink=pulse*clamp(1-load*1.2);
  const strain=clamp(.12+.5*load+.32*(p.run?1:0)+
    (p.stun>0?.31:0)+(p.defending?.23:0))*(1-.67*pulse);
  const exertion=clamp((1-p.energy)*.85+load*.64+(p.run?.35:0));
  const breath=.5+.5*Math.sin(elapsed*(2.27+.53*(id%4))+id*1.436);
  const jaw=.04+.18*breath+exertion*(.38+.38*breath);
  const cheer=p.celebrate>0?Math.sin(Math.PI*clamp(p.celebrate/.88)):0;
  return {blink,strain,jaw,cheer};
}
