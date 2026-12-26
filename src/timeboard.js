import {clock} from "./simulation.js";

// Round upward at the display precision. Allow for the fixed-step clock's
// floating point noise, but do not show 0.0 before the period actually ends.
const tenths=s=>(Math.max(s>0?1:0,Math.ceil(10*s-1e-7))/10).toFixed(1);
export function gameTime(s){
  return s<59.9999999?tenths(s):clock(s-1e-8);
}
export function shotTime(m){
  if(m.phase==="free")return "FT";
  if(m.cfg.practice||(m.timed&&m.clock>=m.time-1e-7))return "—";
  if(m.clock<=4.90000001)return tenths(m.clock);
  return String(Math.ceil(m.clock-1e-8));
}
