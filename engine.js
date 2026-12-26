/** 游戏引擎 — 模拟、财务、交易 */

class GameEngine {
  constructor() {
    this.state = null;
  }

  newGame(teamId) {
    const teamMeta = TEAMS.find(t => t.id === teamId);
    const league = {};

    TEAMS.forEach(t => {
      const roster = buildRoster(t.id);
      const payroll = roster.reduce((s, p) => s + p.salary, 0);
      league[t.id] = {
        ...t,
        roster,
        chemistry: initTeamChemistry(roster),
        wins: 0,
        losses: 0,
        payroll,
        cash: rand(20, 80),
        fans: rand(55, 92),
        media: rand(40, 85),
        arena: { capacity: rand(18000, 21000), ticketPrice: rand(45, 120), upgrades: 0 },
        coach: teamCoach(t.id),
        hardCap: null,
        picks: [{ year: 2027, round: 1, pick: rand(1, 30) }, { year: 2028, round: 1, pick: rand(1, 30) }],
      };
    });

    this.state = {
      userTeamId: teamId,
      season: 2026,
      phase: "regular",
      week: 0,
      day: "2026-10-20",
      calendarVersion: 2,
      rosterDate: NBA_SNAPSHOT.date,
      gamesPlayed: 0,
      archive: [],
      qualified: false,
      league,
      log: ["2026–27 赛季揭幕 · 每队 82 场，东西部各取前八名。"],
      freeAgents: FREE_AGENTS_POOL.map(fa => ({ ...fa, id: `FA_${fa.name.replace(/\s/g, "")}` })),
      draftProspects: DRAFT_PROSPECTS.map((p, i) => ({ ...p, id: `DR_${i}` })),
      tradeOffer: { mine: [], theirs: [], partner: null },
      decisions: [],
      playoffs: null,
      championships: 0,
      dynastyName: `${teamMeta.city}${teamMeta.name}王朝`,
      lastBroadcast: null,
      book: [],
      achievements: [],
      winStreak: 0,
    };

    this.addStrategyDecision();
    return this.state;
  }

  addStrategyDecision() {
    this.addDecision("选择建队策略", [
      { label: "冲击冠军", fn: () => this.setStrategy("win") },
      { label: "稳健经营", fn: () => this.setStrategy("build") },
      { label: "培养新秀", fn: () => this.setStrategy("tank") },
    ], { kind: "strategy" });
  }

  setStrategy(mode) {
    const t = this.state.league[this.state.userTeamId];
    this.state.strategy = mode;
    if (mode === "win") {
      t.fans = Math.min(100,t.fans+5);
      this.log("🏆 老板批准争冠预算，球迷兴奋不已");
    } else if (mode === "tank") {
      t.fans = Math.max(0,t.fans-8);
      this.log("📉 重建计划公布，赛季票续费率下降");
    } else {
      t.cash += 3;
      this.log("⚖️ 获得 $3M 运营补贴，稳步补强");
    }
    this.state.decisions = this.state.decisions.filter(d => d.title !== "选择建队策略");
  }

  loadState(state) {
    this.state = state;
    const pending = state.decisions || [];
    state.decisions = [];
    state.archive ||= [];
    state.book ||= [];
    if (!state.calendarVersion) {
      // A v1 week included random numbers of games per team. Preserve the roster,
      // historical table and bracket, but never project that week onto a new fixture.
      state.legacyTable = Object.values(state.league).map(t => [t.id,t.wins,t.losses]);
      state.calendarVersion = 2;
      if (state.phase === "playoffs" && state.playoffs) {
        state.gamesPlayed = 82;
        state.qualified = ["east","west"].some(c => state.playoffs[c].R1.some(x =>
          x.homeTeam === state.userTeamId || x.awayTeam === state.userTeamId));
      } else {
        state.gamesPlayed = state.week = state.winStreak = 0;
        state.phase = "regular";
        state.day = `${state.season}-10-20`;
        for (const t of Object.values(state.league)) t.wins = t.losses = 0;
        this.log("旧版存档迁移完成，阵容与经营数据保留，原战绩另存。新版从第 1 场开始。");
      }
    }
    for (const d of pending) {
      if (d.kind === "strategy") this.addStrategyDecision();
      if (d.kind === "agent") {
        const player = this.userTeam().roster.find(p => p.id === d.playerId);
        const ev = AGENT_EVENTS.find(e => e.id === d.eventId);
        if (player && ev) this.addAgentDecision(ev, player);
      }
    }
    if (!this.state.achievements) this.state.achievements = [];
    if (this.state.winStreak === undefined) this.state.winStreak = 0;
    Object.values(this.state.league).forEach(t => {
      if (!t.chemistry) t.chemistry = initTeamChemistry(t.roster);
      t.roster.forEach(p => {
        if (!p.agent) p.agent = { name: pick(AGENT_NAMES), type: pick(AGENT_TYPES) };
      });
    });
    if (this.state.phase === "playoffs") this.ensurePlayoffSchedules();
    return this.state;
  }

  getTeam(id) { return this.state.league[id]; }
  userTeam() { return this.getTeam(this.state.userTeamId); }

  chemistryBonus(teamId) {
    const t = this.getTeam(teamId);
    if (!t.chemistry?.length) return 0;
    const avg = t.chemistry.reduce((s, c) => s + c.level, 0) / t.chemistry.length;
    const bonusSum = t.chemistry.reduce((s, c) => s + (c.level > 70 ? c.bonus : 0), 0);
    return Math.round(avg / 25 + bonusSum / 2);
  }

  teamPayroll(teamId) {
    return this.getTeam(teamId).roster.reduce((s, p) => s + p.salary, 0);
  }

  capStatus(teamId) {
    const payroll = this.teamPayroll(teamId);
    let level = "under";
    if (payroll >= CBA.secondApron) level = "secondApron";
    else if (payroll >= CBA.firstApron) level = "firstApron";
    else if (payroll >= CBA.luxuryTax) level = "tax";
    else if (payroll >= CBA.salaryCap) level = "overCap";
    return { payroll, level };
  }

  teamRating(teamId) {
    const t = this.getTeam(teamId);
    const active = t.roster.filter(p => !p.injury).sort((a,b)=>b.ovr-a.ovr);
    if (!active.length) return { ovr: 50, off: 50, def: 50, chem: 50 };
    // Injured or traded starters are automatically replaced from the active pool.
    const preferred = Array.isArray(t.rotation) ? t.rotation.slice(0,5) : [];
    const chosen = preferred.map(id=>active.find(p=>p.id===id)).filter(Boolean);
    const healthy = Array.from(new Set([...chosen,...active])).slice(0,9);
    const minutes = healthy.map((_,i)=>i<5?34:17.5);
    const total = minutes.reduce((s,n)=>s+n,0);
    const mean = k => healthy.reduce((s,p,i)=>s+minutes[i]*p[k],0)/total;
    const off = mean("off"), def = mean("def"), ovr = mean("ovr"), chem = mean("morale");
    const c = t.coach.bonus;
    const chemB = this.chemistryBonus(teamId);
    return {
      ovr: Math.round(ovr + (c.off + c.def) / 2 + chemB * 0.3),
      off: Math.round(off + (c.off || 0) + chemB * 0.2),
      def: Math.round(def + (c.def || 0) + chemB * 0.15),
      chem: Math.round(chem + (c.morale || 0) + chemB),
    };
  }

  /** One round contains all 15 games. Matchdays 42–82 reverse home court. */
  fixtures(index = this.state.gamesPlayed) {
    const ids = TEAMS.map(t => t.id);
    const round = index % 41;
    const rotation = (round + (this.state.season - 2026) * 7) % 29;
    const fixed = ids.pop();
    const circle = [fixed, ...ids.slice(rotation), ...ids.slice(0, rotation)];
    return Array.from({length: 15}, (_, i) => {
      const a = circle[i], b = circle[29-i];
      const reverse = !!((i + round) % 2) !== (index >= 41);
      return { home: reverse ? b : a, away: reverse ? a : b, gameNum: index + 1 };
    });
  }

  nextGame() {
    const s = this.state;
    const uid = s.userTeamId;
    if (s.phase === "playoffs") {
      const series = this.findUserSeries();
      const g = series && PlayoffSchedule.getNextGame(series);
      if (!g) return null;
      return { ...g, key: [s.season, g.roundKey, g.gameNum, g.home, g.away].join("/") };
    }
    const g = this.fixtures().find(g => g.home === uid || g.away === uid);
    return { ...g, date: s.day, roundLabel: "常规赛", key: [s.season, "R", g.gameNum, g.home, g.away].join("/") };
  }

  /** All play styles consume exactly one fixture through this method. */
  finishGame(key, homeScore, awayScore, source = "实战", recap = null) {
    const g = this.nextGame();
    if (!g || g.key !== key) throw new Error("赛程已经更新");
    if (![homeScore,awayScore].every(v => Number.isInteger(v) && v >= 0) || homeScore === awayScore)
      throw new Error("比分无效，平局需要加时");
    if (recap && (recap.totalH!==homeScore || recap.totalA!==awayScore ||
        recap.homeId!==g.home || recap.awayId!==g.away)) throw new Error("战报和赛程不一致");
    const result = { homeScore, awayScore, homeWin: homeScore > awayScore, source, recap };
    if (this.state.phase === "playoffs") this.simPlayoffRound(result);
    else this.playRound(result);
  }

  simNextUserGame() {
    const g = this.nextGame();
    if (!g) { this.simPlayoffRound(); return null; }
    const b = Broadcast.generate(this, g.home, g.away);
    this.finishGame(g.key, b.totalH, b.totalA, "解说", b);
    return { type: g.roundKey ? "playoff" : "regular", broadcast: b, scheduleGame: g };
  }

  simGame(homeId, awayId, result = null) {
    const home = this.getTeam(homeId), away = this.getTeam(awayId);
    if (!result && [homeId,awayId].includes(this.state.userTeamId)) {
      const recap=Broadcast.generate(this,homeId,awayId);
      result={homeScore:recap.totalH,awayScore:recap.totalA,homeWin:recap.homeWin,source:"模拟",recap};
    }
    if (!result) {
      const hr = this.teamRating(homeId), ar = this.teamRating(awayId);
      const pace = rand(-9, 9);
      let h = Math.round(112 + pace + (hr.off - ar.def) * 0.85 + rand(-14, 14));
      let a = Math.round(109 + pace + (ar.off - hr.def) * 0.85 + rand(-14, 14));
      if (h === a) { h += rand(7,16); a += rand(7,16); }
      if (h === a) Math.random() < 0.5 ? h++ : a++;
      result = { homeScore: h, awayScore: a, homeWin: h > a, source: "模拟" };
    }
    const { homeScore, awayScore, homeWin, source } = result;
    const s = this.state;
    if (s.phase === "regular") {
      (homeWin ? home : away).wins++;
      (homeWin ? away : home).losses++;
    }
    if (homeId === s.userTeamId || awayId === s.userTeamId) {
      const atHome = homeId === s.userTeamId;
      const win = homeWin === atHome;
      const us = this.userTeam(), opp = atHome ? away : home;
      const a = atHome ? homeScore : awayScore, b = atHome ? awayScore : homeScore;
      this.log(`${source} · ${atHome ? "主" : "客"}场 ${win ? "胜" : "负"} ${opp.name}  ${a}–${b}`, win ? "win" : "loss");
      const game=this.nextGame();
      s.previousGame = { homeId, awayId, homeScore, awayScore, source, date:game?.date||s.day };
      this.recordBox(game,result.recap);
      us.fans = Math.max(20, Math.min(100, us.fans + (win ? rand(0,2) : -rand(0,1))));
      s.winStreak = win ? s.winStreak + 1 : 0;
      if ([5,10,15].includes(s.winStreak)) this.log(`连胜纪录 · ${s.winStreak} 场！`);
      this.processFinance(s.userTeamId, atHome);
      this.maybeInjury(us);
      this.checkAchievements();
    }
    return result;
  }

  recordBox(game,recap) {
    const s=this.state;
    if(s.book[0]?.season!==s.season)s.book=[];
    // Pack one season of boxes, excluding repeated full play-by-play from each slot.
    const compact=t=>Object.values(recap?.boxScore||{}).filter(p=>p.team===t).map(p=>[
      p.name,p.espn||null,p.pts,p.reb,p.ast,p.fgm,p.fga,p.three??p.tpm,p.ftm??null,p.fta??null,
      ...(p.seconds==null?[]:[p.seconds,p.plus??null,p.stl??null,p.blk??null,p.tov??null,p.pf??null])
    ]);
    const {homeId,awayId}=s.previousGame;
    s.book.push({...s.previousGame,season:s.season,round:game?.roundLabel||"常规赛",
      num:game?.gameNum||s.gamesPlayed+1,post:s.phase==="playoffs",
      periods:recap?.quarters?.map(q=>[q.home,q.away])||[],
      players:[compact(homeId),compact(awayId)]});
    s.lastBroadcast=recap||null;
  }

  maybeInjury(team) {
    if (team.roster.filter(p => !p.injury).length <= 5) return;
    if (Math.random() > (team.rest ? 0.02 : 0.055)) return;
    const candidates = team.roster.filter(p => !p.injury);
    if (!candidates.length) return;
    const p = pick(candidates);
    p.injury = { weeks: rand(1, 8), type: pick(["脚踝", "膝盖", "腹股沟", "手指"]) };
    if (team === this.userTeam()) {
      this.log(`🚑 ${p.name} 受伤 (${p.injury.type})，预计缺席 ${p.injury.weeks} 周`);
    }
  }

  playRound(userResult) {
    const s = this.state;
    if (s.phase !== "regular" || s.gamesPlayed >= 82) return;
    for (const g of this.fixtures()) {
      const mine = g.home === s.userTeamId || g.away === s.userTeamId;
      this.simGame(g.home, g.away, mine ? userResult : null);
    }
    s.gamesPlayed++;
    s.day = this.addDays(`${s.season}-10-20`, Math.floor(s.gamesPlayed * 2.2));
    if (s.gamesPlayed % 3 === 0 || s.gamesPlayed === 82) {
      s.week++;
      this.processInjuries();
      this.randomEvent();
      if (Math.random() < 0.22) this.triggerAgentEvent();
      this.checkStoryEvents();
      this.userTeam().rest = false;
    }
    if (s.gamesPlayed === 82) {
      s.qualified = this.isUserInPlayoffs();
      s.phase = "playoffs";
      this.initPlayoffs();
      this.log("常规赛收官 · 对阵表已生成，前往「联盟」查看。");
    }
    this.checkAchievements();
    return s;
  }

  simWeek() {
    if (this.state.phase === "playoffs") return this.simPlayoffRound();
    const rounds = Math.min(3 - this.state.gamesPlayed % 3, 82 - this.state.gamesPlayed);
    for (let i = 0; i < rounds; i++) this.playRound();
    return this.state;
  }

  addDays(dateStr, days) {
    return new Date(Date.parse(dateStr + "T00:00:00Z") + days * 86400000).toISOString().slice(0, 10);
  }

  processInjuries() {
    Object.values(this.state.league).forEach(t => {
      t.roster.forEach(p => {
        if (p.injury) {
          p.injury.weeks--;
          if (p.injury.weeks <= 0) {
            p.injury = null;
            if (t === this.userTeam()) this.log(`💪 ${p.name} 伤愈复出`);
          }
        }
      });
    });
  }

  processFinance(userId, atHome) {
    const t = this.getTeam(userId);
    const revenue = atHome ? t.arena.capacity * t.arena.ticketPrice * Math.min(1, t.fans / 80) / 1e6 : 0;
    const payroll = this.teamPayroll(userId);
    const tax = Math.max(0, payroll - CBA.luxuryTax) * 1.5;
    // Dollars to millions. The season budget includes a simplified media deal.
    const net = this.state.phase === "regular" ? (136 + t.media / 5 - payroll - t.coach.salary - tax) / 82 : 0;
    t.cash += net + revenue;
  }

  randomEvent() {
    if (Math.random() > 0.35) return;
    const ev = pick(EVENTS_RANDOM);
    const t = this.userTeam();
    if (ev.effect.media) t.media = Math.max(0, Math.min(100, t.media + ev.effect.media));
    if (ev.effect.fans) t.fans = Math.max(0, Math.min(100, t.fans + ev.effect.fans));
    if (ev.effect.cash) t.cash += ev.effect.cash;
    if (ev.effect.moraleAll) t.roster.forEach(p => p.morale = Math.min(99, p.morale + ev.effect.moraleAll));
    if (ev.effect.injury) this.maybeInjury(t);
    this.log(`📌 ${ev.text}`);
  }

  checkStoryEvents() {
    const hit = STORY_EVENTS.find(e => e.week === this.state.week);
    if (hit) this.log(hit.text);
  }

  trainTeam() {
    const t = this.userTeam();
    if (t.cash < 0.5 || t.trained === this.state.week) return;
    t.trained = this.state.week;
    t.roster.forEach(p => {
      if (p.age < 26 && !p.injury) {
        const gain = Math.random() < (this.state.strategy === "tank" ? 0.36 : 0.20) + (t.coach.bonus.dev || 0)*0.025 ? 1 : 0;
        p.ovr = Math.min(99, p.ovr + gain);
        p.off = Math.min(99, p.off + gain);
        p.def = Math.min(99, p.def + (gain ? rand(0, 1) : 0));
      }
    });
    t.cash -= 0.5;
    this.log("🏋️ 全队加练完成，年轻球员获得成长");
  }

  restStars() {
    const t = this.userTeam();
    if (t.rest) return;
    t.rest = true;
    const stars = [...t.roster].sort((a, b) => b.ovr - a.ovr).slice(0, 5);
    stars.forEach(p => { p.morale = Math.min(99, p.morale + 3); });
    this.log("😴 主力轮休，降低伤病风险");
  }

  signFreeAgent(faId, years, salary) {
    const fa = this.state.freeAgents.find(f => f.id === faId);
    if (!Number.isFinite(salary) || salary <= 0) return { ok: false, msg: "报价无效" };
    if (!fa) return { ok: false, msg: "球员不存在" };
    const t = this.userTeam();
    const cap = this.capStatus(this.state.userTeamId);
    if (cap.level === "secondApron") return { ok: false, msg: "第二围裙球队无法使用中产特例签约" };
    if (t.roster.length >= ROSTER_LIMIT) return { ok: false, msg: "名单已满（含替补共 20 人）" };
    if (salary < fa.ask * 0.85) return { ok: false, msg: `${fa.name} 拒绝了报价（期望 ≥ $${fa.ask}M）` };
    if (this.teamPayroll(this.state.userTeamId) + salary > CBA.firstApron && years > 2) {
      return { ok: false, msg: "超过第一围裙，长期合同受限" };
    }

    const player = createPlayer({ ...fa, salary, years }, this.state.userTeamId);
    t.roster.push(player);
    this.state.freeAgents = this.state.freeAgents.filter(f => f.id !== faId);
    t.media += 2;
    this.log(`✍️ 签约 ${fa.name} — ${years}年 $${salary}M/年`);
    return { ok: true };
  }

  releasePlayer(playerId) {
    const t = this.userTeam();
    const idx = t.roster.findIndex(p => p.id === playerId);
    if (idx < 0 || t.roster.length <= 5 || (!t.roster[idx].injury && t.roster.filter(p => !p.injury).length <= 5)) return false;
    const p = t.roster[idx];
    t.roster.splice(idx, 1);
    t.chemistry = t.chemistry.filter(c => c.playerA !== p.id && c.playerB !== p.id);
    this.state.decisions = this.state.decisions.filter(d => d.playerId !== p.id);
    t.cash -= p.salary * 0.5;
    t.fans = Math.max(0,t.fans-2);
    this.log(`👋 裁掉 ${p.name}，承担50%死工资`);
  }

  checkTrade(partnerId, myIds, theirIds) {
    const me = this.userTeam();
    const them = this.getTeam(partnerId);
    if (!them || me === them || new Set(myIds).size !== myIds.length || new Set(theirIds).size !== theirIds.length)
      return { ok: false, msg: "交易名单无效" };
    const capMe = this.capStatus(this.state.userTeamId);
    if (capMe.level === "secondApron" && (myIds.length > 1 || theirIds.length > 1)) {
      return { ok: false, msg: "第二围裙球队不可聚合薪资交易" };
    }

    const myPlayers = myIds.map(id => me.roster.find(p => p.id === id)).filter(Boolean);
    const theirPlayers = theirIds.map(id => them.roster.find(p => p.id === id)).filter(Boolean);
    if (!myPlayers.length || !theirPlayers.length) return { ok: false, msg: "请选择球员" };

    if (myPlayers.length !== myIds.length || theirPlayers.length !== theirIds.length) return { ok:false, msg:"名单已更新，请重新选择球员" };
    const newMine = me.roster.filter(p => !myIds.includes(p.id)).concat(theirPlayers);
    const newTheirs = them.roster.filter(p => !theirIds.includes(p.id)).concat(myPlayers);
    if ([newMine,newTheirs].some(r => r.length > ROSTER_LIMIT || r.filter(p => !p.injury).length < 5))
      return {ok: false, msg: "交易后两队须各有 5 名健康球员，名单上限为 20 人"};
    const mySal = myPlayers.reduce((s, p) => s + p.salary, 0);
    const theirSal = theirPlayers.reduce((s, p) => s + p.salary, 0);
    if (Math.abs(mySal - theirSal) > 5) return { ok: false, msg: "薪资不匹配（差额需在 $5M 内）" };

    return {ok:true,me,them,myPlayers,theirPlayers,newMine,newTheirs};
  }

  proposeTrade(partnerId, myIds, theirIds) {
    const offer = this.checkTrade(partnerId, myIds, theirIds);
    if (!offer.ok) return offer;
    const {me,them,myPlayers,theirPlayers,newMine,newTheirs}=offer;
    const myVal = myPlayers.reduce((s, p) => s + p.ovr, 0);
    const theirVal = theirPlayers.reduce((s, p) => s + p.ovr, 0);
    const accept = myVal - theirVal + rand(-4, 6) >= 0;

    if (!accept) return { ok: false, msg: `${them.name} 拒绝了交易提案` };

    myPlayers.forEach(p => { p.teamId = partnerId; });
    theirPlayers.forEach(p => { p.teamId = this.state.userTeamId; });
    me.roster = newMine;
    them.roster = newTheirs;
    this.state.decisions = this.state.decisions.filter(d => !myIds.includes(d.playerId));
    for (const t of [me,them]) {
      const ids = new Set(t.roster.map(p => p.id));
      t.chemistry = t.chemistry.filter(c => ids.has(c.playerA) && ids.has(c.playerB));
      for (const link of initTeamChemistry(t.roster))
        if (t.chemistry.length < 5 && !t.chemistry.some(c => c.id === link.id)) t.chemistry.push(link);
    }
    me.media += 3;
    this.log(`🔄 交易完成！送出 ${myPlayers.map(p => p.name).join("、")}，得到 ${theirPlayers.map(p => p.name).join("、")}`);
    return { ok: true };
  }

  draftPlayer(prospectId) {
    const p = this.state.draftProspects.find(x => x.id === prospectId);
    if (!p) return;
    const t = this.userTeam();
    if (t.roster.length >= ROSTER_LIMIT || !t.picks.some(x => x.year === this.state.season+1)) return false;
    t.picks = t.picks.filter(x => x.year !== this.state.season+1);
    const player = createPlayer({
      name: p.name, pos: p.pos, age: p.age,
      ovr: p.ovr, off: p.ovr - 2, def: p.ovr - 4,
      salary: 8, years: 4,
    }, this.state.userTeamId);
    t.roster.push(player);
    this.state.draftProspects = this.state.draftProspects.filter(x => x.id !== prospectId);
    this.log(`🎓 选秀选中 ${p.name}（${p.scout}）`);
  }

  upgradeArena(type) {
    const t = this.userTeam();
    const costs = { seats: 15, luxury: 25, jumbotron: 10 };
    const cost = costs[type];
    if (t.cash < cost) return { ok: false, msg: "现金不足" };
    t.cash -= cost;
    if (type === "seats") t.arena.capacity += 1500;
    if (type === "luxury") { t.arena.ticketPrice += 15; t.fans += 5; }
    if (type === "jumbotron") t.fans += 8;
    t.arena.upgrades++;
    this.log(`🏟️ 球馆升级：${type === "seats" ? "扩容" : type === "luxury" ? " luxury suite" : " 大屏"}完成`);
    return { ok: true };
  }

  hireCoach(coach) {
    const t = this.userTeam();
    if (t.cash < coach.salary) return { ok: false, msg: "无法承担教练薪资" };
    t.coach = { ...coach };
    t.cash -= coach.salary;
    this.log(`📋 聘请 ${coach.name}（${coach.style}体系）`);
    return { ok: true };
  }

  seedConference(conf) {
    const seeded = TEAMS.filter(t => t.conf === conf)
      .map(t => ({ id: t.id, w: this.getTeam(t.id).wins }))
      .sort((a, b) => b.w - a.w)
      .slice(0, 8);
    const pairs = [[0, 7], [3, 4], [1, 6], [2, 5]];
    return pairs.map(([hi, lo]) => this.createSeries(seeded[hi].id, seeded[lo].id));
  }

  createSeries(t1, t2) {
    if (this.getTeam(t2).wins > this.getTeam(t1).wins) [t1, t2] = [t2, t1];
    return {
      homeTeam: t1,
      awayTeam: t2,
      winsHome: 0,
      winsAway: 0,
      done: false,
      winner: null,
      games: [],
    };
  }

  initPlayoffs() {
    const start = this.addDays(this.state.day, 3);
    this.state.playoffs = {
      roundIndex: 0,
      roundNames: ["首轮", "半决赛", "分区决赛", "总决赛"],
      east: { R1: this.seedConference("East"), CSF: [], CF: [], champ: null },
      west: { R1: this.seedConference("West"), CSF: [], CF: [], champ: null },
      finals: null,
      history: [],
      currentDate: start,
      masterSchedule: [],
    };
    PlayoffSchedule.initAllSchedules(this.state.playoffs, start);
    this.state.day = start;
    this.log(`🏀 季后赛对阵出炉！首轮将于 ${PlayoffSchedule.formatDateCN(start)} 开打 — 查看「季后赛赛程」`);
  }

  currentRoundKey() {
    return ["R1", "CSF", "CF"][this.state.playoffs.roundIndex] || "FINALS";
  }

  getActiveSeries(conf) {
    const po = this.state.playoffs;
    if (!po) return [];
    if (po.roundIndex >= 3) return po.finals ? [po.finals] : [];
    const key = this.currentRoundKey();
    return po[conf.toLowerCase()]?.[key] || [];
  }

  findUserSeries() {
    const uid = this.state.userTeamId;
    const conf = TEAMS.find(t => t.id === uid).conf;
    const all = this.getActiveSeries(conf);
    if (this.state.playoffs.roundIndex >= 3 && this.state.playoffs.finals) {
      const f = this.state.playoffs.finals;
      if (!f.done && (f.homeTeam === uid || f.awayTeam === uid)) return f;
    }
    return all.find(s => !s.done && (s.homeTeam === uid || s.awayTeam === uid));
  }

  applySeriesResult(series, gameHome, gameAway, homeWin, scoreStr) {
    const g = {
      home: gameHome,
      away: gameAway,
      score: scoreStr,
      winner: homeWin ? gameHome : gameAway,
      gameNum: series.games.length + 1,
    };
    series.games.push(g);
    if (homeWin) {
      if (gameHome === series.homeTeam) series.winsHome++;
      else series.winsAway++;
    } else {
      if (gameAway === series.homeTeam) series.winsHome++;
      else series.winsAway++;
    }
    if (series.winsHome >= 4) { series.done = true; series.winner = series.homeTeam; }
    if (series.winsAway >= 4) { series.done = true; series.winner = series.awayTeam; }
    const wName = TEAMS.find(t => t.id === series.winner)?.name;
    if (series.done) {
      this.log(`🏆 系列赛结束：${wName} 晋级 (${series.winsHome}-${series.winsAway})`);
      this.state.playoffs.history.push({
        round: series.roundKey || this.currentRoundKey(),
        winner: series.winner,
        score: `${series.winsHome}-${series.winsAway}`,
      });
      PlayoffSchedule.rebuildMaster(this.state.playoffs);
    }
  }

  recordPlayoffGameResult(series, game, result) {
    PlayoffSchedule.markPlayed(series, game, result);
    game.score = `${result.homeScore}-${result.awayScore}`;
    this.applySeriesResult(series, game.home, game.away, result.homeWin, game.score);

  }

  advanceConference(conf) {
    const po = this.state.playoffs;
    const key = this.currentRoundKey();
    const series = (po[conf][key] || []).filter(s => s.done);
    if (!series.length) return;
    const winners = series.map(s => s.winner);
    const nextKey = { R1: "CSF", CSF: "CF", CF: null }[key];
    if (!nextKey) {
      po[conf].champ = winners[0] || null;
      return;
    }
    po[conf][nextKey] = [];
    for (let i = 0; i < winners.length; i += 2) {
      if (winners[i + 1]) {
        const s = this.createSeries(winners[i], winners[i + 1]);
        PlayoffSchedule.attachNewSeries(s, nextKey, po);
        po[conf][nextKey].push(s);
      }
    }
    PlayoffSchedule.rebuildMaster(po);
  }

  checkConferenceChamps() {
    const po = this.state.playoffs;
    const key = this.currentRoundKey();
    if (key !== "CF") return;
    if (po.east.CF?.length === 1 && po.east.CF[0].done) po.east.champ = po.east.CF[0].winner;
    if (po.west.CF?.length === 1 && po.west.CF[0].done) po.west.champ = po.west.CF[0].winner;
    if (po.east.champ && po.west.champ && !po.finals) {
      po.roundIndex = 3;
      po.finals = this.createSeries(po.west.champ, po.east.champ);
      PlayoffSchedule.attachNewSeries(po.finals, "FINALS", po);
      const fd = po.roundDates.FINALS;
      this.log(`🔥 总决赛 ${PlayoffSchedule.formatDateCN(fd)} 开打：${TEAMS.find(t => t.id === po.west.champ).name} vs ${TEAMS.find(t => t.id === po.east.champ).name}`);
    }
  }

  simPlayoffRound(userResult = null) {
    const s = this.state, po = s.playoffs;
    if (s.phase !== "playoffs" || !po) return s;
    const key = this.currentRoundKey();
    const active = PlayoffSchedule.getAllActiveSeries(po);
    for (const series of active) {
      const g = PlayoffSchedule.getNextGame(series);
      if (!g) continue;
      const mine = g.home === s.userTeamId || g.away === s.userTeamId;
      this.recordPlayoffGameResult(series, g, this.simGame(g.home, g.away, mine ? userResult : null));
    }
    if (active.some(x => x.games.length % 3 === 0)) this.processInjuries();
    if (po.finals?.done) return this.endSeason(po.finals.winner);
    if (active.every(series => series.done)) {
      this.advanceConference("east");
      this.advanceConference("west");
      if (key === "CF") this.checkConferenceChamps();
      else if (po.roundIndex < 2) po.roundIndex++;
    }
    PlayoffSchedule.rebuildMaster(po);
    po.currentDate = PlayoffSchedule.getNextPlayoffDate(po);
    s.day = po.currentDate || s.day;
    return s;
  }

  getPlayoffScheduleView() {
    const po = this.state?.playoffs;
    if (!po) return null;
    return {
      roundDates: po.roundDates,
      currentDate: po.currentDate,
      master: po.masterSchedule || [],
      userGames: PlayoffSchedule.getUserSchedule(po, this.state.userTeamId),
      userNext: PlayoffSchedule.getUpcomingUserGame(po, this.state.userTeamId),
      userSeries: this.findUserSeries(),
    };
  }

  ensurePlayoffSchedules() {
    const po = this.state?.playoffs;
    if (!po) return;
    const start = po.scheduleStart || po.roundDates?.R1 || this.state.day;
    po.scheduleStart = start;
    let needsRebuild = !po.masterSchedule?.length;
    if (!po.roundDates) {
      po.roundDates = {};
      Object.entries(PLAYOFF_ROUND_DAYS).forEach(([k, off]) => {
        po.roundDates[k] = PlayoffSchedule.addDays(start, off);
      });
      needsRebuild = true;
    }
    ["east", "west"].forEach(conf => {
      ["R1", "CSF", "CF"].forEach(k => {
        (po[conf][k] || []).forEach(series => {
          if (!series.schedule) {
            PlayoffSchedule.attachNewSeries(series, k, po);
            needsRebuild = true;
          }
        });
      });
    });
    if (po.finals && !po.finals.schedule) {
      PlayoffSchedule.attachNewSeries(po.finals, "FINALS", po);
      needsRebuild = true;
    }
    PlayoffSchedule.rebuildMaster(po);
    po.currentDate = PlayoffSchedule.getNextPlayoffDate(po);
  }

  endSeason(championId) {
    const s = this.state;
    const champ = TEAMS.find(t => t.id === championId);
    if (championId === s.userTeamId) {
      s.championships++;
      this.log(`🏆🏆🏆 恭喜！夺得第 ${s.championships} 座总冠军！`);
    } else {
      this.log(`🏆 ${champ.name} 夺得总冠军，休赛期即将开始`);
    }
    this.checkAchievements();
    s.archive.push({ season:s.season, championId, wins:this.userTeam().wins, losses:this.userTeam().losses,
      history: s.playoffs.history.slice() });
    s.phase = "regular";
    s.week = s.gamesPlayed = s.winStreak = 0;
    s.season++;
    s.day = `${s.season}-10-20`;
    s.playoffs = null;
    s.qualified = false;
    s.strategy = null;
    s.decisions = [];
    const free = s.freeAgents.slice();
    for (const t of Object.values(s.league)) {
      t.wins = t.losses = 0;
      t.trained = t.bonded = -1;
      t.rest = false;
      t.picks = [{year:s.season+1,round:1,pick:rand(1,30)}, {year:s.season+2,round:1,pick:rand(1,30)}];
      const stay=new Set([...t.roster].sort((a,b)=>b.yearsLeft-a.yearsLeft||b.ovr-a.ovr)
        .slice(0,Math.min(8,t.roster.length)).map(p=>p.id));
      for (const p of t.roster) {
        p.injury = null; p.age++; p.yearsLeft--;p.realSalary=false;
        const change = p.age > 33 ? -rand(1,3) : p.age < 25 ? rand(0,2) : 0;
        for (const k of ["ovr","off","def"]) p[k] = Math.max(55,Math.min(99,p[k]+change));
        if (p.yearsLeft<=0 && stay.has(p.id)){
          p.yearsLeft=1;
          if(t.id===s.userTeamId)this.log(`${p.name} 留队一年，保证基础轮换人数`);
        }
        if (p.yearsLeft <= 0) {
          if (p.age < 40) free.push({...p, id:"FA_"+p.id, ask:Math.max(2,Math.round(p.salary*0.9))});
          if (t.id === s.userTeamId) this.log(`${p.name} 合同到期，${p.age < 40 ? "进入自由市场" : "退役"}`);
        }
      }
      t.roster = t.roster.filter(p => p.yearsLeft > 0);
      const short = t.id === s.userTeamId ? 8 : 12;
      t.openings = Math.max(0,short-t.roster.length);
      t.chemistry = initTeamChemistry(t.roster);
    }
    // Only use actual roster identities. No invented replacements when the pool empties.
    free.sort((a,b)=>b.ovr-a.ovr);
    for(const t of Object.values(s.league)){
      while(t.openings>0){
        const candidate = free.find(p=>p.teamId!==t.id && p.teamId!==s.userTeamId);
        if(candidate){
          free.splice(free.indexOf(candidate),1);
          t.roster.push(createPlayer({...candidate,stats:candidate.snapshotStats,realSalary:false,salary:candidate.ask,years:rand(1,4)},t.id));
        }else break;
        t.openings--;
      }
      delete t.openings;
      t.chemistry=initTeamChemistry(t.roster);
    }
    s.freeAgents=free.filter((p,i)=>i<36 || p.teamId===s.userTeamId).map((p,i)=>({...p,id:`FA_${s.season}_${i}`}));
    const offset=(s.season-2026)*20;
    const round=NBA_SNAPSHOT.draft.slice(offset,offset+20);
    s.draftProspects=round.map((p,i)=>({...p,age:p.age+s.season-2026,id:`DR_${s.season}_${i}`}));
    this.addStrategyDecision();
    return s;
  }

  triggerAgentEvent() {
    const t = this.userTeam();
    const stars = [...t.roster].filter(p => !p.injury).sort((a, b) => b.ovr - a.ovr);
    if (!stars.length) return;
    const p = pick(stars.slice(0, 6));
    const ev = pick(AGENT_EVENTS);
    this.addAgentDecision(ev, p);
  }

  addAgentDecision(ev,p) {
    if (this.state.decisions.some(d=>d.playerId === p.id)) return;
    const title = ev.title;
    const text = ev.text(p);

    const decisionTitle = `${title}：${p.name}`;
    this.addDecision(decisionTitle, [
      {
        label: "接受",
        fn: () => this.resolveAgent(ev.effect, p, true),
      },
      {
        label: "拒绝",
        fn: () => this.resolveAgent(ev.effect, p, false),
      },
    ], {kind:"agent", playerId:p.id, eventId:ev.id});
    if (this.state.decisions.length > 0 && !this.state.log.some(l=>l.msg?.includes(text))) this.log(`📞 经纪人事件：${text}`);
  }

  resolveAgent(effect, player, accept) {
    const t = this.userTeam();
    if (effect === "extension" && accept) {
      player.salary = +(player.salary * 1.15).toFixed(1);
      player.yearsLeft += 1;
      player.morale = Math.min(99, player.morale + 8);
      this.log(`✍️ 与 ${player.name} 续约，薪资涨至 $${player.salary}M`);
    } else if (effect === "extension" && !accept) {
      player.morale -= 12;
      this.log(`${player.name} 对管理层不满`);
    } else if (effect === "trade" && accept) {
      this.log(`🔄 将 ${player.name} 列入交易清单`);
      t.media -= 3;
    } else if (effect === "trade" && !accept) {
      player.morale = Math.min(99, player.morale + 5);
    } else if (effect === "media" && accept) {
      t.cash += 3;
      t.media += 5;
      player.morale -= 3;
    } else if (effect === "chem_down") {
      if (accept) {
        t.chemistry.forEach(c => { if (c.playerA === player.id || c.playerB === player.id) c.level -= 15; });
        player.morale += 5;
      } else player.morale -= 8;
    } else if (effect === "paycut" && accept) {
      player.salary = +(player.salary * 0.9).toFixed(1);
      player.morale += 10;
      t.chemistry.forEach(c => { if (c.playerA === player.id || c.playerB === player.id) c.level = Math.min(99, c.level + 10); });
      this.log(`${player.name} 降薪留队，化学反应提升`);
    }
    if (accept && ["extension","paycut"].includes(effect)) player.realSalary=false;
    this.state.decisions = this.state.decisions.filter(d => d.playerId !== player.id);
  }

  teamBuilding() {
    const t = this.userTeam();
    t.chemistry.forEach(c => {
      c.level = Math.min(99, c.level + rand(2, 6));
    });
    t.cash -= 1;
    this.log("🤝 球队团建完成，化学反应全面提升");
  }

  isUserInPlayoffs() {
    const userId = this.state.userTeamId;
    const conf = TEAMS.find(t => t.id === userId).conf;
    const top8 = TEAMS.filter(t => t.conf === conf)
      .sort((a, b) => this.getTeam(b.id).wins - this.getTeam(a.id).wins)
      .slice(0, 8).map(t => t.id);
    return top8.includes(userId);
  }

  getPlayoffOpponent() {
    const userId = this.state.userTeamId;
    const conf = TEAMS.find(t => t.id === userId).conf;
    const others = TEAMS.filter(t => t.conf === conf && t.id !== userId).map(t => t.id);
    return pick(others);
  }

  log(msg, cls = "") {
    this.state.log.unshift({ msg, cls, week: this.state.week });
    if (this.state.log.length > 80) this.state.log.pop();
  }

  addDecision(title, options, data = {}) {
    this.state.decisions.push({ title, options, ...data });
  }

  getStandings() {
    const east = TEAMS.filter(t => t.conf === "East")
      .map(t => ({ ...t, ...this.getTeam(t.id) }))
      .sort((a, b) => b.wins - a.wins || a.losses - b.losses);
    const west = TEAMS.filter(t => t.conf === "West")
      .map(t => ({ ...t, ...this.getTeam(t.id) }))
      .sort((a, b) => b.wins - a.wins || a.losses - b.losses);
    return { east, west };
  }

  checkAchievements() {
    const s = this.state;
    const newAchievements = [];
    ACHIEVEMENTS.forEach(a => {
      if (!s.achievements.includes(a.id) && a.check(s)) {
        s.achievements.push(a.id);
        newAchievements.push(a);
      }
    });
    newAchievements.forEach(a => {
      this.log(`${a.icon} 成就解锁：${a.name} — ${a.desc}`);
    });
    return newAchievements;
  }
}

window.GameEngine = GameEngine;
