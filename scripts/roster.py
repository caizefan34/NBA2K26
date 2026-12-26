"""Rebuild the offline, text-only GM snapshot. Requires bs4, Python 3.10+ and curl.
Save this season's public ESPN responses to a cache outside the shipped site.
No portraits, logos, audio, real-world likenesses or opponent game assets are used.
"""
import argparse, subprocess, json, math, re, time
from pathlib import Path
from bs4 import BeautifulSoup

parser=argparse.ArgumentParser()
parser.add_argument("cache",type=Path)
parser.add_argument("--refresh",action="store_true")
args=parser.parse_args()
args.cache.mkdir(parents=True,exist_ok=True)
teams="atl bos bkn cha chi cle det ind mia mil ny orl phi tor wsh dal den gs hou lac lal mem min no okc phx por sac sa utah".split()
ids="ATL BOS BKN CHA CHI CLE DET IND MIA MIL NYK ORL PHI TOR WAS DAL DEN GSW HOU LAC LAL MEM MIN NOP OKC PHX POR SAC SAS UTA".split()
def load(file,url):
    out=args.cache/file
    if args.refresh or not out.is_file():
        tmp=out.with_suffix(".tmp")
        subprocess.run(["curl","--max-time","40","--retry","2","-fsSL",url,"-o",str(tmp)],check=True)
        if file.endswith(".json"):json.loads(tmp.read_text(encoding="utf8"))
        tmp.replace(out);time.sleep(.3)
    raw=out.read_text(encoding="utf8")
    return json.loads(raw) if file.endswith(".json") else raw

def box(year,fn):
    data=load(fn,"https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/statistics/byathlete?region=us&lang=en&contentorigin=espn&isqualified=false&limit=650&season="+str(year)+"&seasontype=2")
    assert data["requestedSeason"]["year"]==year and data["pagination"]["pages"]==1
    keys={c["name"]:c["names"] for c in data["categories"]}
    result={}
    for row in data["athletes"]:
        a=row["athlete"];stat={}
        for c in row["categories"]:stat.update(zip(keys[c["name"]],c["values"]))
        result[a["id"]]=(a,stat)
    return result

now=box(2027,"allstats.json")
last=box(2026,"prior.json")
def sample(values):
    """Keep source totals for reproducible split ratings. No games => no row."""
    if not values or not values.get("gamesPlayed"): return None
    fields=["gamesPlayed","minutes","fieldGoalsMade","fieldGoalsAttempted",
       "threePointFieldGoalsMade","threePointFieldGoalsAttempted",
       "freeThrowsMade","freeThrowsAttempted","assists","turnovers","rebounds","steals","blocks"]
    if any(values.get(key) is None for key in fields): return None
    assert all(values[key]>=0 for key in fields)
    return [int(values[key]) for key in fields]

def rate(pid):
    before=last.get(pid,({},{}))[1]
    current=now.get(pid,({},{}))[1]
    def avg(k):
        if not before:return current.get(k,0)
        weight=min(current.get("gamesPlayed",0)/16,0.7)
        return before.get(k,0)*(1-weight)+current.get(k,0)*weight
    pts,ast,reb,stl,blk,mins=[avg("avg"+s) for s in ["Points","Assists","Rebounds","Steals","Blocks","Minutes"]]
    off=60+.86*pts+1.08*ast+.13*mins+.17*reb
    defense=59+stl*6.3+blk*5.9+reb*.89+mins*.28
    overall=59+pts*.67+ast*.9+reb*.61+stl*2.1+blk*1.95+mins*.12
    cap=lambda n:min(99,max(60,round(n)))
    return tuple(map(cap,(overall,off,defense)))

coaches={};rosters={};dates=set();current_ids=set();rows=[]
for key,tid in zip(teams,ids):
    data=load(key+".json","https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/"+key+"/roster")
    assert data["season"]["year"]==2027 and data["team"]["abbreviation"].lower()==key
    dates.add(data["timestamp"][:10])
    coach=data["coach"][0]
    coaches[tid]=coach["firstName"]+" "+coach["lastName"]
    roster=[]
    for p in data["athletes"]:
        pid=p["id"]
        assert pid not in current_ids
        current_ids.add(pid)
        ovr,off,defense=rate(pid)
        salary=next((x.get("salary") for x in p.get("contracts",[]) if x["season"]["year"]==2027),None)
        if salary is None or salary<=0:
            salary=None
        info=now.get(pid,({},{}))[1]
        stats=([round(info[k],1) for k in ["avgPoints","avgRebounds","avgAssists"]]+[int(info["gamesPlayed"])]) if info else None
        attrs=[pid,p["displayName"],p["position"]["abbreviation"],p.get("jersey",""),p["age"],round(p["height"]*2.54),
               ovr,off,defense,round(salary/1e6,3) if salary else None,stats]
        roster.append(attrs)
    assert len(roster)>=12
    rosters[tid]=sorted(roster,key=lambda a:-a[6])
    rows+=roster
# The league publishes numbers as text. A blank, "0" and "00" are
# different. Use a crosswalk keyed by ID only for its exact snapshot date.
sheet=json.loads(Path(__file__).with_name("nba-20261226.json").read_text(encoding="utf8"))
official=dates=={sheet["date"]}
details={}
if official:
    cached={r[0]:r for r in rows}
    current_ids=set()
    for tid in ids:
        group=[]
        for pid,jersey,pos,cm,lb,dob,age,pro,league_name,family_name in sheet["players"][tid]:
            assert pid not in current_ids
            current_ids.add(pid)
            a,info=now.get(pid,({},{}))
            if pid in cached:
                row=cached[pid]
                row[2:6]=[pos,jersey,age,cm]
            else:
                stats=([round(info[k],1) for k in ["avgPoints","avgRebounds","avgAssists"]]+[int(info["gamesPlayed"])]) if info else None
                row=[pid,a["displayName"],pos,jersey,age,cm,*rate(pid),None,stats]
            group.append(row)
            def metric(key,attempts=None):
                if key not in info or (attempts and not info.get(attempts)):return None
                return round(info[key],1)
            assert family_name and family_name in league_name
            details[pid]=dict(nbaId=sheet["nbaIds"][pid],leagueName=league_name,shirt=family_name.upper(),dob=dob,kg=round(lb*.45359237,1) if lb else None,pro=pro,
              fg=metric("fieldGoalPct","fieldGoalsAttempted"),three=metric("threePointFieldGoalPct","threePointFieldGoalsAttempted"),
              ft=metric("freeThrowPct","freeThrowsAttempted"),mins=metric("avgMinutes"),
              stl=metric("avgSteals"),blk=metric("avgBlocks"),attempt3=metric("avgThreePointFieldGoalsAttempted"),
              totals=[sample(info),sample(last.get(pid,({},{}))[1])],baseline=row[6:9])
        rosters[tid]=sorted(group,key=lambda a:-a[6])
    rows=[r for team in rosters.values() for r in team]
    assert len(rows)==len(current_ids)==526
names={r[1] for r in rows}
pool=[]
for pid,(a,s) in last.items():
    if pid in current_ids or a["displayName"] in names or pid in now:continue
    if s["gamesPlayed"]<14 or not a.get("age") or a["age"]>33:continue
    overall,off,defense=rate(pid)
    pool.append(dict(espn=pid,name=a["displayName"],age=a["age"],pos=a["position"]["abbreviation"],
                     ovr=overall,off=off,**{"def":defense},ask=max(1,round((overall-60)*0.61))))
pool=sorted(pool,key=lambda x:(-x["ovr"],x["name"]))[:20]
board=BeautifulSoup(load("board.html","https://www.tankathon.com/big_board"),"html.parser")
assert "2027" in board.title.text
draft=[]
for n,entry in enumerate(board.select(".mock-row")):
    clean=entry.get_text(" ",strip=True)
    match=re.search(r"(\d{2})\.\d+\s*yrs",clean)
    name=entry.select_one(".mock-row-name")
    if not match or not name:continue
    name=name.get_text(" ",strip=True)
    if name in names or name in {p["name"] for p in pool+draft}:continue
    pos,school=entry.select_one(".mock-row-school-position").get_text(" ",strip=True).split("|",1)
    draft.append(dict(name=name,pos=pos.strip(),age=int(match.group(1)),ovr=round(84-2.01*math.sqrt(n)),scout=school.strip()))
    if len(draft)>=60:break
assert len(draft)>=20
assert len(dates)==1, "Snapshot has multiple retrieval dates"
result={"date":dates.pop(),"season":"2026–27","coaches":coaches,"rosters":rosters,"details":details,"source":"NBA + ESPN" if official else "ESPN","free":pool,"draft":draft}
Path("rosters.js").write_text("// Text and numeric data only. Sources and rating formula in scripts/roster.py.\nconst NBA_SNAPSHOT = "+
    json.dumps(result,ensure_ascii=False,separators=(',',':')).replace('],["','],\n["').replace('},"','},\n"')+";\nwindow.NBA_SNAPSHOT=NBA_SNAPSHOT;\n",encoding="utf8",newline="\n")
print("unique active IDs",len(current_ids),"stats",sum(bool(r[-1]) for r in rows),"known salaries",sum(bool(r[-2]) for r in rows),"coaches",len(coaches),"free",len(pool),"draft",len(draft))
print([(a[1],a[6]) for a in sorted(rows,key=lambda a:-a[6])[:20]])
print("draft preview",draft[:2])
