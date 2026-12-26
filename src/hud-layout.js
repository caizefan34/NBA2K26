// Each end of the screen is sampled in screen space, so changing camera
// (including the endline view) doesn't invert the scoreboard decision.
export function dockSide(left,width,height,score,markers){
 const pad=Math.max(15,width*.024);
 const w=score.w+pad+6,top=height-score.h-Math.max(15,height*.04);
 const cost=[0,0];
 for(const {x,y,weight,r,h} of markers){
   if(x< -r||x>width+r||y-h>height||y+12<top)continue;
   const penalty=weight*(y>top?1:.6);
   if(x+r>width-w)cost[0]+=penalty;
   if(x-r<w)cost[1]+=penalty;
 }
 // Keep the current corner on a tie or a minor change in overlap.
 const now=Number(left);
 return cost[now]>cost[1-now]+.45?!left:left;
}
