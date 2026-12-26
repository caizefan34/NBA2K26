import {clamp,mix} from "./clubs.js";

// Two regular seasons. Every number is an estimate for this game, not a
// licensed rating. Keep the game counts and the actual shot totals separate.
const rate=n=>Math.round(clamp(n,48,99));
const limits=(n,g)=>clamp(n/g);
export const skills=[["shoot","三分"],["mid","中投"],["finish","终结"],["foulShot","罚球"],["creation","组织"],["control","控球"],["def","防守"],["rimDef","护筐"],["glass","篮板"],["speed","速度"]];
export function ability(r,line={}){
 const pos=r.pos||"",guard=pos.includes("G"),big=pos.includes("C"),age=r.age||26;
 const ovr=r.ovr||68,off=r.off??ovr,def=r.def??ovr;
 const base=line.baseline||[ovr,off,def];
 const diff=(ovr-base[0])*.32+(off-base[1])*.68;
 const stopper=(ovr-base[0])*.28+(def-base[2])*.72;
 const [now,prior]=line.totals||[];
 // A previous-season attempt carries 36% of this season's weight.
 const sample=i=>(now?.[i]||0)+.36*(prior?.[i]||0);
 const games=sample(0),mins=sample(1),fgm=sample(2),fga=sample(3),thm=sample(4),tha=sample(5);
 const ftm=sample(6),fta=sample(7),ast=sample(8),lost=sample(9),reb=sample(10),stl=sample(11),blk=sample(12);
 const twos=fga-tha;
 const season=now?"本季样本":prior?"上季样本":"位置估算";
 const work=limits(mins,429),per=n=>36*n/Math.max(1,mins);
 const twoPct=(fgm-thm+54)/(twos+100),outsidePct=(thm+21.3)/(tha+60);
 const ftPct=(ftm+23.1)/(fta+30);
 const volume=Math.min(13,per(tha)),atRim=Math.min(17,per(twos));
 // The box score does not isolate mid-range attempts or driving layups.
 // Use the available two-point, free-throw and volume signals as proxies.
 const estimate=(bias,n,weight=work)=>rate(mix(bias,n,weight));
 const scorer=.68*off+.32*ovr;
 const shot=estimate(scorer+(guard?3:big?-9:0),
   70+volume*1.52+134*(outsidePct-.35)+.124*(base[1]-74)+diff-(volume<1.3?12:0));
 const mid=estimate(scorer+(big?-6:1),
   72+49*(twoPct-.53)+32*(ftPct-.76)+.31*(base[1]-73)+Math.min(4,volume*.62)+diff);
 const finish=estimate(scorer+(big?5:guard?-2:1),
   69+82*(twoPct-.53)+.5*atRim+.29*(base[1]-74)+(big?3:guard?-1:0)+diff);
 const foulShot=estimate(scorer+(big?-7:1),ftPct*100+diff*.58,limits(fta,30));
 const creation=estimate(ovr+(guard?4:big?-7:-1),
   61+per(ast)*3.72+clamp((ast+7)/(lost+4)-1,-1,3)*1.95+.09*(base[1]-72)+diff);
 const control=estimate(scorer+(guard?5:big?-9:0),
   74+per(ast)*1.68+.19*(base[1]-72)+(guard?4:big?-5:0)-4.81*clamp(per(lost)-1.63,-1,2)+diff);
 const rimDef=estimate(def+(big?5:-4),60+per(blk)*10.69+.39*(base[2]-65)+(big?7:guard?-4:1)+stopper);
 const swipe=estimate(def,60+per(stl)*10.2+.36*(base[2]-67)+stopper);
 const glass=estimate(.5*def+.5*ovr+(big?5:-5),53+3.06*per(reb)+(big?2:0)+.18*(base[2]-67)+stopper);
 const speed=rate(.31*ovr+55-(age-26)*.32+(guard?5:big?-5:1)-.104*((r.cm||201)-201));
 const tendency=clamp(mix(guard?.438:big?.201:.366,(tha+8)/(fga+21),work),.02,.83);
 return {shoot:shot,mid,finish,def:rate(def),foulShot,creation,control,rimDef,swipe,glass,speed,
    tendency,usage:clamp(mix(ovr/100-.14,per(fga+.44*fta)/24,work),.18,1),season,
    current:now?.[0]??null,previous:prior?.[0]??null};
}
export const shortSkills=p=>[["三分",p.shoot],["终结",p.finish],["组织",p.creation],["防守",p.def]];
