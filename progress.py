"""Compile community recipes to minimal (Hub, Village) pairs. Run after build.py."""
import csv,json,re,sqlite3,sys,hashlib
from collections import Counter,defaultdict
from functools import cache
from urllib.request import urlopen
from build import RAW,DATA,OUT,TYPES,PARTS,e,a,verify,SOURCES

verify()
for path,ref in json.loads((DATA/'progress-lock.json').read_text('utf8')).items():
    f=RAW/path
    if not f.exists() and '--restore' in sys.argv:
        with urlopen(ref['url'],timeout=180) as r:
            payload=r.read()
        if hashlib.sha256(payload).hexdigest()!=ref['sha256']:raise ValueError(path)
        f.write_bytes(payload)
    if hashlib.sha256(f.read_bytes()).hexdigest()!=ref['sha256']:raise ValueError(path)
ios=sqlite3.connect((RAW/'ios.db').as_uri()+'?mode=ro&immutable=1',uri=True)
q=ios.execute
assert q('pragma integrity_check').fetchone()==('ok',)
main=sqlite3.connect((OUT/'mhgu_zh.sqlite').as_uri()+'?mode=ro',uri=True)
names={i:n for i,n in q('select _id,name from items')}
jp=dict(q('select _id,name_ja from items'))
ids={n:i for i,n in names.items() if i<65536}
zh={int(x['id']):x['name'] for x in a('items') if x['english']==names.get(int(x['id']))}
counts=Counter()
issues=[]
def problem(kind,key,note):
    issues.append((kind,str(key),str(note)))
def check(kind,key,x,y):
    counts[kind]+=1
    if x!=y:
        problem(kind,key,(x,y))
        return False
    return True
for x in e('items'):check('item',x['id'],names.get(x['id']),x['name'])
# A bit for each of the 154 independent combinations, excluding 0/0.
@cache
def gate(h=0,v=0):
    return sum(1<<(H*11+V) for H in range(h,14) for V in range(v,11) if H or V)
ALL=gate()
@cache
def front(bits):
    out=[]
    for h in range(14):
        for v in range(11):
            i=h*11+v
            if bits>>i&1 and not(h and bits>>(i-11)&1 or v and bits>>(i-1)&1):
                out.append(h+16*v)
    return out
def both(vals):
    n=ALL
    for x in vals:n&=x
    return n
def either(vals):
    n=0
    for x in vals:n|=x
    return n
def athena(h,v,b):
    x,y=gate(h,0) if h else 0,gate(0,v) if v else 0
    return x&y if b else x|y
def pack(x):return json.dumps(x,separators=(',',':'),ensure_ascii=False)
quests={x['id']:x for x in e('quests')}
prereq=defaultdict(list)
for i,j in q('select * from quest_prereqs'):prereq[i].append(j)
native={(i,j) for i,l in prereq.items() for j in l}
wiki={(i,j):source for source,links in json.loads((DATA/'quest-links.json').read_text('utf8')).items() for i,j in links}
for i,j in sorted(set(wiki)-native):prereq[i].append(j)
counts['wiki_overlap']=len(native&set(wiki))
counts['wiki_added']=len(set(wiki)-native)
rank={}
location={}
for i,title,stars,r,loc in q('select _id,name,stars,rank,location_id from quests'):
    x=quests[i]
    check('quest',i,(title,stars,r),(x['title'],x['level']%100,{'Village Low Rank':'LR','Low Rank':'LR','High Rank':'HR','G Rank':'G'}[x['rank']]))
    rank[i]=r
    location[i]=loc
@cache
def quest(i):
    x=quests[i]
    cat,n=x['category'],x['level']
    hr=max([int(t) for t in re.findall(r'HR (\d+)',str(x['requirements']))]+[0])
    if cat=='Village':
        # Advanced quests are not available just from reaching the displayed star.
        bits=gate(max(hr,{6:8,10:13}.get(n,13) if x['title'].startswith('Advanced:') else 0),n)
    elif cat=='Hub':
        bits=gate(max(n if n<11 else n-2,hr,13 if x['title']=='Castle on the Run' else 0))
    elif cat=='Special Permit' and hr and hr<=13:
        bits=gate(hr)
        if n>101 and i-1 in quests and quests[i-1]['level']==n-1:
            bits&=quest(i-1)
    else:return 0
    return bits&both(quest(j) for j in prereq[i])
availability=defaultdict(int)
origins=defaultdict(list)
def add(item,bits,kind,source):
    if bits:
        availability[item]|=bits
        origins[item].append((kind,source,bits))
# Cross-check quest rewards by quest and item, not by localized title.
rewards=set()
for i,x in quests.items():
    for group in x['rewards']:
        for row in group['items']+([group['guaranteed']] if group.get('guaranteed') else []):
            rewards.add((i,row[0],row[1]))
for i,item,n in q('select distinct quest_id,item_id,stack_size from quest_rewards where percentage>0'):
    if (i,names[item],n) in rewards:
        counts['reward']+=1
        add(item,quest(i),'reward',i)
    else:counts['unconfirmed_reward']+=1
maps=defaultdict(list)
hunts=defaultdict(set)
for i,x in quests.items():
    if not quest(i):continue
    if x['category'] in ('Village','Hub'):
        maps[location[i],rank[i]].append(i)
    for name in x['others'].splitlines():hunts[name,rank[i]].add(i)
for i,name in q("select t.quest_id,m.name from monster_to_quest t join monsters m on m._id=t.monster_id where t.unstable='0'"):
    if quest(i) and (name in [x[1] for x in quests[i]['monsters']] or name in quests[i]['others'].splitlines() or 'monster' in quests[i]['target']):
        hunts[name,rank[i]].add(i)
for item,name,r in q('select distinct h.item_id,m.name,h.rank from hunting_rewards h join monsters m on m._id=h.monster_id where h.percentage>0'):
    for i in sorted(hunts[name,r]):add(item,quest(i),'hunt',i)
# Some LR gathering rows are HR-only nodes (e.g. Carbalite Ore). Require
# a repeatable non-fixed source in LR or an independently supported LR drop.
for item,loc,r in q('select distinct item_id,location_id,rank from gathering where percentage>0 and (rank!="LR" or fixed=0)'):
    for i in maps[loc,r]:add(item,quest(i),'map',i)
for key,rows in e('sources').items():
    for kind,place,detail,chance in rows:
        if kind!='Fishing' or not chance:continue
        r={'Low Rank':'LR','High Rank':'HR','G Rank':'G'}[detail.split(' · ')[0]]
        for i,x in quests.items():
            if x['locale'].split(' (')[0]==place and rank[i]==r and x['category'] in ('Village','Hub'):
                add(int(key),quest(i),'fish',i)
combos={(x['ids'][2],*x['ids'][:2]) for x in e('combos')}
for _ in range(20):
    old=dict(availability)
    for i,u,v in q('select created_item_id,item_1_id,item_2_id from combining'):
        if i in (u,v) or (i,u,v) not in combos:continue
        bits=availability[u]&availability[v]
        if bits&~availability[i]:add(i,bits,'combine',pack([u,v]))
    if old==availability:break
else:raise ValueError('combo cycle')
points=defaultdict(list)
for i,t,n in q('select item_id,material_item_id,amount from item_to_material where amount>0'):
    points[t].append((i,n))
    tier=names[t].split()[0]
    bits={'LR':ALL,'HR':gate(4)|gate(0,7),'G':gate(9)}[tier]
    add(t,availability[i]&bits,'points',i)
recipes=defaultdict(list)
for i,t,j,n in q('select created_item_id,type,component_item_id,quantity from components order by _id'):
    if j<65536 or j>=1966080:recipes[i,t].append((j,n))
def clean(rows):
    return [m for m in rows if not 2152<=ids.get(m[0],0)<=2501]
groups={}
def compare(key,rows,ref):
    rows=clean(rows)
    if len(rows)==len(ref):
        for row,(i,n) in zip(rows,ref):
            if len(row)==3 and i in points and row[1]==n:
                assert groups.setdefault(row[0],i)==i,(key,row,names[i])
    return check('recipe',key,sorted((groups.get(row[0],ids.get(row[0],-1)),row[1]) for row in rows),sorted(ref))
weapons={}
parent=dict(q('select _id,parent_id from weapons'))
for t,(_,num) in TYPES.items():
    for w in e('weapons/w'+num)['weapons']:
        prefix=(int(num)+1)<<16
        off=prefix+w['row']*256
        for entry in w.get('create',[]):
            k=off+entry['level']
            compare((k,'forge'),entry['mats'],recipes[k,'Create'])
        for level in w['levels']:
            lv=level['lv']
            k=off+lv
            p=w.get('from')
            prev=k-1 if lv>1 else prefix+p['row']*256+p['level'] if p else 0
            assert check('parent',k,prev,parent[k])
            if level.get('cost'):compare((k,'upgrade'),level['cost'],recipes[k,'Improve'])
            weapons[k]=(t,w['row'],lv)
assert weapons.keys()==parent.keys()
print(counts,len(groups),len(issues),issues[:5])
print('Spheres',[(names[i],front(availability[i])) for i in range(346,353)])

groups.update({'Hyper (High Rank)':1966093,'Hyper (G Rank)':1966094,'Deviant (High Rank)':1966095,'Deviant (G Rank)':1966096})
def material_set(rows):
    return [(groups.get(m[0],ids.get(m[0],-1)),m[1]) for m in clean(rows)]
def feasible(mats):
    return both(availability[i] for i,n in mats) if mats else 0
used=set()
def ingredients(mats):
    used.update(i for i,n in mats)
    return [x for pair in mats for x in pair]
# Minimum pairs for a route include the complete parent chain.
trails={}
@cache
def weapon(k):
    prev=parent[k]
    get=recipes[k,'Create']
    improve=recipes[k,'Improve']
    made=feasible(get)
    upgraded=weapon(prev)&feasible(improve) if prev else 0
    if not prev and not get and names[k].startswith(('Rusted ','Worn ')):
        shard=357 if names[k].startswith('Rusted ') else 358
        problem('appraisal',weapons[k],names[shard])
        made=availability[shard]
    result=made|upgraded
    if not result:
        problem('weapon_pending',weapons[k],[names[j] for j,n in get+improve if not availability[j]] or ('parent' if prev else 'special'))
    trails[k]=(front(result),ingredients(get),ingredients(improve),weapons.get(prev))
    return result
for k in parent:weapon(k)
armor={x['id']:x for x in e('armor')}
# The 4th forge slot on R/XR/GX armor may encode a material category
# using a raw index, which LookUp displays as a potion, ammo, etc.
item_index={r['english']:int(r['id']) for r in a('items')}
base={}
up={}
for i,x in armor.items():
    costs=x['upgrades']
    if not costs:
        # Some gender variants share a curve and a complete set of identical
        # forging recipes. Only copy when the paired upgrade list is unique.
        def fingerprint(a):
            return (a['class'],a['defense'],a['res'],[(p['slot'],p.get('create'),p['skills']) for p in a['pieces']])
        matches=[s for s,y in armor.items() if y['upgrades'] and y['gender']!=x['gender'] and fingerprint(x)==fingerprint(y)]
        if len(matches)==1:
            costs=armor[matches[0]]['upgrades']
            problem('paired_upgrade',i,matches[0])
        else:problem('missing_upgrade',i,matches)
    up[i]=[material_set(m) for m in costs]
    for row in up[i]:
        assert all(j>0 for j,n in row),(i,row)
    for p in x['pieces']:
        slot=p['slot'].lower()
        key=(slot,i)
        mats=p.get('create',[])
        k=((20+list(PARTS).index(slot))<<16)+i
        ref=recipes[k,'Create']
        raw=clean(mats)
        if ref and len(raw)==len(ref)+1 and sorted(material_set(raw[:-1]))==sorted(ref):
            code=1966080+item_index.get(raw[-1][0],0)
            assert code in points,(key,raw,code)
            problem('category_repair',key,(raw[-1],names[code]))
            base[key]=ref+[(code,raw[-1][1])]
        else:
            if ref:compare(key,mats,ref)
            base[key]=material_set(mats)
        assert all(j>0 for j,n in base[key])
stages=defaultdict(dict)
for p,i,lv,h,v,b in main.execute('select * from armor_stage'):
    stages[p,i][lv]=athena(h,v,b)
limits={}
for p,i,uncertain,event,levels,rare in main.execute('select part,series_id,progress_uncertain,event_hint,max_level,rarity from armor_catalog'):
    mats=base[p,i]
    bits=ALL
    if uncertain or event:bits=0
    if 4<=rare<=7:bits&=gate(4)|gate(0,7)
    if 8<=rare<=10:bits&=gate(9)
    if any(not availability[j] for j,n in mats):
        problem('athena_only',(p,i),[names[j] for j,n in mats if not availability[j]])
    # The explicit Athena gate still supports crafting when a source is
    # absent (e.g. village request tickets). Never assume upgrade materials.
    bits&=both(availability[j] for j,n in mats if availability[j])
    caps=[]
    for lv in range(1,levels+1):
        bits&=stages[p,i].get(lv,ALL)
        if lv>1:
            bits&=feasible(up[i][lv-2]) if len(up[i])>=lv-1 else 0
        caps.append(front(bits))
    limits[p,i]=(caps,ingredients(mats))
for i,costs in up.items():
    up[i]=[ingredients(x) for x in costs]
assert len(limits)==5677
print('Check',counts,Counter(k for k,_,_ in issues),[x for x in issues if x[0]=='recipe'][:2])
print('weapon levels',sum(bool(t[0])for t in trails.values()),'armor levels',sum(bool(z)for y,_ in limits.values() for z in y))



# Self-contained companion for both the app and SQL queries. Keep the
# previously audited M01 snapshot untouched and bind by its exact SHA.
assert not any(k in ('recipe','item','parent','quest') for k,_,_ in issues)
assert len(quests)==1468 and len(weapons)==10877 and len(native)==55 and len(wiki)>=218
assert front(availability[329])==[112,4] and front(availability[1708])==[13]
assert front(weapon(65795))==[32,1]
assert limits['head',617][0][13]==[44]
assert limits['head',1][0][1]==[32,1]
assert len(trails)==10877
pending={k for k,m in base.items() if not m or any(not availability[i] for i,n in m)}
db=sqlite3.connect(':memory:')
db.executescript("""
CREATE TABLE metadata(key TEXT PRIMARY KEY,value TEXT);
CREATE TABLE weapon(type_id INTEGER,weapon_id INTEGER,level INTEGER,gates TEXT,forge TEXT,improve TEXT,parent TEXT,PRIMARY KEY(type_id,weapon_id,level));
CREATE TABLE armor(part TEXT,series_id INTEGER,gates TEXT,forge TEXT,partial INTEGER,PRIMARY KEY(part,series_id));
CREATE TABLE upgrades(series_id INTEGER PRIMARY KEY,costs TEXT);
CREATE TABLE material(id INTEGER PRIMARY KEY,zh TEXT,en TEXT,ja TEXT,gates TEXT);
CREATE TABLE quest(id INTEGER PRIMARY KEY,en TEXT,ja TEXT,category TEXT,stars TEXT,rank TEXT,requirements TEXT,gates TEXT);
CREATE TABLE prerequisite(quest_id INTEGER REFERENCES quest,required_id INTEGER REFERENCES quest,evidence TEXT,PRIMARY KEY(quest_id,required_id));
CREATE TABLE source(material_id INTEGER REFERENCES material,kind TEXT,source_id TEXT,gates TEXT);
CREATE INDEX by_item ON source(material_id);
CREATE TABLE points(group_id INTEGER REFERENCES material,item_id INTEGER REFERENCES material,amount INTEGER);
CREATE TABLE audit(kind TEXT,entity TEXT,note TEXT);
""")
def insert(t,rows):
    for row in rows:db.execute('INSERT INTO '+t+' VALUES('+','.join('?'*len(row))+')',row)
insert('metadata',[('base',hashlib.sha256((OUT/'mhgu_zh.sqlite').read_bytes()).hexdigest()),('checks',pack(counts))])
insert('weapon',[(*weapons[k],*map(pack,trails[k])) for k in sorted(weapons)])
insert('armor',[(p,i,pack(g),pack(m),int((p,i) in pending)) for (p,i),(g,m) in limits.items()])
insert('upgrades',[(i,pack(x)) for i,x in up.items()])
for group in points:
    tier,subject=names[group].removesuffix(' Materials').split(' ',1)
    subject={'Ore':'矿石','Bone':'骨','Insect':'虫','Hyper':'狞猛化','Deviant':'二名','Monster':'怪物','Herbivore':'草食种','Neopteron':'甲虫种','Khezu':'奇怪龙','Rathalos':'雄火龙','Rathian':'雌火龙','Arzuros':'青熊兽','Redhelm':'红盔','Hermitaur':'盾蟹','Ceanataur':'镰蟹','Ahtal-Ka':'阁螳螂'}.get(subject,subject)
    zh[group]={'LR':'下位','HR':'上位','G':'G 位'}[tier]+' · '+subject+'素材点'
insert('material',[(i,zh.get(i,n),n,jp.get(i) or n,pack(front(availability[i]))) for i,n in names.items() if i<65536 or i>=1966080])
jtitle=dict(q('select _id,name_ja from quests'))
insert('quest',[(i,x['title'],jtitle[i],x['category'],x['stars'],rank[i],pack(x['requirements']),pack(front(quest(i)))) for i,x in quests.items()])
insert('prerequisite',[(i,j,(('iOS ' if (i,j) in native else '')+wiki.get((i,j),'')).strip()) for i,a0 in prereq.items() for j in a0])
insert('source',((i,k,s,pack(front(mask))) for i in sorted(origins) for k,s,mask in origins[i]))
insert('points',((g,i,n) for g,rows in points.items() for i,n in rows))
insert('audit',issues)
assert not db.execute('pragma foreign_key_check').fetchall()
assert db.execute('pragma integrity_check').fetchone()==('ok',)
db.commit()
with sqlite3.connect(OUT/'progress.sqlite') as out:db.backup(out)
def label(g):
    return ' / '.join('+'.join(filter(None,[('村★'+str(x//16)) if x//16 else '',('集★'+str(x%16) if x%16<8 else 'HR8' if x%16==8 else '解禁' if x%16==13 else 'G★'+str(x%16-8)) if x%16 else ''])) for x in g) or '待核或排除'
def describe(cost):
    return '、'.join(zh.get(i,names[i])+(' ' if i in points else ' ×')+str(n) for i,n in zip(cost[::2],cost[1::2]))
with (OUT/'武器进度.csv').open('w',encoding='utf-8-sig',newline='') as f:
    w=csv.writer(f,lineterminator='\n')
    w.writerow(['类型ID','武器ID','武器','等级','参考进度','直接生产','强化素材','前置武器'])
    wn={(t,i):n for t,i,n in main.execute('select type_id,id,zh from weapon')}
    for k,(t,i,lv) in sorted(weapons.items()):
        g,create,cost,prev=trails[k]
        w.writerow([t,i,wn[t,i],lv,label(g),describe(create),describe(cost),wn[t,prev[1]]+' Lv.'+str(prev[2]) if prev else ''])
with (OUT/'防具强化进度.csv').open('w',encoding='utf-8-sig',newline='') as f:
    w=csv.writer(f,lineterminator='\n')
    w.writerow(['部位','ID','防具','等级','防御','参考进度','该级素材','生产来源待核'])
    for p,i,name,lv,defense in main.execute('select part,series_id,zh,level,defense from armor_level join armor using(part,series_id) order by part,series_id,level'):
        g,create=limits[p,i]
        costs=up[i]
        w.writerow([p,i,name,lv,defense,label(g[lv-1]),describe(create if lv==1 else costs[lv-2] if lv-2<len(costs) else []),'是' if (p,i) in pending else ''])
print('armor partial',len(pending),'strict levels',sum(bool(g) for k,(gs,_) in limits.items() if k not in pending for g in gs))

with (OUT/'任务前置.csv').open('w',encoding='utf-8-sig',newline='') as f:
    w=csv.writer(f,lineterminator='\n')
    w.writerow(['任务编号','任务','类别','星数','参考进度','前置编号','前置任务','证据'])
    for i,j,src in db.execute('select * from prerequisite order by quest_id,required_id'):
        x=quests[i]
        w.writerow([i,x['title'],x['category'],x['stars'],label(front(quest(i))),j,quests[j]['title'],src])
