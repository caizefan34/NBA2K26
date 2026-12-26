/** Text commentary and the box score use the same scoring events. */
const Broadcast = {
  pickStarters(team) {
    const active = team.roster.filter(p => !p.injury);
    const preferred=Array.isArray(team.rotation)?team.rotation.map(id=>active.find(p=>p.id===id)).filter(Boolean):[];
    const rest=[...(active.length ? active : team.roster)].sort((a,b) => b.ovr - a.ovr);
    return [...new Set([...preferred,...rest])].slice(0,8);
  },
  generate(engine, homeId, awayId) {
    const teams = [homeId,awayId].map(id => engine.getTeam(id));
    const ratings = teams.map(t => engine.teamRating(t.id));
    const rotations = teams.map(t => this.pickStarters(t));
    const [homeName,awayName] = teams.map(t => t.name);
    const lines = [`${awayName}客场挑战${homeName}，双方首发登场。`];
    const quarters = [], score = [0,0], boxScore = {};
    for (let i=0; i<2; i++) {
      for (const p of rotations[i]) boxScore[p.id] = { id:p.id, team:teams[i].id, name:p.name, espn:p.espn,
        pts:0,reb:0,ast:0,fgm:0,fga:0,three:0 };
    }
    // Distinct use, rebounding and playmaking shares in the active rotation.
    const roles = rotations.map(list=>list.map((p,j)=>{
      const [points,boards,assists]=p.snapshotStats||[],front=/F|C/.test(p.pos),guard=/G/.test(p.pos);
      const minutes=j<5?1:.73;
      return {line:boxScore[p.id],outside:guard?.52:front&&/C/.test(p.pos)?.18:.36,
        usage:minutes*(2.1+(points??10))*Math.max(.66,1+(p.off-82)*.009),
        glass:minutes*(.3+(boards??(front?5.3:2.9))+(front?.94:.18)),
        pass:minutes*(.31+(assists??(guard?4.1:2.1))+(guard?.5:0))};
    }));
    const player = (i,role,except=null) => {
      const list = roles[i].filter(x=>x.line!==except);
      if(!list.length)return roles[i][0];
      let roll=Math.random()*list.reduce((s,p)=>s+p[role],0);
      return list.find(p=>(roll-=p[role])<=0)||list.at(-1);
    };
    for (let q=1; q<=4 || score[0]===score[1]; q++) {
      const before = [...score], visits = q<5 ? rand(23,27) : 10;
      const label = q<5 ? `第 ${q} 节` : `加时 ${q-4}`;
      lines.push(`— ${label} —`);
      for (let j=0; j<visits; j++) {
        for (let i=0; i<2; i++) {
          const {line:shooter,outside} = player(i,"usage");
          const deep = Math.random() < outside;
          const chance = (deep ? 0.36 : 0.546) + (ratings[i].off-ratings[1-i].def)*0.006 + (i===0 ? 0.012 : 0);
          shooter.fga++;
          if (Math.random() < chance) {
            const value = deep ? 3 : 2;
            shooter.fgm++;
            shooter.pts += value;
            if (deep) shooter.three++;
            score[i] += value;
            const passer = player(i,"pass",shooter).line;
            const assist = passer !== shooter && Math.random() < 0.7;
            if (assist) passer.ast++;
            if (j===0 || j===visits-1 || (q>=4 && j>visits-5) || Math.random()<0.1) {
              const how = deep ? pick(["接球三分命中","外线得手","弧顶三分穿网"]) : pick(["急停跳投命中","突破上篮","转身勾手得分","切入暴扣"]);
              lines.push(`${teams[i].name} · ${assist ? passer.name+" 送出助攻，" : ""}${shooter.name} ${how}。${score[0]}–${score[1]}`);
            }
          } else {
            const defender = player(1-i,"glass").line;
            defender.reb++;
            if (Math.random()<0.025) lines.push(`${defender.name} 保护下后场篮板，${teams[1-i].name}寻找反击机会。`);
          }
        }
      }
      quarters.push({q,home:score[0]-before[0],away:score[1]-before[1]});
      lines.push(`${label}结束 · ${homeName} ${score[0]}–${score[1]} ${awayName}`);
    }
    const homeWin = score[0]>score[1], winner = teams[homeWin ? 0 : 1];
    const rating = p => p.pts + p.ast*1.5 + p.reb;
    const mvp = Object.values(boxScore).filter(p => p.team===winner.id).sort((a,b)=>rating(b)-rating(a))[0];
    lines.push(`终场 · ${winner.name}取胜！${mvp.name} 贡献 ${mvp.pts} 分、${mvp.reb} 篮板和 ${mvp.ast} 助攻。`);
    return {homeId,awayId,homeName,awayName,quarters,totalH:score[0],totalA:score[1],homeWin,lines,mvp,boxScore};
  },
};
window.Broadcast = Broadcast;
