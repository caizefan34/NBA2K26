import {uniformName} from "./players.js";
// Team aggregates are independent from live characters and their names.
const clubs = [
  ["NYK","NYK","纽约","尼克斯","NYK","#1d428a","#f58426",86,81,88],
  ["LAL","LAL","洛杉矶","湖人","LAL","#542c81","#fab624",89,80,81],
  ["GSW","GSW","金州","勇士","GSW","#1d428a","#fdb927",94,76,84],
  ["BOS","BOS","波士顿","凯尔特人","BOS","#008348","#c9ad71",86,88,79],
  ["MIA","MIA","迈阿密","热火","MIA","#961a31","#f9a11e",84,80,88],
  ["DEN","DEN","丹佛","掘金","DEN","#0d2240","#ffc627",88,86,78],
  ["SAS","SAS","圣安东尼奥","马刺","SAS","#141416","#c2ccd2",77,93,84],
  ["OKC","OKC","俄克拉荷马城","雷霆","OKC","#057dc1","#f9b82f",86,90,89],
  ["CHI","CHI","芝加哥","公牛","CHI","#ce1141","#191921",83,80,87],
  ["BKN","BKN","布鲁克林","篮网","BKN","#17171a","#e7e7eb",84,78,86],
  ["MIL","MIL","密尔沃基","雄鹿","MIL","#00471a","#ede0c5",80,88,82],
  ["ATL","ATL","亚特兰大","老鹰","ATL","#e03a3e","#fdb927",84,79,89],
  ["PHX","PHX","凤凰城","太阳","PHX","#321a5c","#f79e1e",92,75,80],
  ["HOU","HOU","休斯敦","火箭","HOU","#ce0e2d","#ffd520",82,87,84],
  ["DAL","DAL","达拉斯","独行侠","DAL","#0064b1","#bbc4ca",87,83,81],
  ["MIN","MIN","明尼苏达","森林狼","MIN","#1d428a","#31c773",80,91,83],
  ["CLE","CLE","克利夫兰","骑士","CLE","#860038","#c4a36e",84,88,84],
  ["DET","DET","底特律","活塞","DET","#1d428a","#e6253c",79,85,88],
  ["IND","IND","印第安纳","步行者","IND","#0c2340","#ffd520",87,77,92],
  ["CHA","CHA","夏洛特","黄蜂","CHA","#00788c","#9ea7d7",83,78,86],
  ["ORL","ORL","奥兰多","魔术","ORL","#0050b5","#eaf5ff",78,91,84],
  ["PHI","PHI","费城","76人","PHI","#1d428a","#e62b4c",86,82,80],
  ["TOR","TOR","多伦多","猛龙","TOR","#bc2126","#e5e5e5",82,84,84],
  ["WAS","WAS","华盛顿","奇才","WAS","#002b5c","#e21936",80,81,85],
  ["LAC","LAC","洛杉矶","快船","LAC","#12173f","#ee435d",85,85,82],
  ["MEM","MEM","孟菲斯","灰熊","MEM","#12173f","#859fd4",80,86,88],
  ["NOP","NOP","新奥尔良","鹈鹕","NOP","#0a2240","#c7a86c",81,82,86],
  ["POR","POR","波特兰","开拓者","POR","#191820","#e73549",82,82,84],
  ["SAC","SAC","萨克拉门托","国王","SAC","#592d81","#c7cdd1",88,78,86],
  ["UTA","UTA","犹他","爵士","UTA","#4e008e","#b4b1ff",83,84,79],
];
const markets={
  GSW:"Golden State", LAL:"Los Angeles", BOS:"Boston", NYK:"New York", DAL:"Dallas", HOU:"Houston",
  BKN:"Brooklyn", MIL:"Milwaukee", ATL:"Atlanta", MIA:"Miami", DEN:"Denver", UTA:"Utah",
  MIN:"Minnesota", SAS:"San Antonio", OKC:"Oklahoma City", CHI:"Chicago", PHX:"Phoenix", CLE:"Cleveland",
  DET:"Detroit",IND:"Indiana", CHA:"Charlotte", ORL:"Orlando", PHI:"Philadelphia", TOR:"Toronto",
  WAS:"Washington", LAC:"Los Angeles", MEM:"Memphis", NOP:"New Orleans", POR:"Portland", SAC:"Sacramento"
};
export const CLUBS = clubs.map(([gm,id,city,name,word,color,trim,shoot,def,speed],index)=>
  ({gm,id,city,name,word,color,trim,shoot,def,speed,index,market:markets[id].toUpperCase()}));
export const CLUB = Object.fromEntries(CLUBS.map(t=>[t.gm,t]));
export const positions=["PG","SG","SF","PF","C"];
export const POS_LABELS=["控卫","分卫","小前锋","大前锋","中锋"];
export const clamp = (n,a=0,b=1) => Math.min(Math.max(n,a),b);
export const mix = (a,b,t) => a+(b-a)*t;
export function randomStream(seed){
  let n = seed|0;
  const next=()=>{
    n |= 0; n = n + 0x6D2B79F5 | 0;
    let t = Math.imul(n ^ n>>>15,1|n);
    t = t + Math.imul(t ^ t>>>7,61|t) ^ t;
    return ((t ^ t>>>14)>>>0)/4294967296;
  };
  next.state=()=>n;
  return next;
}
export function lineup(team,n,reserve=false){
  // The visual seed is a team/position slot and never a real person or their data.
  const members=[];
  for(let i=0;i<n;i++){
    const role = n===3 ? [0,2,4][i] : i;
    const slot=team.index*5+role+(reserve?150:0);
    const seeded=randomStream(1173+slot*12013);
    const attr=(base,offset)=>clamp(Math.round(base+offset+seeded()*6-3),55,98);
    const number=role+1+(reserve?5:0);
    const p={
      ...uniformName(team,number),role,starter:!reserve,
      pos:positions[role],number,
      height: [1.87,1.92,1.98,2.03,2.1][role]+seeded()*0.04,
      shoot:attr(team.shoot,[3,6,0,-7,-15][role]),
      finish:attr((team.speed+team.def)*0.5,[-4,0,3,6,9][role]),
      def:attr(team.def,[-4,-3,0,4,6][role]),
      speed:attr(team.speed,[5,3,1,-3,-8][role]),
      skin:(team.index*3+[1,4,2,0,3][role]+(reserve?2:0))%5,
      face:(team.index*5+role*7+(reserve?5:0))%12,
      sculpt:(slot*137+49)%300, jaw:.91+seeded()*.18, brow:.94+seeded()*.13,
      frame:.93+seeded()*.14, band:(team.index+role*2+(reserve?2:0))%5===0,
      sleeve:(team.index*3+role+(reserve?1:0))%4, shoe:(team.index+role*3+(reserve?3:0))%5,
      beard:(team.index*7+[1,2,0,3,1][role])%4,
      build:clamp((role-2)*0.045+seeded()*0.05,-0.08,0.13),
      hair:slot%11===3?6:slot%13===7?7:(team.index*2+role+(reserve?3:0))%6,
    };
    if(reserve){
      const specialty=["speed","shoot","def","finish","def"][role];
      for(const k of ["speed","shoot","def","finish"])p[k]=clamp(p[k]+(k===specialty?2:-6),51,98);
    }
    members.push(p);
  }
  return members;
}
