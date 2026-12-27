"""Generate a test oracle using read-only M01 SQL, Python and Athena's text tables."""
from pathlib import Path
import csv, json, random, re, sqlite3, sys
here=Path(__file__).resolve().parent
root=here.parent.parent
sys.path.insert(0,str(root))
from skill_check import SkillCheck

db=sqlite3.connect((root/'out/mhgu_zh.sqlite').as_uri()+'?mode=ro',uri=True)
check=SkillCheck(db)
q=db.execute
parts=['head','chest','arms','waist','legs']
D=root/'data/raw/D'
def lines(name):
    return (D/(name+'.txt')).read_text(encoding='utf-8-sig').splitlines()
def d_rows(name):
    return csv.reader(lines(name)[1:])
jp=list(dict.fromkeys((r[1] or r[0]) for r in d_rows('skills')))
ids=dict(q('select en,id from skill_tree'))
en=lines('Languages/English/skills')
alias={j:ids.get(e) for j,e in zip(jp,en)}
stages=[]
for p in parts:
    path='body' if p=='chest' else p
    armor=dict(q("select en,series_id from armor where rarity=11 and part=?",(p,)))
    assert len(armor)==36
    for raw,name in zip(d_rows(path),lines('Languages/English/'+path),strict=True):
        m=re.fullmatch(r'(.+) LV(\d+)',name)
        if not m: continue
        en_name,lv=m.groups()
        pts={alias[raw[k]]:int(raw[k+1]) for k in range(15,25,2) if raw[k]}
        assert None not in pts,(raw,pts)
        stages.append([p,armor[en_name],int(lv),pts])
assert len(stages)==480
print('Athena staged armor rows',len(stages))
steps={r[0]:(alias[r[1]],int(r[2])) for r in d_rows('skills') if r[1]}
souls={}
for name,*children in csv.reader(lines('compound_skills')):
    if 'の魂' in name:
        parent,n=steps[name]
        assert 144<=parent<=179 and n==10
        souls[parent]=sorted(steps[child] for child in children)
assert len(souls)==36

rng=random.Random(100076)
fixtures=[]
def base(t=14,sex='男'):
    return dict(type=t,name='fixture',sex=sex,weapon=None,charm=None,armor={},jewels={s:[] for s in ['weapon',*parts,'charm']})
def item(i,lv):return dict(id=i,level=lv)
def suit(i,lv):
    f=base(14 if q("select style from armor where series_id=? and part='chest'",(i,)).fetchone()[0]=='剑士' else 17)
    f['armor']={p:item(i,lv) for p in parts}
    return f
def armor(p,i,lv):
    return q('select defense,fire,water,thunder,ice,dragon from armor join armor_level using(part,series_id) where part=? and series_id=? and level=?',(p,i,lv)).fetchone()
def save(group,f):
    ws,defense=0,0
    if w:=f['weapon']:
        ws,defense=q('select slots,defense from weapon_level where type_id=? and weapon_id=? and level=?',(f['type'],w['id'],w['level'])).fetchone()
    c=f['charm'] or dict(skills=[],slots=0)
    pieces={p:(a['id'],a['level']) for p,a in f['armor'].items()}
    jewels={('talisman' if k=='charm' else k):v for k,v in f['jewels'].items() if v}
    r=check.evaluate(pieces,talisman=dict(c['skills']),talisman_slots=c['slots'],jewels=jewels,weapon_slots=ws)
    free={k:r.free.get('talisman' if k=='charm' else k,0) for k in f['jewels']}
    res=[0]*5
    for p,(i,lv) in pieces.items():
        d,*x=armor(p,i,lv)
        defense+=d
        res=[a+b for a,b in zip(res,x)]
    fixtures.append([group,f,dict(points=r.points,active=r.active,effects=r.effects,free=free,defense=defense,res=res)])

for i,top in q('select distinct series_id,max_level from armor where rarity=11'):
    for lv in range(1,top+1):
        save('deviant',suit(i,lv))
    for gate in ([6,14] if top==15 else [4]):
        for p in parts:
            f=suit(i,gate)
            f['armor'][p]['level']-=1
            save('mixed',f)
for p,i,fit,sex in q('select part,series_id,equip_hint,gender from armor where torso_up=1'):
    t=17 if fit=='射手' else 14
    f=base(t,'女' if sex=='女' else '男')
    f['armor'][p]=item(i,1)
    chest=q("select series_id from armor where part='chest' and slots=3 and gender='通用' and equip_hint=? and exists (select 1 from armor_point a where a.series_id=armor.series_id and a.part=armor.part and start_level=1) order by series_id limit 1",('射手' if t==17 else '剑士',)).fetchone()[0]
    f['armor']['chest']=item(chest,1)
    f['jewels']['chest']=[2669]
    save('torso',f)
for i in [1066,1067]:
    for n in range(2,7):
        for location in ('head','charm','weapon',None):
            f=suit(i,1)
            f['weapon']=item(*q('select weapon_id,level from weapon_level where type_id=? and slots=3 limit 1',(f['type'],)).fetchone())
            f['charm']=dict(grade=10,slots=3,skills=[[71,n],[70,-7]])
            if location:f['jewels'][location].append(2765)
            f['jewels']['arms']=[2774]
            f['jewels']['legs']=[2774]
            save('neset',f)
styles=dict(q('select id,style from weapon_type'))
choices={(p,g,s):list(q("select series_id,max_level,slots from armor where part=? and gender in (?, '通用') and equip_hint in (?, '通用') order by series_id",(p,g,s))) for p in parts for g in ('男','女') for s in set(styles.values())}
weapons={t:list(q('select weapon_id,level,slots from weapon_level where type_id=? order by weapon_id,level',(t,))) for t in styles}
jewels={n:list(q('select id,slots from jewel where slots<=? order by id',(n,))) for n in (1,2,3)}
for idx in range(1200):
    t=rng.choice(list(styles))
    sex=rng.choice(('男','女'))
    f=base(t,sex)
    w,lv,ws=rng.choice(weapons[t])
    f['weapon']=item(w,lv)
    slots={'weapon':ws}
    for p in parts:
        i,top,n=rng.choice(choices[p,sex,styles[t]])
        f['armor'][p]=item(i,rng.randint(1,top))
        slots[p]=n
    grade=rng.randint(1,10)
    limits=list(q('select tree_id,first_min,first_max,second_min,second_max from talisman_range where talisman_id=?',(grade,)))
    a,x,y,_,_=rng.choice([r for r in limits if r[2]>0])
    skills=[[a,rng.randint(x,y)]]
    second=[r for r in limits if r[0]!=a and r[4]>0]
    if idx%2 and second:
        b,_,_,x,y=rng.choice(second)
        skills.append([b,rng.choice([v for v in range(x,y+1) if v])])
    slots['charm']=rng.randint(0,q('select max_slots from talisman where id=?',(grade,)).fetchone()[0])
    f['charm']=dict(grade=grade,slots=slots['charm'],skills=skills)
    for k,n in slots.items():
        while n and rng.random()<.88:
            j,cost=rng.choice(jewels[n])
            n-=cost
            f['jewels'][k].append(j)
    save('random',f)
(here/'fixtures.json').write_text(json.dumps(dict(stages=stages,souls=souls,cases=fixtures),ensure_ascii=False,separators=(',',':')),'utf-8')
print('Python reference cases',len(fixtures))
