"""Project M01's immutable SQLite into browser tables. Never execute raw JS."""
from pathlib import Path
import json
import sqlite3
import hashlib
from collections import defaultdict

HERE=Path(__file__).resolve().parent
source=HERE.parent/'out/mhgu_zh.sqlite'
db=sqlite3.connect(source.as_uri()+'?mode=ro',uri=True)
q=db.execute
if q('pragma user_version').fetchone()[0]!=1 or q('pragma foreign_key_check').fetchone():
    raise RuntimeError('M01 版本或外键异常')
data={'hash':hashlib.sha256(source.read_bytes()).hexdigest()}
translations=json.loads((HERE.parent/'data/game_text.json').read_text('utf8'))
translations['skills']={i:ja for i,ja in q('select id,ja from skill')}
translations['charms']={i:en for i,en in q('select id,en from talisman')}
assert len(translations['skills'])==len(translations['descriptions'])
assert all(str(i) in translations['descriptions'] for i in translations['skills'])
data['localized']=translations
trees={k:dict(id=k,name=z,english=en,ja=j,aliases=[],steps=[]) for k,z,en,j in q('select id,zh,en,ja from skill_tree')}
for k,term in q('select distinct tree_id,term from skill_alias order by tree_id,term'):
    trees[k]['aliases'].append(term)
links=defaultdict(list)
for root,tree_id,points in q('select g.parent,s.tree_id,s.threshold from skill_grant g join skill s on s.id=g.child order by 1,2'):
    links[root].append([tree_id,points])
for code,k,p,name,en,desc,usage in q('select id,tree_id,threshold,zh,en,description_zh,usage_hint from skill order by tree_id,abs(threshold),threshold'):
    trees[k]['steps'].append(dict(id=code,tree=k,n=p,name=name,en=en,desc=desc,usage=usage,grants=links[code]))
data['trees']=trees
step_names=defaultdict(list)
for code,term in q('''select distinct s.id,a.term from skill_alias a
                       join skill s on s.tree_id=a.tree_id and s.threshold=a.threshold
                       where s.threshold>0 order by s.id,a.term'''):
    step_names[code].append(term)
data['stepNames']=step_names
data['rules']={kind:[t,n] for kind,t,n in q('select code,tree_id,param from skill_rule where tree_id is not null')}
parts=['head','chest','arms','waist','legs']
data['armor']={p:{} for p in parts}
for row in q('select part,series_id,zh,en,ja,series_en,gender,style,equip_hint,rarity,slots,fire,water,thunder,ice,dragon,torso_up from armor order by series_id'):
    p,i,zh,en,ja,series,sex,style,equip,rare,slots,*numbers=row
    data['armor'][p][i]=dict(id=i,name=zh,en=en,ja=ja or '',series=series,sex=sex,style=style,fit=equip,
                              rare=rare,slots=slots,res=numbers[:5],torso=bool(numbers[-1]),defs=[],skills=[],aliases=[])
# Athena's 99 sentinel is NULL in M01. Keep the two paths distinct.
for p,i,uncertain,event in q('select part,series_id,progress_uncertain,event_hint from armor_catalog'):
    data['armor'][p][i].update(stages=[],uncertain=bool(uncertain),event=bool(event))
for p,i,lv,h,v,both in q('select * from armor_stage order by start_level'):
    data['armor'][p][i]['stages'].append([lv,h,v,both])
assert sum(len(a['stages']) for pool in data['armor'].values() for a in pool.values())==5977
for p,i,term in q("select part,series_id,term from armor_alias where origin in ('C','俗称') order by term"):
    if term!=data['armor'][p][i]['name']:
        data['armor'][p][i]['aliases'].append(term)
for p,i,defense in q('select part,series_id,defense from armor_level order by part,series_id,level'):
    data['armor'][p][i]['defs'].append(defense)
for p,i,k,n,lv in q('select part,series_id,tree_id,points,start_level from armor_point order by start_level,tree_id'):
    data['armor'][p][i]['skills'].append([k,n,lv])
data['jewels']={i:dict(id=i,name=zh,en=en,ja=ja,slots=sl,skills=[]) for i,zh,en,ja,sl in q('select id,zh,en,ja,slots from jewel')}
for i,h,v,both in q('select id,hub,village,requires_both from jewel'):
    data['jewels'][i]['gate']=[h,v,both]
for i,k,n in q('select * from jewel_point order by points desc'):
    data['jewels'][i]['skills'].append([k,n])
data['charms']={i:dict(id=i,name=zh,slots=sl,limits={}) for i,zh,sl in q('select id,zh,max_slots from talisman')}
for i,k,*limits in q('select * from talisman_range where first_max>0 or second_max>0'):
    data['charms'][i]['limits'][k]=limits
data['types']={i:dict(id=i,name=zh,en=en,style=style,lines={}) for i,zh,en,style in q('select id,zh,en,style from weapon_type')}
for t,i,zh,rar in q('select type_id,id,zh,rarity from weapon'):
    data['types'][t]['lines'][i]=dict(id=i,name=zh,rare=rar,levels=[])
for t,i,form,slots,attack,defense,aff,an,ap,el,v,el2,v2 in q('select type_id,weapon_id,form_en,slots,attack,defense,affinity,aff_negative,aff_positive,element,element_value,element2,element2_value from weapon_level order by type_id,weapon_id,level'):
    data['types'][t]['lines'][i]['levels'].append(dict(form=form,slots=slots,attack=attack,defense=defense,
        affinity=str(aff)+'%' if aff!=None else f'{an}% / +{ap}%',element=' · '.join(f'{s} {n}' for s,n in [(el,v),(el2,v2)] if s)))
progress=sqlite3.connect((source.parent/'progress.sqlite').as_uri()+'?mode=ro',uri=True)
fetch=progress.execute
assert fetch("select value from metadata where key='base'").fetchone()[0]==data['hash']
for t,i,lv,g,c,u,parent in fetch('select * from weapon'):
    level=data['types'][t]['lines'][i]['levels'][lv-1]
    level.update(g=json.loads(g),make=json.loads(c),cost=json.loads(u),prev=json.loads(parent))
for p,i,g,m,partial in fetch('select * from armor'):
    data['armor'][p][i].update(g=json.loads(g),make=json.loads(m),partial=bool(partial))
data['upgrades']={i:json.loads(costs) for i,costs in fetch('select * from upgrades')}
# One example source for each minimal gate. The companion DB keeps all.
examples=defaultdict(dict)
for i,k,s,g in fetch("select * from source where kind in ('reward','hunt','map','fish') order by rowid"):
    for gate in json.loads(g):
        examples[i].setdefault(gate,[k,int(s)])
point_values={(t,i):n for t,i,n in fetch('select * from points')}
for i,s,g in fetch("select material_id,source_id,gates from source where kind='points' order by rowid"):
    for gate in json.loads(g):
        examples[i].setdefault(gate,['points',int(s),point_values[i,int(s)]])
data['materials']={i:[z,en,ja,json.loads(g),[examples[i].get(n) for n in json.loads(g)]] for i,z,en,ja,g in fetch('select * from material')}
pre=defaultdict(list)
for i,j in fetch('select quest_id,required_id from prerequisite'):pre[i].append(j)
data['quests']={i:[en,ja or en,stars,pre[i],json.loads(hr)] for i,en,ja,stars,hr in fetch('select id,en,ja,stars,requirements from quest')}
progress.close()
db.close()
dest=HERE/'src/catalog.json'
dest.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),'utf-8')
print('M01',data['hash'][:12],dest.stat().st_size,'bytes')
