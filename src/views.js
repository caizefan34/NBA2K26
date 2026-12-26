// Live and paused play expose exactly the same camera presets.
export const cameras=[["default","转播"],["wide","全场"],["close","跟随"],["floor","场边"],["aerial","俯瞰"],["baseline","底线"]];

// Commands in the baseline view are screen-relative for both players.
// Turning the camera on a possession change must also turn directional passes,
// the touch stick and defensive movement. Leave all button edges untouched.
export function courtCommands(commands,mode,poss){
  if(mode!=="baseline")return commands;
  const direction=poss===1?-1:1;
  return commands.map(c=>({...c,x:-direction*(c.z||0)||0,z:direction*(c.x||0)||0}));
}
