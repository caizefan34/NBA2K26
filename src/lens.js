import {clamp,mix} from "./clubs.js";
const smooth=t=>{const u=clamp(t);return u*u*(3-2*u)};

// The orbital camera must stay above the stanchion, but a single hard
// height test makes a tiny joystick adjustment kick it up by four metres.
export function clearance(x,z){
 const end=smooth((Math.abs(x)-12.38)/1.67);
 const center=1-smooth((Math.abs(z)-1.54)/2.14);
 return mix(.69,4.82,end*center);
}
