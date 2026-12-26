/** Five manual slots share the original key. Autosaves have a separate slot. */
const SAVE_KEY = "nba_dynasty_saves_v1";
const MAX_SLOTS = 5;

const DynastySave = {
  listSlots() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY) || "{}") || {}; }
    catch { return {}; }
  },

  getSlot(n) { return this.listSlots()[`slot_${n}`] || null; },

  buildMeta(s) {
    const t = s.league[s.userTeamId];
    return { teamId:t.id, teamName:`${t.city} ${t.name}`, season:s.season, week:s.week,
      phase:s.phase, record:`${t.wins}-${t.losses}`, championships:s.championships || 0,
      savedAt:new Date().toISOString() };
  },

  payload(state) {
    const copy = {...state, decisions:state.decisions.map(({kind,playerId,eventId}) => ({kind,playerId,eventId}))};
    return { meta:this.buildMeta(state), state:copy };
  },

  save(slot, state) {
    if (!Number.isInteger(slot) || slot<0 || slot>MAX_SLOTS) throw new Error("存档槽位无效");
    const all = this.listSlots(), payload = this.payload(state);
    all[`slot_${slot}`] = payload;
    localStorage.setItem(SAVE_KEY, JSON.stringify(all));
    return payload.meta;
  },

  load(slot) { return this.getSlot(slot)?.state || null; },

  delete(slot) {
    const all = this.listSlots();
    delete all[`slot_${slot}`];
    localStorage.setItem(SAVE_KEY, JSON.stringify(all));
  },

  exportJson(state) { return JSON.stringify(this.payload(state), null, 2); },

  importJson(str) {
    const s = JSON.parse(str, (key,value) => {
      if (typeof value === "string" && /[<>"]/.test(value)) throw new Error("存档中包含无法显示的字符");
      return value;
    })?.state;
    if (!s || !TEAMS.some(t=>t.id===s.userTeamId) || !Number.isInteger(s.season) ||
      !["regular","playoffs"].includes(s.phase) || !Array.isArray(s.freeAgents) ||
      !Array.isArray(s.draftProspects) || !Array.isArray(s.log) ||
      !TEAMS.every(t => {
        const team = s.league?.[t.id];
        return team?.id===t.id && team.coach?.bonus && team.arena && Number.isFinite(team.cash)
          && Array.isArray(team.roster) && team.roster.length && team.roster.every(p =>
            typeof p.id==="string" && typeof p.name==="string" && [p.off,p.ovr,p.def,p.salary].every(Number.isFinite));
      }) || (s.phase==="playoffs" && !s.playoffs?.east?.R1)) throw new Error("请选择有效的王朝 JSON 存档");
    return s;
  },
};
window.DynastySave = DynastySave;
window.MAX_SLOTS = MAX_SLOTS;
