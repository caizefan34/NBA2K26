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


// Find the closest free interval along a row under the player's feet.
// This is used only for a crowded lane after the short placement list
// fails. Stick to the person; never send a label across the court.
export function freeLane(anchor,r,h,width,height,busy){
 const x=anchor.x,y=anchor.y,limit=r*1.42+21;
 const left=Math.max(r+3,x-limit),right=Math.min(width-r-3,x+limit);
 let best=null;
 for(const rise of [3,h+6,2*h+9,-h-2,-2*h-5]){
   const sy=y+rise;
   if(sy+h>height-7||sy<45)continue;
   let slots=[[left,right]];
   for(const [bx,by,bw,bh] of busy){
     if(sy>=by+bh||sy+h<=by)continue;
     const a=bx-bw-r-2,b=bx+bw+r+2;
     const rest=[];
     for(const [lo,hi] of slots){
       if(hi<a||lo>b)rest.push([lo,hi]);
       else{
         if(lo<=a)rest.push([lo,a]);
         if(hi>=b)rest.push([b,hi]);
       }
     }
     slots=rest;
     if(!slots.length)break;
   }
   for(const [lo,hi] of slots){
     if(lo>hi)continue;
     const sx=Math.max(lo,Math.min(x,hi));
     const cost=Math.abs(sx-x)+Math.abs(rise)*1.24+(rise<0?h*1.9:0);
     if(!best||cost<best.cost)best={x:sx,y:sy,cost};
   }
 }
 return best;
}
