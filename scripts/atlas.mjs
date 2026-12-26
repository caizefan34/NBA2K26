// Build a portable, offline gallery from the frame captures produced by
// CAPTURE_DIR=... npm run arenas. The NBA reference links are optional.
import {readFileSync as read,writeFileSync as write} from "node:fs";
import {join} from "node:path";
import {CLUBS} from "../src/clubs.js";
import {VENUES,titles} from "../src/venues.js";
const {CAPTURE_DIR}=process.env;
if(!CAPTURE_DIR)throw new Error("Set CAPTURE_DIR to the arena screenshot folder");
const data=(path,mime)=>"data:"+mime+";base64,"+read(path).toString("base64");
const sources=JSON.parse(read("src/emblems/sources.json","utf8"));
// Include common Chinese search terms and older names in the index only.
const aliases={
 ATL:"州立农场球馆 州农保险球馆 菲利普斯球馆",BOS:"TD花园 TD 花园 北岸花园 凯尔特人花园 波士顿花园",
 BKN:"巴克莱中心 布鲁克林篮网",CHA:"光谱中心 时代华纳有线球馆 夏洛特",
 CHI:"联合中心 联合中心球馆 芝加哥联合球馆",CLE:"火箭球馆 火箭按揭球馆 速贷球馆",
 DAL:"美航中心 美国航空中心 达拉斯小牛",DEN:"波尔球馆 百事中心 鲍尔竞技场",
 DET:"小凯撒球馆 小凯撒竞技场",GSW:"大通中心 大通银行中心 金州大桥 旧金山 三藩市",
 HOU:"丰田中心 休斯顿火箭",IND:"甘布里奇球馆 银行家生活球馆 印第安纳波利斯",
 LAC:"英图伊特巨蛋 直觉巨蛋 直觉穹顶 直观巨蛋 英格尔伍德 快船新主场",
 LAL:"加密网球馆 斯台普斯中心 斯坦普斯中心 史泰博中心 洛杉矶湖人",
 MEM:"联邦快递球馆 联邦快递论坛球馆",MIA:"卡西亚中心 卡塞亚中心 美航球馆 美航中心",
 MIL:"费哲球馆 费哲论坛球馆 雄鹿主场",MIN:"标靶中心 目标中心 明尼苏达森林狼",
 NOP:"冰沙国王中心 冰沙王中心 新奥尔良鹈鹕",NYK:"麦迪逊广场花园 麦迪逊广场花园球馆 纽约麦迪逊花园 MSG",
 OKC:"佩科姆中心 支付中心 切萨皮克能源球馆 俄城雷霆",ORL:"起亚中心 安利中心",
 PHI:"费城76人 富国银行中心 富国银行球馆 Xfinity移动球馆",PHX:"菲尼克斯太阳 凤凰城太阳 足迹中心 太阳主场",
 POR:"摩达中心 莫达中心 玫瑰花园",SAC:"黄金一号中心 金色一号中心 萨城国王 沙加缅度国王",
 SAS:"弗罗斯特银行中心 AT&T中心 马刺主场",TOR:"丰业银行球馆 丰业银行中心 加拿大航空中心 多伦多猛龙",
 UTA:"达美中心 三角洲中心 盐湖城",WAS:"第一资本球馆 资本一号球馆 威瑞森中心 华盛顿奇才"
};
const records=CLUBS.map(({id,name,city,color,trim})=>({
  id,keywords:aliases[id],team:city+name,name:VENUES[id].name,city:VENUES[id].city,en:sources[id].club,detail:VENUES[id].detail,color,trim,
  emblem:data("src/emblems/"+id+".svg","image/svg+xml"),reference:sources[id].floorReference,
  years:titles[id]||[],photos:["stand","floor","sky","roof"].map(label=>data(join(CAPTURE_DIR,id+"-"+label+".webp"),"image/webp"))
}));
const html=read("scripts/arena-atlas.html","utf8")
 .replace("%%ANTON%%",data("assets/anton.woff2","font/woff2"))
 .replace("%%BARLOW%%",data("assets/barlow-bold.woff2","font/woff2"))
 .replace("%%RECORDS%%",()=>JSON.stringify(records).replaceAll("<","\\u003c"));
const out=process.argv[2]||join(CAPTURE_DIR,"30队主场图鉴.html");
write(out,html);
console.log("Saved",out,records.length,"teams",Math.round(html.length/1024),"KiB");
