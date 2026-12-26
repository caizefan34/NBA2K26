// Reference plates are the regular home floors on NBA LockerVision, season
// 2026–27. The artwork in hardwood.js is drawn in metres, not a bitmap of a
// broadcast. Floor colours are separate from jersey and interface colours.
const white="#fffaf1",black="#130f18",blue="#081838";
const list={};
function home(id,name,city,nickname,left,right,apron,key,lines,inside,letters,size,wood,detail,extra={}){
  list[id]=Object.freeze({id,name,city,nickname,left,right:right||left,apron,key,lines,inside,
    letters,size,wood,detail,edge:lines,middle:lines,lane:key?inside:lines,hash:lines,
    foul:lines,mark:lines,seat:blue,signature:"",...extra});
}
home("ATL","State Farm Arena","亚特兰大","HAWKS","HAWKS","","#0d0c20","#c50b2e",white,white,"#ffbd24",5.9,"maple","红色禁区 · 黑金底线",{signature:"T R U E   T O   A T L A N T A",seat:"#411621"});
home("BOS","TD Garden","波士顿","CELTICS","BOSTON CELTICS","","#00543a","#006343",white,white,white,6.27,"parquet","交错拼花 · 6 号纪念标记",{signature:"6",seat:"#153931"});
home("BKN","Barclays Center","布鲁克林","NETS","Brooklyn Nets","","#100d18","#615b56bc","#201a22",black,white,5.75,"herringbone","烟灰色人字拼 · 黑色边框",{seat:"#222028"});
home("CHA","Spectrum Center","夏洛特","HORNETS","HORNETS","","#006079","#00637e",white,white,white,5.91,"honey","蜂巢纹理 · 立方拼木",{signature:"BUZZ CITY",seat:"#113344"});
home("CHI","United Center","芝加哥","BULLS","CHICAGO|BULLS","","#090a12","#c80628",black,black,white,6.27,"maple","四角牛头 · 芝加哥四星",{seat:"#471721"});
home("CLE","Rocket Arena","克利夫兰","CAVALIERS","CLEVELAND","CAVALIERS","#701f39","#6e1933","#6e1933","#c5a061","#c7a263",6.54,"birch","酒红色禁区 · 金色底线",{signature:"LET EM KNOW.",seat:"#3e1826",foul:"#be9a58",lane:"#ba9756"});
home("DAL","American Airlines Center","达拉斯","MAVERICKS","M A V E R I C K S","","#07173a","#051733","#104b8d",white,white,6.58,"silver","银灰木地板 · 达拉斯天际线",{signature:"MFFL",seat:"#0a2948"});
home("DEN","Ball Arena","丹佛","NUGGETS","DENVER","NUGGETS",null,"#071b3b",blue,"#ffc533",blue,5.1,"maple","落基山与城市剪影 · 5280",{signature:"MILE HIGH BASKETBALL",edge:"#992737",hash:"#992737",middle:blue,lane:blue,seat:"#132443"});
home("DET","Little Caesars Arena","底特律","PISTONS","DETROIT PISTONS","","#042773",null,"#173477","#173477",white,6.08,"maple","红蓝圆环 · 原木色禁区",{middle:"#a02733",hash:white,edge:"#bc293e",seat:"#291931"});
home("GSW","Chase Center","旧金山","WARRIORS","GOLDEN STATE|WARRIORS","SAN FRANCISCO","#ffc218","#ffc218","#0d357a","#0d357a","#072875",4.77,"birch","金色禁区 · 深蓝场线与大桥",{seat:"#173564"});
home("HOU","Toyota Center","休斯敦","ROCKETS","HOUSTON","ROCKETS","#c20427","#c20427",white,white,white,6.66,"maple","金黄边纹 · 火箭箭头",{inside:"#ffe69f",seat:"#521b22"});
home("IND","Gainbridge Fieldhouse","印第安纳波利斯","PACERS","INDIANA PACERS","","#091b3e","#071938",white,white,white,6.45,"birch","海军蓝禁区 · 对角小队标",{signature:"B O O M   B A B Y !",seat:"#193347"});
home("LAC","Intuit Dome","英格尔伍德","CLIPPERS","LA CLIPPERS","","#061638","#061638",white,white,white,5.47,"maple","罗盘队徽 · 场边经纬度",{foul:"#de2846",mark:"#de2846",hash:"#de2846",seat:"#1b2b44",signature:"33.945° N   118.342° W",signatureInk:"#ff4557"});
home("LAL","Crypto.com Arena","洛杉矶","LAKERS","LAKERS","","#ffc21d","#320762","#350d61",white,"#361162",6.51,"birch","紫金禁区 · 17 枚冠军年份星标",{edge:white,middle:white,foul:white,hash:white,mark:white,seat:"#332340"});
home("MEM","FedExForum","孟菲斯","GRIZZLIES","MEMPHIS","GRIZZLIES",null,"#6387b3","#0e2346","#0e2346","#0f254b",5.31,"cross","纵向枫木 · 蓝色编织边纹",{seat:"#142741"});
home("MIA","Kaseya Center","迈阿密","HEAT","HEAT","","#080809","#ffb344",black,black,white,6.65,"birch","红金双色禁区 · 黑边白字",{hash:white,seat:"#4b141d"});
home("MIL","Fiserv Forum","密尔沃基","BUCKS","MILWAUKEE","BUCKS","#1f4936","#1e462f",white,white,white,6.19,"maple","奶油色斜切 · 深绿禁区",{edge:"#17458b",signature:"FEAR THE DEER",signatureInk:"#16472e",seat:"#19352c"});
home("MIN","Target Center","明尼阿波利斯","TIMBERWOLVES","TIMBERWOLVES","","#082969","#b3b5b9","#113270",white,white,6.13,"birch","银灰禁区 · 松树与绿环",{edge:white,middle:white,hash:white,foul:white,signature:"M I N N",seat:"#16294a"});
home("NOP","Smoothie King Center","新奥尔良","PELICANS","PELICANS","","#052344",null,"#0a1f3d",blue,white,7.21,"maple","路易斯安那鸢尾花 · 深蓝边框",{edge:"#ae832e",seat:"#172638"});
home("NYK","Madison Square Garden","纽约","KNICKS","NEW YORK KNICKS","","#052975","#032b77","#132e61",white,white,7.51,"birch","蓝漆禁区 · 白色场线与橙色标记",{edge:white,middle:white,hash:white,mark:"#eb701d",foul:white,seat:"#102950"});
home("OKC","Paycom Center","俄克拉荷马城","THUNDER","OKLAHOMA CITY THUNDER","","#0067a2","#0067a2",white,white,white,6.79,"birch","湖蓝色禁区 · 双侧白字",{seat:"#163855"});
home("ORL","Kia Center","奥兰多","MAGIC","ORLANDO MAGIC","","#163f83","#163f83",black,black,white,5.87,"lattice","条纹拼花 · 星轨与蓝色圆环",{seat:"#1a2a48"});
home("PHI","Xfinity Mobile Arena","费城","76ERS","Philadelphia","","#062775","#082973",white,white,white,6.04,"birch","双侧十三星 · 红色边线",{edge:"#d51e34",mark:"#d51e34",signature:"Brotherly Love",seat:"#1b3055"});
home("PHX","Mortgage Matchup Center","菲尼克斯","SUNS","PHOENIX|SUNS","","#180e21","#170834","#1b132d","#ef7016",white,7.48,"maple","日芒与篮球 · 暗紫渐层",{foul:"#da610c",edge:"#cf641b",hash:"#da610c",mark:"#da610c",seat:"#322043"});
home("POR","Moda Center","波特兰","TRAIL BLAZERS","PORTLAND","TRAIL BLAZERS","#0e0c1a","#c7082a",black,black,white,6.01,"maple","红黑斜切 · 禁区条纹",{middle:"#d12a37",hash:"#d12a37",signature:"ripcity",signatureInk:"#ed1630",seat:"#331821"});
home("SAC","Golden 1 Center","萨克拉门托","KINGS","SACRAMENTO","","#242024","#361077",white,white,white,7.43,"birch","手写字样 · 黑紫色罚球弧",{signature:"S A C R A M E N T O   P R O U D",seat:"#281d39"});
home("SAS","Frost Bank Center","圣安东尼奥","SPURS","SAN ANTONIO|SPURS","","#110d19","#120d19",black,white,white,6.78,"maple","黑银马刺 · 得州轮廓",{foul:white,edge:black,seat:"#242733"});
home("TOR","Scotiabank Arena","多伦多","RAPTORS","R A P T O R S","","#c3092b",null,"#d31632","#341126",white,6.08,"maple","枫叶爪印 · 双色木地板",{signature:"W E   T H E   N O R T H",mark:"#cc1223",seat:"#4b1824"});
home("UTA","Delta Center","盐湖城","JAZZ","UTAH JAZZ","","#2c0b5c","#7864a2","#0f1730","#6484bc",white,7.31,"maple","紫色山脊 · 音符队徽",{hash:white,middle:white,signature:"UTAH",seat:"#231d3d"});
home("WAS","Capital One Arena","华盛顿特区","WIZARDS","the district|OF COLUMBIA","","#081c40","#081c40",white,white,white,7.13,"birch","首都纪念碑 · 海军蓝场边",{mark:blue,seat:"#0d2947"});
export const VENUES=Object.freeze(list);
export const homeId=game=>game.sides[game.gmGame&&!game.gmGame.userHome?1:0];

// Franchise record, including earlier home cities. Source and scope in ASSETS.
export const titles=Object.freeze({
  BOS:[1957,1959,1960,1961,1962,1963,1964,1965,1966,1968,1969,1974,1976,1981,1984,1986,2008,2024],
  LAL:[1949,1950,1952,1953,1954,1972,1980,1982,1985,1987,1988,2000,2001,2002,2009,2010,2020],
  GSW:[1947,1956,1975,2015,2017,2018,2022],CHI:[1991,1992,1993,1996,1997,1998],
  SAS:[1999,2003,2005,2007,2014],MIA:[2006,2012,2013],DET:[1989,1990,2004],
  PHI:[1955,1967,1983],NYK:[1970,1973,2026],OKC:[1979,2025],MIL:[1971,2021],HOU:[1994,1995],
  DEN:[2023],TOR:[2019],CLE:[2016],DAL:[2011],WAS:[1978],POR:[1977],ATL:[1958],SAC:[1951]
});
