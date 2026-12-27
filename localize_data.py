"""Cross-check weapon names by linked weapon ID and by upgrade level.
Reads project snapshot C and the bilingual Kiranico category tables.
The resulting small name/description supplement is committed for offline builds.
"""
from pathlib import Path
import html
import json
import re
import sqlite3
import unicodedata
from collections import defaultdict
from urllib.request import urlopen

root=Path(__file__).resolve().parent
db=sqlite3.connect(root/'out/mhgu_zh.sqlite')
cache=root/'android/build'
cache.mkdir(parents=True,exist_ok=True)
en='greatsword longsword sword dualblades hammer huntinghorn lance gunlance switchaxe chargeblade insectglaive lightbowgun heavybowgun bow'.split()
ja='dai tachi kata sou ham fue lan gun saxe caxe rod lbg hbg yumi'.split()
def norm(name):
    return re.sub(r'[^\w+]','',unicodedata.normalize('NFKC',name).casefold())

forms={}
for i,t in enumerate([7,14,8,18,9,19,10,16,15,21,20,13,11,17]):
    pairs={}
    for lang,url in [('en','https://mhgu.kiranico.com/'+en[i]),('ja','https://mhxx.kiranico.com/'+ja[i])]:
        f=cache/f'w-{lang}-{i}.html'
        if not f.exists():
            f.write_bytes(urlopen(url,timeout=40).read())
        rows=f.read_text('utf8')
        sections=re.split(r'<td rowspan="\d+">\s*<div>\s*<a href="/(?:buki|weapon)/(\w+)"',rows)
        pairs[lang]={key:[(html.unescape(name.strip()),int(lv)) for name,lv in re.findall(r'>([^<>]*?) LV(\d+)\s*<',piece)] for key,piece in zip(sections[1::2],sections[2::2])}
    expected=db.execute('select count(*) from weapon_level where type_id=?',(t,)).fetchone()[0]
    assert sum(map(len,pairs['en'].values()))==expected,(i,expected,len(pairs['en']),sum(map(len,pairs['en'].values())))
    mapped=defaultdict(set)
    for key,upgrades in pairs['en'].items():
        if key not in pairs['ja']:
            print('GU exclusive',key,upgrades[0]);continue
        assert len(upgrades)==len(pairs['ja'][key]),(key,t)
        for (english,a),(japanese,b) in zip(upgrades,pairs['ja'][key]):
            assert a==b
            mapped[norm(english)].add(japanese)
    actual=[r[0] for r in db.execute('select distinct form_en from weapon_level where type_id=? order by form_en',(t,))]
    missing=[name for name in actual if len(mapped[norm(name)])!=1]
    assert not missing,(t,missing)
    forms[t]={name:next(iter(mapped[norm(name)])) for name in actual if len(mapped[norm(name)])==1}

raw=json.loads((root/'data/raw/C/skill_activation.json').read_text('utf8'))['data']
source={(x['skillPointName'],int(y['num'])):y for x in raw for y in x['skillFadongArray'] if int(y['num'])}
desc={}
for i,j,p,name in db.execute('select s.id,t.ja,s.threshold,s.ja from skill s join skill_tree t on s.tree_id=t.id order by s.id'):
    r=source[(j,p)]
    assert norm(r['skillFadong'])==norm(name)
    desc[i]=[r['desc_en'].strip(),r['desc'].strip()]
    assert all(desc[i])
print('forms',sum(map(len,forms.values())),'skills',len(desc))
(root/'data/game_text.json').write_text(json.dumps({'forms':forms,'descriptions':desc},ensure_ascii=False,indent=1)+'\n','utf8',newline='\n')
