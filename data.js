/** Dynasty GM — December 2026 roster snapshot, simulated results. */
const CBA = {
  salaryCap: 164.961, luxuryTax: 200.428, minSalary: 148.465,
  firstApron: 209.015, secondApron: 221.686,
  mleNonTax: 15.044, mleTax: 6.064, mleRoom: 9.366,
};
const ROSTER_LIMIT = 20; // Game limit allows reserves and players on short contracts.
const LEAGUE_NEWS = [
  "2026–27 赛季  /  30 支球队  /  名单快照 " + NBA_SNAPSHOT.date,
  "每支球队打 41 场主场和 41 场客场比赛，东西部各取前八名",
  "季后赛采用七场四胜制，主场顺序为 2–2–1–1–1",
  "薪资帽 $164.961M  /  奢侈税线 $200.428M  /  第二围裙 $221.686M",
  "球员能力由数据折算，合同年限、士气和伤病为游戏模拟",
];

const TEAMS = [
  { id: "ATL", name: "老鹰", conf: "East", city: "Atlanta", prestige: 45 },
  { id: "BOS", name: "凯尔特人", conf: "East", city: "Boston", prestige: 88 },
  { id: "BKN", name: "篮网", conf: "East", city: "Brooklyn", prestige: 40 },
  { id: "CHA", name: "黄蜂", conf: "East", city: "Charlotte", prestige: 35 },
  { id: "CHI", name: "公牛", conf: "East", city: "Chicago", prestige: 55 },
  { id: "CLE", name: "骑士", conf: "East", city: "Cleveland", prestige: 82 },
  { id: "DET", name: "活塞", conf: "East", city: "Detroit", prestige: 38 },
  { id: "IND", name: "步行者", conf: "East", city: "Indianapolis", prestige: 70 },
  { id: "MIA", name: "热火", conf: "East", city: "Miami", prestige: 72 },
  { id: "MIL", name: "雄鹿", conf: "East", city: "Milwaukee", prestige: 78 },
  { id: "NYK", name: "尼克斯", conf: "East", city: "New York", prestige: 85 },
  { id: "ORL", name: "魔术", conf: "East", city: "Orlando", prestige: 75 },
  { id: "PHI", name: "76人", conf: "East", city: "Philadelphia", prestige: 68 },
  { id: "TOR", name: "猛龙", conf: "East", city: "Toronto", prestige: 50 },
  { id: "WAS", name: "奇才", conf: "East", city: "Washington", prestige: 30 },
  { id: "DAL", name: "独行侠", conf: "West", city: "Dallas", prestige: 72 },
  { id: "DEN", name: "掘金", conf: "West", city: "Denver", prestige: 86 },
  { id: "GSW", name: "勇士", conf: "West", city: "Golden State", prestige: 80 },
  { id: "HOU", name: "火箭", conf: "West", city: "Houston", prestige: 65 },
  { id: "LAC", name: "快船", conf: "West", city: "LA Clippers", prestige: 76 },
  { id: "LAL", name: "湖人", conf: "West", city: "LA Lakers", prestige: 82 },
  { id: "MEM", name: "灰熊", conf: "West", city: "Memphis", prestige: 58 },
  { id: "MIN", name: "森林狼", conf: "West", city: "Minnesota", prestige: 77 },
  { id: "NOP", name: "鹈鹕", conf: "West", city: "New Orleans", prestige: 48 },
  { id: "OKC", name: "雷霆", conf: "West", city: "Oklahoma City", prestige: 95 },
  { id: "PHX", name: "太阳", conf: "West", city: "Phoenix", prestige: 62 },
  { id: "POR", name: "开拓者", conf: "West", city: "Portland", prestige: 42 },
  { id: "SAC", name: "国王", conf: "West", city: "Sacramento", prestige: 55 },
  { id: "SAS", name: "马刺", conf: "West", city: "San Antonio", prestige: 90 },
  { id: "UTA", name: "爵士", conf: "West", city: "Utah", prestige: 36 },
];

// Imported names remain in text-only GM and text broadcast views.
function teamCoach(id) {
  const preset=COACHES[TEAMS.findIndex(t=>t.id===id) % COACHES.length];
  return {...preset,name:NBA_SNAPSHOT.coaches[id]};
}

function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function pick(arr) { return arr[rand(0, arr.length - 1)]; }

const AGENT_NAMES = ["经纪团队 A","经纪团队 B","经纪团队 C","经纪团队 D"];
const AGENT_TYPES = ["greedy", "loyal", "media", "demanding"];

/** 知名双人组化学反应 */
const CHEMISTRY_PAIRS = [
  { names: ["Jalen Brunson", "Karl-Anthony Towns"], label: "纽约双星", bonus: 4 },
  { names: ["Shai Gilgeous-Alexander", "Chet Holmgren"], label: "雷霆双子", bonus: 5 },
  { names: ["Victor Wembanyama", "Stephon Castle"], label: "马刺未来", bonus: 4 },
  { names: ["LeBron James", "Joel Embiid"], label: "费城双星", bonus: 3 },
  { names: ["Nikola Jokic", "Jamal Murray"], label: "丹佛双核", bonus: 5 },
  { names: ["Austin Reaves", "Luka Doncic"], label: "洛杉矶组合", bonus: 3 },
  { names: ["Donovan Mitchell", "Evan Mobley"], label: "骑士双塔", bonus: 3 },
];

const AGENT_EVENTS = [
  {
    id: "extension",
    title: "经纪人续约谈判",
    text: (p) => `${p.name} 的经纪人要求提前续约，年薪需上涨 15%`,
    effect: "extension",
  },
  {
    id: "trade_demand",
    title: "经纪人申请交易",
    text: (p) => `${p.name} 经纪人向媒体放风：球员对角色不满，希望离队`,
    effect: "trade",
  },
  {
    id: "media_tour",
    title: "商业活动邀请",
    text: (p) => `${p.name} 经纪人安排中国行活动，缺席下次训练`,
    effect: "media",
  },
  {
    id: "locker",
    title: "更衣室矛盾",
    text: (p) => `${p.name} 与队友发生争执，化学反应受损`,
    effect: "chem_down",
  },
  {
    id: "loyalty",
    title: "降薪留队",
    text: (p) => `${p.name} 经纪人表示愿为争冠降薪 10%`,
    effect: "paycut",
  },
];

function createPlayer(s, teamId) {
  return {
    id: `${teamId}_${s.name.replace(/\s/g, "")}_${rand(1000, 9999)}`,
    name: s.name,
    espn: s.espn || null,
    jersey: s.jersey ?? null,
    cm: s.cm || null,
    snapshotStats: s.stats || null,
    realSalary: !!s.realSalary,
    pos: s.pos,
    age: s.age,
    ovr: Math.min(99, Math.max(60, s.ovr)),
    off: Math.min(99, s.off),
    def: Math.min(99, s.def),
    salary: s.salary,
    yearsLeft: s.years,
    morale: rand(70, 95),
    injury: null,
    teamId,
    potential: rand(0, 15),
    agent: {
      name: pick(AGENT_NAMES),
      type: pick(AGENT_TYPES),
    },
  };
}

function initTeamChemistry(roster) {
  const links = [];
  CHEMISTRY_PAIRS.forEach(pair => {
    const a = roster.find(p => p.name === pair.names[0]);
    const b = roster.find(p => p.name === pair.names[1]);
    if (a && b) {
      links.push({
        id: `${a.id}_${b.id}`,
        playerA: a.id,
        playerB: b.id,
        label: pair.label,
        level: rand(65, 90),
        bonus: pair.bonus,
      });
    }
  });
  for (let i = 0; roster.length > 1 && i < 3; i++) {
    const p1 = pick(roster);
    const p2 = pick(roster.filter(p => p.id !== p1.id));
    if (p1 && p2 && !links.find(l => l.playerA === p1.id || l.playerB === p2.id)) {
      links.push({
        id: `${p1.id}_${p2.id}`,
        playerA: p1.id,
        playerB: p2.id,
        label: "默契搭档",
        level: rand(50, 75),
        bonus: 2,
      });
    }
  }
  return links;
}

function buildRoster(teamId) {
  return NBA_SNAPSHOT.rosters[teamId].map(([espn,name,pos,jersey,age,cm,ovr,off,def,salary,stats]) =>
    createPlayer({espn,name,pos,jersey,age,cm,ovr,off,def,stats,
      salary:salary??+(Math.max(1.2,Math.max(0,ovr-61)**1.52/5.65)).toFixed(2),
      realSalary:salary!==null, years:1+(Number(espn)%4)},teamId));
}

const FREE_AGENTS_POOL = NBA_SNAPSHOT.free;
const DRAFT_PROSPECTS = NBA_SNAPSHOT.draft.slice(0,20);
const COACHES = [
  { name: "Tom Thibodeau", style: "防守", bonus: { def: 4, off: 0 }, salary: 8 },
  { name: "Mark Daigneault", style: "发展", bonus: { def: 1, off: 2, dev: 2 }, salary: 4 },
  { name: "Gregg Popovich", style: "文化", bonus: { def: 2, off: 2, morale: 5 }, salary: 11 },
  { name: "Erik Spoelstra", style: "战术", bonus: { def: 3, off: 3 }, salary: 9 },
  { name: "Steve Kerr", style: "进攻", bonus: { def: 0, off: 5 }, salary: 10 },
];

const EVENTS_RANDOM = [
  { type: "media", text: "媒体质疑你的轮换安排", effect: { media: -3 } },
  { type: "fan", text: "球迷组织「赢球星期五」活动，球馆气氛火热", effect: { fans: 5, cash: 2 } },
  { type: "injury", text: "训练馆意外：一名轮换球员扭伤脚踝", effect: { injury: true } },
  { type: "sponsor", text: "赞助商追加营销投入", effect: { cash: 5 } },
  { type: "locker", text: "更衣室领袖发声支持管理层", effect: { moraleAll: 3 } },
  { type: "league", text: "联盟办公室赞赏你的社区项目", effect: { media: 4, fans: 2 } },
  { type: "sponsor", text: "球衣赞助续约谈判成功，收入增加", effect: { cash: 8, media: 2 } },
  { type: "fan", text: "球队战绩飙升，季票续订率破纪录", effect: { fans: 8 } },
  { type: "locker", text: "队内爆发小冲突，教练组紧急调解", effect: { moraleAll: -2 } },
  { type: "media", text: "ESPN 专题报道你的球队文化", effect: { media: 6, fans: 3 } },
  { type: "league", text: "联盟评估你的球队为「最受关注球市」", effect: { cash: 3, media: 3 } },
  { type: "sponsor", text: "库里品牌签下你的球员作为代言人", effect: { cash: 4, media: 5 } },
];

const STORY_EVENTS = [
  { week: 1, text: "揭幕周结束。查看分区排名，评估首轮补强。" },
  { week: 8, text: "赛季已过四分之一，留意球队士气和伤病。" },
  { week: 14, text: "半程回顾，年轻球员能否承担更多责任？" },
  { week: 21, text: "季后赛席位争夺升温，分区前八名晋级。" },
  { week: 26, text: "常规赛进入最后冲刺，注意主力的体能分配。" },
];

/** 成就系统 */
const ACHIEVEMENTS = [
  { id: "first_win", name: "首胜到手", desc: "赢得第一场比赛", icon: "🎯", check: (s) => s.league[s.userTeamId].wins >= 1 },
  { id: "win_streak_5", name: "五连胜", desc: "取得5连胜", icon: "🔥", check: (s) => { return s.winStreak >= 5; } },
  { id: "playoffs", name: "季后赛门票", desc: "进入季后赛", icon: "🏀", check: (s) => s.phase === "playoffs" && s.qualified },
  { id: "champion", name: "总冠军", desc: "夺得总冠军", icon: "🏆", check: (s) => s.championships >= 1 },
  { id: "dynasty", name: "王朝建立", desc: "夺得3座总冠军", icon: "👑", check: (s) => s.championships >= 3 },
  { id: "big_trade", name: "大交易", desc: "完成一笔交易", icon: "🔄", check: (s) => s.log.some(l => (typeof l === "object" ? l.msg : l).includes("交易完成")) },
  { id: "draft_steal", name: "慧眼识珠", desc: "选中一名新秀", icon: "🎓", check: (s) => s.log.some(l => (typeof l === "object" ? l.msg : l).includes("选秀选中")) },
  { id: "rich_team", name: "金元帝国", desc: "现金储备超过 $100M", icon: "💰", check: (s) => s.league[s.userTeamId].cash >= 100 },
  { id: "fan_favorite", name: "球迷宠儿", desc: "球迷满意度达到 95%", icon: "👥", check: (s) => s.league[s.userTeamId].fans >= 95 },
  { id: "chemistry_master", name: "化学反应大师", desc: "拥有3组80+默契组合", icon: "⚗️", check: (s) => (s.league[s.userTeamId].chemistry || []).filter(c => c.level >= 80).length >= 3 },
];
