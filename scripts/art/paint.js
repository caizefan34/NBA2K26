import {orb,hardware} from "./sphere.js";
import {jersey,rim} from "./gear.js";
import {bowl,brush} from "./stadium.js";
export const posters={bowl,brush,jersey,rim,ball:()=>orb(),trophy:hardware};
export function render(name){
 return posters[name]().toDataURL("image/webp",name==="bowl"?.86:.947);
}
