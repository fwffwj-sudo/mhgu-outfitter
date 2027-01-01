"""Rebuild armor reachability from stored ingredients and M01 gates independently."""
import sqlite3,json
from pathlib import Path
from functools import cache
folder=Path(__file__).resolve().parent/'out'
main=sqlite3.connect((folder/'mhgu_zh.sqlite').as_uri()+'?mode=ro',uri=True)
db=sqlite3.connect((folder/'progress.sqlite').as_uri()+'?mode=ro',uri=True)
for conn in [db,main]:
    assert conn.execute('pragma integrity_check').fetchone()==('ok',)
    assert not conn.execute('pragma foreign_key_check').fetchall()
@cache
def mask(gates):
    return {(h,v) for h in range(14) for v in range(11) if any(h>=n%16 and v>=n//16 for n in json.loads(gates))}
all_stages=mask('[1,16]')
items={i:mask(g) for i,g in db.execute('select id,gates from material')}
cost={i:json.loads(g) for i,g in db.execute('select * from upgrades')}
stage={}
for p,i,lv,h,v,b in main.execute('select * from armor_stage'):
    stage[p,i,lv]={(H,V) for H,V in all_stages if (all if b else any)([h and H>=h,v and V>=v])}
data={(p,i):(g,m,part) for p,i,g,m,part in db.execute('select * from armor')}
total=0
for p,i,l,r,e,u in main.execute('select part,series_id,max_level,rarity,event_hint,progress_uncertain from armor_catalog'):
    g,m,partial=data[p,i]
    make=json.loads(m)
    assert partial==(not make or any(not items[j] for j in make[::2]))
    current={(h,v) for h,v in all_stages if not e and not u and (not 4<=r<=7 or v>=7 or h>=4) and (not 8<=r<=10 or h>=9)}
    gates=json.loads(g)
    assert len(gates)==l
    for level,gate in enumerate(gates,1):
        current&=stage.get((p,i,level),all_stages)
        mats=make if level==1 else cost[i][level-2] if level-2<len(cost[i]) else []
        if level>1 and not mats:current.clear()
        for j in mats[::2]:
            if level>1 or items[j]:current&=items[j]
        assert current==mask(json.dumps(gate)),(p,i,level)
        total+=1
assert total==51580
quests={i:mask(g) for i,g in db.execute('select id,gates from quest')}
for i,j in db.execute('select quest_id,required_id from prerequisite'):
    assert quests[i]<=quests[j],(i,j)
assert db.execute("select count(*) from audit where kind='category_repair'").fetchone()[0]==730
assert db.execute('select count(*) from prerequisite').fetchone()[0]==250
print(total,'armor levels x',len(all_stages),'progress states and all recorded quest prerequisites OK')
