// Standalone athletes have only a shared family name. No player or
// biography IDs are used. Offsets keep a club’s ten names distinct,
// with at most one surname in common between any two starting fives.
const shared=[
  ["PORTER","波特"],["WILLIAMS","威廉姆斯"],["MITCHELL","米切尔"],["EDWARDS","爱德华兹"],
  ["NELSON","尼尔森"],["ROBINSON","罗宾逊"],["BARNES","巴恩斯"],["ANDERSON","安德森"],
  ["JACKSON","杰克逊"],["BROWN","布朗"],["MURRAY","穆雷"],["THOMPSON","汤普森"],
  ["SPENCER","斯宾塞"],["WILSON","威尔逊"],["MILLER","米勒"],["MANN","曼恩"],
  ["POWELL","鲍威尔"],["JOHNSON","约翰逊"],["WALKER","沃克"],["THOMAS","托马斯"],
  ["COLLINS","科林斯"],["MARTIN","马丁"],["SMITH","史密斯"],["GREEN","格林"],
  ["WHITE","怀特"],["BLACK","布莱克"],["JONES","琼斯"],["HARPER","哈珀"],
  ["DUNN","邓恩"],["ALLEN","艾伦"],["CARTER","卡特"],["REED","里德"],
];
const positions=[0,1,4,9,11,7,12,13,21,26];
const start={
  ATL:25,BOS:31,CLE:9,NOP:24,CHI:30,DAL:15,
  DEN:12,GSW:18,HOU:20,LAC:23,LAL:2,MIA:14,
  MIL:1,MIN:10,BKN:11,NYK:0,ORL:8,IND:26,
  PHI:21,PHX:4,POR:13,SAC:22,SAS:7,OKC:6,
  TOR:16,UTA:5,MEM:17,WAS:27,DET:3,CHA:19,
};
export function courtName(id,number){
  const row=(start[id]??0)+positions[number-1];
  return shared[row%shared.length];
}
