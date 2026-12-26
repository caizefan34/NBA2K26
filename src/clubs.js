// Team and roster metadata are kept separate from the anonymous 3D position models.
const clubs = [
  ["NYK","NYK","纽约","尼克斯","NYK","#164aa3","#ff761b",86,81,88],
  ["LAL","LAL","洛杉矶","湖人","LAL","#573093","#ffbf2d",89,80,81],
  ["GSW","GSW","金州","勇士","GSW","#164cae","#f9c74f",94,76,84],
  ["BOS","BOS","波士顿","凯尔特人","BOS","#087457","#a3e2ba",86,88,79],
  ["MIA","MIA","迈阿密","热火","MIA","#991331","#ffb940",84,80,88],
  ["DEN","DEN","丹佛","掘金","DEN","#1c427b","#ebb347",88,86,78],
  ["SAS","SAS","圣安东尼奥","马刺","SAS","#20252e","#cfd5dc",77,93,84],
  ["OKC","OKC","俄克拉荷马城","雷霆","OKC","#0687ab","#fbd681",86,90,89],
  ["CHI","CHI","芝加哥","公牛","CHI","#c50a32","#151922",83,80,87],
  ["BKN","BKN","布鲁克林","篮网","BKN","#24252e","#a2f44c",84,78,86],
  ["MIL","MIL","密尔沃基","雄鹿","MIL","#135c5e","#b8ecee",80,88,82],
  ["ATL","ATL","亚特兰大","老鹰","ATL","#b53722","#ffc868",84,79,89],
  ["PHX","PHX","凤凰城","太阳","PHX","#351a61","#e96d26",92,75,80],
  ["HOU","HOU","休斯敦","火箭","HOU","#bc2333","#f5e4cd",82,87,84],
  ["DAL","DAL","达拉斯","独行侠","DAL","#1363b3","#a3dbdc",87,83,81],
  ["MIN","MIN","明尼苏达","森林狼","MIN","#14495c","#b2de55",80,91,83],
  ["CLE","CLE","克利夫兰","骑士","CLE","#771537","#ecbd47",84,88,84],
  ["DET","DET","底特律","活塞","DET","#233fbc","#f34643",79,85,88],
  ["IND","IND","印第安纳","步行者","IND","#1b3875","#fbd033",87,77,92],
  ["CHA","CHA","夏洛特","黄蜂","CHA","#057f86","#c1a1fa",83,78,86],
  ["ORL","ORL","奥兰多","魔术","ORL","#0064b4","#fffdf7",78,91,84],
  ["PHI","PHI","费城","76人","PHI","#2749a2","#fc5147",86,82,80],
  ["TOR","TOR","多伦多","猛龙","TOR","#b3264f","#181d29",82,84,84],
  ["WAS","WAS","华盛顿","奇才","WAS","#154567","#df4440",80,81,85],
  ["LAC","LAC","洛杉矶","快船","LAC","#176c9b","#ed5634",85,85,82],
  ["MEM","MEM","孟菲斯","灰熊","MEM","#15518d","#94cee0",80,86,88],
  ["NOP","NOP","新奥尔良","鹈鹕","NOP","#513084","#efb851",81,82,86],
  ["POR","POR","波特兰","开拓者","POR","#b4222d","#f6f4ed",82,82,84],
  ["SAC","SAC","萨克拉门托","国王","SAC","#613c9c","#d5d5db",88,78,86],
  ["UTA","UTA","犹他","爵士","UTA","#4c4297","#f1e476",83,84,79],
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
  return ()=>{
    n |= 0; n = n + 0x6D2B79F5 | 0;
    let t = Math.imul(n ^ n>>>15,1|n);
    t = t + Math.imul(t ^ t>>>7,61|t) ^ t;
    return ((t ^ t>>>14)>>>0)/4294967296;
  };
}
export function lineup(team,n){
  // The visual seed is a team/position slot and never a real person or their data.
  const members=[];
  for(let i=0;i<n;i++){
    const role = n===3 ? [0,2,4][i] : i;
    const slot=team.index*5+role;
    const seeded=randomStream(1173+slot*12013);
    const attr=(base,offset)=>clamp(Math.round(base+offset+seeded()*6-3),55,98);
    const number=role+1;
    const p={
      name:POS_LABELS[role],
      pos:positions[role],number,
      height: [1.87,1.92,1.98,2.03,2.1][role]+seeded()*0.04,
      shoot:attr(team.shoot,[3,6,0,-7,-15][role]),
      finish:attr((team.speed+team.def)*0.5,[-4,0,3,6,9][role]),
      def:attr(team.def,[-4,-3,0,4,6][role]),
      speed:attr(team.speed,[5,3,1,-3,-8][role]),
      skin:(team.index*3+[1,4,2,0,3][role])%5,
      face:(team.index*5+role*7)%12,
      sculpt:(slot*137+49)%151, jaw:.91+seeded()*.18, brow:.94+seeded()*.13,
      frame:.93+seeded()*.14, band:(team.index+role*2)%5===0,
      sleeve:(team.index*3+role)%4, shoe:(team.index+role*3)%5,
      beard:(team.index*7+[1,2,0,3,1][role])%4,
      build:clamp((role-2)*0.045+seeded()*0.05,-0.08,0.13),
      hair:(team.index*2+role)%6,
    };
    members.push(p);
  }
  return members;
}
