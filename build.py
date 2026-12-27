"""Build the M01 hunter database from fixed community data. Python 3.10+, SQLite 3.38+."""
import csv
import json
import re
import sqlite3
import tempfile
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

from sources import BASE, DATA, RAW, SOURCES, digest, verify

OUT = BASE / 'out'
PARTS = {'head':'head', 'chest':'body', 'arms':'arms', 'waist':'waist', 'legs':'legs'}
TYPES = {7:('great_sword','00'),8:('sword_and_shield','01'),9:('hammer','02'),10:('lance','03'),11:('heavy_bowgun','04'),13:('light_bowgun','06'),14:('long_sword','07'),15:('switch_axe','08'),16:('gunlance','09'),17:('bow','10'),18:('dual_blades','11'),19:('hunting_horn','12'),20:('insect_glaive','13'),21:('charge_blade','14')}
STYLE = ['通用', '剑士', '射手']
ELEMENTS = dict(Fire='火', Water='水', Thunder='雷', Dragon='龙', Ice='冰',
                Poison='毒', Paralysis='麻痹', Sleep='睡眠', Blast='爆破')


def check(ok, *where):
    if not ok:
        raise ValueError(' | '.join(map(str,where)))


def txt(f):
    return (RAW/f).read_text('utf-8-sig')


def rows(file):
    with file.open(encoding='utf-8-sig', newline='') as stream:
        return list(csv.DictReader(stream))


def a(f):
    return rows(RAW/'A'/f'{f}.csv')


def b(f):
    data = txt(f'B/{f}.js')
    return json.loads(data[data.index('{'):data.rindex('}')+1])


def c(f):
    return json.loads(txt(f'C/{f}.json'))['data']


def d(f, en=False):
    return txt('D/' + ('Languages/English/' if en else '') + f + '.txt').splitlines()


def e(f):
    return json.loads(txt('E/' + f + '.json'))


def norm(s):
    return unicodedata.normalize('NFKC', s).strip().replace('･','・')


def chinese(s):
    return norm(s).replace('・','·').replace('強','强').replace('統','统')


def pack(x):
    return json.dumps(x,ensure_ascii=False,separators=(',',':'),sort_keys=True)


def put(db, table, *args):
    db.execute('INSERT INTO '+table+' VALUES ('+','.join('?' for _ in args)+')', args)


def log(db, kind, entity, evidence, decision, status='resolved'):
    put(db,'audit',kind,str(entity),pack(evidence),decision,status)


def build_skills(db):
    names = a('skills')[1:]
    tree = {x['english']:int(x['id']) for x in names}
    bj = b('skills')
    check({int(k):v for k,v in bj['trees'].items()} == {v:k for k,v in tree.items()},'A/B 技能系')
    jp = list(csv.reader(d('skills')[1:]))
    en = d('skills',True)
    jp_trees = list(dict.fromkeys(r[1] or r[0] for r in jp))
    check(len(jp_trees)==len(tree)==205 and not en[205] and len(en)==532,'D 技能表布局')
    jt = {name:tree[eng] for name,eng in zip(jp_trees,en)}
    ja = {v:k for k,v in jt.items()}
    c_trees = {jt[x['skillPointName']]:x for x in c('skill_activation')}
    check(len(c_trees)==205,'C 技能系')
    ac = {(int(r['skill_id']),int(r['points'])):(int(r['id']),r['english']) for r in a('active_skills')}
    bc = {(int(k),v[0]):v[1] for k,steps in bj['active'].items() for v in steps}
    cc = {(k,int(x['num'])):x for k,r in c_trees.items() for x in r['skillFadongArray'] if int(x['num'])}
    dc = {(jt[r[1]],int(r[2])):(r[0],en[i+206],int(r[3])) for i,r in enumerate(jp[:-1])}
    look = e('skills')
    e_names = {r['id']:r['name'] for r in look['skills']}
    ec = {(t['id'],v['points']):(v['skill'],e_names[v['skill']]) for t in look['trees'] for v in t['ladder']}
    check(ac==ec and ac.keys()==bc.keys()==cc.keys()==dc.keys() and len(ac)==326,'A–E 技能门槛')
    check(all(tree[t['name']]==t['id'] for t in look['trees']),'E 技能系')
    aliases = set()
    def alias(t,p,origin,*terms):
        for term in terms:
            if term:
                aliases.add((term.strip(),t,p,origin))
    for r in names:
        k = int(r['id'])
        kind = {203:'torso',204:'secret',205:'double'}.get(k,'compound' if 138<=k<=202 else 'points')
        zh = '胴系统倍加' if k==203 else chinese(r['name'])
        put(db,'skill_tree',k,zh,r['english'],ja[k],kind)
        alias(k,0,'A',r['name'],zh,r['english'])
        alias(k,0,'D',ja[k])
        alias(k,0,'C',chinese(c_trees[k]['skillPointName_cn']))
    fixed = {196:'舞斗家',195:'盾使',205:'护石系统倍加'}
    for key,(sid,eng) in sorted(ac.items()):
        t,p = key
        j,ename,usage = dc[key]
        ch = cc[key]
        check(eng==ename==bc[key] and norm(ch['skillFadong'])==norm(j),'技能名',key)
        zh = fixed.get(t,chinese(ch['skillFadong_cn']))
        desc = ch['desc_cn'].strip()
        if t==204:
            desc='已投入点数的技能系合计加 2 点，负点也向正方向调整。'
        if t==205:
            desc='护石本身和护石上所有装饰珠的正负技能点均按两份计算。'
        if zh!=ch['skillFadong_cn']:
            log(db,'发动名修订',sid,[ch['skillFadong_cn'],j,eng],zh)
        put(db,'skill',sid,t,p,zh,eng,j,desc,STYLE[usage])
        alias(t,p,'GU',zh,eng,j)
        alias(t,p,'C',ch['skillFadong_en'])
    for t,p,terms in [(71,10,'弱特 弱點特效 弱点特効 WEX'),(75,10,'超心 超会 超會心 CB'),
                      (36,10,'业物 業物 利刃'),(35,10,'匠1 匠+1 斩味+1'),(35,15,'匠2 匠+2 斩味+2'),
                      (77,10,'蓄力缩短 蓄力短缩'),(72,10,'连击 连击心得'),(100,10,'逆恨 逆恨み'),
                      (95,10,'无伤'),(203,0,'胴倍 胴倍加 胴系统加倍 胴系統倍加'),(204,10,'秘术+2'),
                      (205,10,'护石倍加 护石翻倍'),(187,10,'真打'),(196,10,'舞闘家')]:
        alias(t,p,'常用',*terms.split())
    for p in (10,15,20,-10,-15,-20):
        v = (abs(p)//5-1)*(1 if p>0 else -1)
        alias(70,p,'常用',f'见切{v:+}',f'看破{v:+}',f'見切{v:+}')
    for row in sorted(aliases):
        put(db,'skill_alias',*row)
    ids = {norm(row[0]):key for key,row in dc.items()}
    check(len(ids)==326,'日文名重复')
    grants = {}
    for row in csv.reader(d('compound_skills')):
        parent = ids[norm(row[0])]
        children = [ids[norm(child)] for child in row[1:]]
        grants[parent]=set(children)
        kind = 'compound' if parent[0]>=138 else 'includes'
        for child in children:
            put(db,'skill_grant',ac[parent][0],ac[child][0],kind)
        if kind=='compound':
            description='包含'+'、'.join(db.execute('SELECT zh FROM skill WHERE id=?',(ac[x][0],)).fetchone()[0] for x in children)+'。'
            db.execute('UPDATE skill SET description_zh=? WHERE id=?',(description,ac[parent][0]))
    bg = {(int(t),int(p)):set(map(tuple,targets)) for t,v in b('souls').items() for p,targets in v.items()}
    check({k:v for k,v in grants.items() if k[0]>=138}==bg and len(bg)==65,'B/D 复合技能')
    check(set(grants)-set(bg)=={(11,10),(12,10)},'冷热附加效果')
    implied={(parent,s['name']) for s in look['skills'] for parent in s.get('grantedBy',[])}
    check(all((bc[k],bc[child]) in implied for k,targets in grants.items() for child in targets),'E 复合效果反向映射')
    for rule in [
        ('threshold',None,None,'同系正负相加。正值选不高于总点的最高正门槛，负值选不低于总点的最低负门槛。未达门槛不发动。','A/B/C/D/E'),
        ('torso',203,1,'每件胴倍装备额外复制一份胴部和其珠子的正负点。孔数、防御与耐性不复制。','D/Kiranico/B engine'),
        ('secret',204,2,'秘术达标后各非零技能系加 2，先据此检查护石强化。加点不属于护石自身。','B engine/Kiranico'),
        ('double',205,2,'护石固有点和其珠子一起翻倍，包含负点。','B engine/E'),
        ('compound',None,None,'复合技能授予效果，不添加技能系点数。可递归展开，同系效果保留有效高档。','B/D/E'),
        ('stage',None,None,'只统计当前防具等级已解锁的点数。普通魂和真魂各有技能系，效果不叠加。','D/B/E'),
        ('jewel',None,3,'同一颗珠消耗同一部位的孔数，不能拆分到多个部位。','A/B/D/E')]:
        put(db,'skill_rule',*rule)
    return tree,jt,c_trees


def available(value):
    return None if int(value)==99 else int(value)


def build_jewels(db,tree,jt,ct):
    ac = {int(x['id']):x for x in a('decorations')}
    ap = defaultdict(dict)
    for x in a('decoration_skill_points'):
        ap[int(x['decoration_id'])][int(x['skill_id'])]=int(x['points'])
    bc = b('decos')
    cz = {v['skillPointName_cn']:t for t,v in ct.items()}
    cg = {norm(x['name']):x for x in c('gems')}
    dg = dict(zip(d('decorations',True),csv.reader(d('decorations')[1:]),strict=True))
    for x in e('decorations'):
        i,en=x['id'],x['name']
        rr,aa,bb=dg[en],ac[i],bc[str(i)]
        cc=cg[norm(rr[0])]
        expect={tree[s]:v for s,v in x['skills']}
        check(expect==ap[i]==dict(bb['sk'])==
              {cz[cc[k]]:cc[k+'_num'] for k in ('effect1','effect2') if cc[k]}==
              {jt[rr[k]]:int(rr[k+1]) for k in (6,8) if rr[k]},'珠技能',i)
        check(x['slots']==bb['slots']==int(aa['slot_cost'])==int(rr[2])==cc['hole']
              and en==aa['english']==bb['n'] and int(rr[1])==bb['rar'],'珠孔位/名称',i)
        put(db,'jewel',i,chinese(aa['name']),en,norm(rr[0]),x['slots'],bb['rar'],
            available(rr[3]),available(rr[4]),int(rr[5]))
        for t,p in sorted(expect.items()):
            put(db,'jewel_point',i,t,p)
    for i in sorted(ac.keys()-ap.keys()-{0}):
        log(db,'占位珠',i,[ac[i]['english'],ac[i]['slot_cost']],'无 GU 珠技能记录','excluded')


def build_charms(db):
    bc=b('charm')
    tiers={97:'mystery',98:'shining',99:'timeworn',100:'enduring'}
    mapping={}
    for x in a('talismans')[1:]:
        i,r=int(x['id']),int(x['rarity'])
        mapping[i]=tiers[r]
        check(bc['names'][str(i)]==x['english'],'护石名称',i)
        put(db,'talisman',i,x['name'],x['english'],r,int(x['max_slots']))
    for x in a('talisman_skill_limits'):
        i,t=int(x['talisman_id']),int(x['skill_id'])
        if t==0:
            continue
        limits=[int(x[k]) for k in ('skill1_min','skill1_max','skill2_min','skill2_max')]
        check(limits==bc['tiers'][mapping[i]].get(str(t),[0]*4),'护石上下限',i,t)
        put(db,'talisman_range',i,t,*limits)
    for x in a('talisman_slot_thresholds'):
        put(db,'talisman_slot',*[int(x[k]) for k in ('rarity_marker','fulfillment','slot1_threshold','slot2_threshold','slot3_threshold')])


def armor_reference(part,jt):
    """Athena uses alternate English names. Match statistics before using its rank hints."""
    f=PARTS[part]
    index=defaultdict(list)
    stages=defaultdict(list)
    for en,r in zip(d(f,True),csv.reader(d(f)[1:]),strict=True):
        if not en:
            continue
        match=re.search(r' LV(\d+)$',en.strip())
        name=en.strip()[:match.start()] if match else en.strip()
        level=int(match[1]) if match else 1
        points={jt[r[i]]:int(r[i+1]) if jt[r[i]]!=203 else 0 for i in range(15,25,2) if r[i]}
        row=(level,r,points)
        if match:
            stages[name].append(row)
        else:
            key=(int(r[4]),int(r[8]),int(r[9]),tuple(sorted(points.items())))
            index[key].append((name,row))
    return index,stages


def match_armor(part,s,p,pts,idx,stages):
    if s['rarity']==11:
        return stages[p['name']],'D-stage'
    key=(p['slots'],s['defense'][0],s['defense'][-1],tuple(sorted(pts.items())))
    candidates=[]
    for en,row in idx[key]:
        _,r,_=row
        # An E entry may split Athena's unisex entry into two versions.
        if int(r[1]) and ['Both','Male','Female'][int(r[1])]!=s['gender']:
            continue
        if int(r[2]) and ['Both','Blademaster','Gunner'][int(r[2])]!=s['class']:
            continue
        if int(r[3])!=s['rarity']:
            continue
        if list(map(int,r[10:15]))!=s['res'] and not (part=='chest' and s['id'] in (1285,1286) and en==p['name']):
            continue
        candidates.append((en,row))
    matches=[r for en,r in candidates if en==p['name']]
    if len(matches)==1:
        return matches,'D-name'
    if len(candidates)==1:
        return [candidates[0][1]],'D-stats'
    return [],'unknown'


def build_armor(db,tree,jt,ct):
    aa={(k,int(x['id'])):x for k in PARTS for x in a('armor_'+k) if int(x['id'])}
    parts=['',*PARTS]
    def key(x):
        return parts[int(x['equipment_type'])],int(x['armor_id'])
    ast={key(x):x for x in a('armor_stats')}
    ap=defaultdict(dict)
    for x in a('armor_skill_points'):
        t=int(x['skill_id'])
        ap[key(x)][t]=0 if t==203 else int(x['points'])
    ba={(k,int(i)):v for k,series in b('armor').items() for i,v in series.items()}
    check(ast.keys()==ba.keys(),'A/B 防具键')
    ec={(p['slot'].lower(),s['id']):(s,p) for s in e('armor') for p in s['pieces']}
    check(ba.keys()<=ec.keys()<=aa.keys(),'GU 防具缺少名称或属性')
    cd={v['id']:k for k,v in ct.items()}
    ca={norm(x['name']):x for x in c('equipment')}
    refs={k:armor_reference(k,jt) for k in PARTS}
    paired={696:160,697:161,698:199,699:200,704:464,705:465,1120:928,1121:929}
    for (part,i),(s,p) in sorted(ec.items()):
        key_id=f'{part}:{i}'
        en=p['name']
        ref=aa[part,i]
        zh=chinese(ref['name'])
        check(int(ref['slots'])==p['slots'] and ref['english']==en,'A/E 防具名或孔数',key_id)
        if int(ref['rarity'])!=s['rarity']:
            check(part=='head' and i in (1275,1276),'稀有度',key_id)
            zh={1275:'零装甲假发',1276:'零装甲发套'}[i]
            log(db,'稀有度与译名',key_id,[ref['rarity'],ref['name'],s['rarity']],'采用 B/E 稀有度，中文采用项目译名 '+zh)
        pts={tree[k]:v for k,v in p['skills']}
        dv=s['defense']
        if (part,i) in ba:
            ar,br=ast[part,i],ba[part,i]
            check((dv[0],dv[-1])==(int(ar['base_defense']),int(ar['max_defense'])) and dv==br['lv'] and
                  s['res']==br['res']==[int(ar[k+'_res']) for k in ('fire','water','thunder','ice','dragon')]
                  and br['n']==en and s['rarity']==br['rar'] and br['slots']==p['slots']
                  and pts==ap[part,i]==dict(br['sk']),'A/B/E 防具属性',key_id)
            check(['Female','Male','Both'][int(ar['gender'])]==s['gender'] and
                  ['Blademaster','Gunner','Both'][int(ar['combat'])]==s['class'] and
                  {'A':'Both','B':'Blademaster','G':'Gunner'}[br['cls']]==s['class'],'A/E 性别职业',key_id)
            if ['Male','Female','Both'][br['gender']]!=s['gender']:
                log(db,'性别冲突',key_id,{'A':ar['gender'],'B':br['gender'],'E':s['gender']},'按 A/E 同 ID '+s['gender'])
            if br['maxLv']!=len(dv):
                log(db,'防具等级上限',key_id,[br['maxLv'],len(dv)],'采用 B/E 实际强化曲线长度')
        else:
            partner=ba[part,paired[i]]
            check(s['gender']=='Female' and partner['n']==en and partner['lv']==dv and partner['res']==s['res']
                  and partner['slots']==p['slots'] and dict(partner['sk'])==pts,'女性同名防具复核',key_id)
            log(db,'补同名女性部件',key_id,[en,paired[i]],'A 名称与孔位，E 女性 ID 和属性，同名男款数值一致')
        stages,origin=match_armor(part,s,p,pts,*refs[part])
        if not stages and i in (694,695):
            other,op=ec[part,i-618]
            check(all(s[k]==other[k] for k in ('class','res','defense','rarity'))
                  and all(p[k]==op[k] for k in ('create','slots','skills','name')),'南瓜套同款',key_id)
            stages,_=match_armor(part,other,op,pts,*refs[part])
            origin='D-paired'
            log(db,'同款进度提示',key_id,[i,i-618],'E 男女同名同配方，参照男款 D 进度，未独立确认','provisional')
        ja=None
        equip='未知'
        if stages:
            first=stages[0][1]
            ja=norm(re.sub(r'^LV\d+ ','',first[0]))
            equip=STYLE[int(first[2])]
            if part=='head' and i in (1275,1276):
                ja=None  # The Japanese counterpart is a different hairstyle.
            if origin=='D-stats':
                log(db,'进度按属性匹配',key_id,[en,first[0],first[5:8]],'D 同部位、技能、稀有度、孔数、防御和五耐性唯一匹配，作进度提示','provisional')
            if (part,i) in ba and 'hub' in ba[part,i]:
                r=ba[part,i]
                old=(r['hub'],r['vil'],r.get('andF',0))
                if old!=tuple(map(int,first[5:8])):
                    log(db,'名称误配进度',key_id,[old,first[5:8]],'用 D 数值匹配修正 B 进度提示','provisional')
        else:
            log(db,'未知进度',key_id,en,'严格进度筛选时排除','provisional')
            stages=[(1,None,pts)]
        check(stages[-1][2]==pts and stages[0][0]==1,'D/E 技能差异',key_id)
        if s['rarity']==11:
            check([x[0] for x in stages]==([1,6,14] if len(dv)==15 else [1,4]),'二名强化阶段',key_id)
        put(db,'armor',part,i,zh,en,ja,s['name'],{'Both':'通用','Male':'男','Female':'女'}[s['gender']],
            {'Both':'通用','Blademaster':'剑士','Gunner':'射手'}[s['class']],equip,s['rarity'],p['slots'],
            dv[0],dv[-1],len(dv),*s['res'],int(203 in pts),int(s.get('event',False)),origin)
        db.executemany('INSERT INTO armor_level VALUES(?,?,?,?)',[(part,i,k,val) for k,val in enumerate(dv,1)])
        previous={}
        for lv,r,sk in stages:
            if r and (int(r[8])!=dv[lv-1] or list(map(int,r[10:15]))!=s['res']):
                log(db,'D 属性冲突',key_id+':'+str(lv),[r[8:15],dv[lv-1],s['res']],'采用 B/E 强化曲线和耐性')
            rank=(available(r[5]),available(r[6]),int(r[7])) if r else (None,None,None)
            put(db,'armor_stage',part,i,lv,*rank)
            check(previous.items()<=sk.items(),'强化阶段出现未建模的点数替换',key_id)
            for t in sorted(sk.keys()-previous.keys()-{203}):
                put(db,'armor_point',part,i,t,sk[t],lv)
            previous=sk
        aliases={(zh,'A' if zh==chinese(ref['name']) else '项目'),(en,'GU'),(s['name'],'系列')}
        if ja:
            aliases.add((ja,'D'))
        if i in (1066,1067):
            aliases.update((name,'俗称') for name in ['螳螂套','王座套','阁螳螂','螳螂'])
        other=ca.get(ja)
        if other and other['name_cn'] and other['hole']==p['slots'] and {cd[x['skillId']]:x.get('skillNum',0) for x in other['skillArray']}==pts:
            aliases.add((chinese(other['name_cn']),'C'))
        for term,src in sorted(aliases):
            put(db,'armor_alias',term,part,i,src)
    for part,i in sorted(aa.keys()-ec.keys()):
        log(db,'非 GU 候选防具',part+':'+str(i),aa[part,i]['english'],'E 无有效 GU 部件','excluded')


def build_weapons(db):
    categories={int(r['id']):r for r in a('equipment_types')}
    split={r['name_en']:r for r in rows(DATA/'chaotic.csv')}
    slots={(int(x['equipment_type']),int(x['weapon_id']),int(x['display_level'])): int(x['slots'])
           for x in a('weapon_level_slots') if int(x['weapon_id'])}
    index=b('weapons')['index']
    used=set()
    for group,(key,num) in TYPES.items():
        cat=categories[group]
        put(db,'weapon_type',group,key,cat['name'],cat['english'],'射手' if group in (11,13,17) else '剑士')
        wa={int(x['id']):x for x in a('weapon_'+key) if int(x['id'])}
        wb={int(k):r for k,r in json.loads(txt('B/weapons/'+key+'.json'))['byId'].items()}
        we={w['row']:w for w in e('weapons/w'+num)['weapons']}
        check(wa.keys()==wb.keys() and we.keys()=={row[0] for row in index[key]},'武器索引',key)
        for i,bl in sorted(wb.items()):
            for lev in bl:
                check(slots.pop((group,i,lev['lv']))==lev['slots'],'武器孔位 A/B',group,i,lev['lv'])
            if i not in we:
                check('DUMMY' in bl[0]['n'],'异常缺失武器',group,i)
                log(db,'占位武器',f'{group}:{i}',[bl[0]['n'],len(bl)],'B 索引和 E 均未列出','excluded')
                continue
            aw,w=wa[i],we[i]
            check(aw['english']==w['name'] and int(aw['rarity'])==w['rarity'] and
                  int(aw['max_level'])==len(w['levels'])==len(bl),'武器名/稀有度/等级',group,i)
            # NFKC folds the intentional full-width question mark in ねこ？ぱんち.
            display = chinese(aw['name'])
            if '？' in aw['name']:
                display = display.replace('?', '？')
            put(db,'weapon',group,i,display,w['name'],w['rarity'],len(bl))
            special=split.get(w['name'])
            if special:
                used.add(w['name'])
            for j,(x,y) in enumerate(zip(w['levels'],bl,strict=True),1):
                entity=f'{group}:{i}:{j}'
                form=[f['name'] for f in w['forms'] if f['from']<=j][-1]
                check(x['lv']==y['lv']==j and x['slots']==y['slots'] and x['defense']==y['def']
                      and x['raw']==y['raw'] and y['n']==form,'武器等级数值',entity)
                elements=[[w['element'+ext],x['ele'+ext]] for ext in ('','2') if 'ele'+ext in x]
                check(elements==y.get('ele',[]),'武器属性',entity)
                aff,negative,positive,url=x['aff'],None,None,None
                if special:
                    negative,positive,url=int(special['negative']),int(special['positive']),special['source']
                    check(aff==positive,'双会心正值',entity)
                    aff=None
                    log(db,'双会心',entity,{'B':y['aff'],'E':x['aff'],'Kiranico':[negative,positive]},url)
                else:
                    check(y['aff']==aff,'常规会心率',entity)
                attrs={k:v for k,v in x.items() if k in ('notes','shellLv','phialValue','gun','bow')}
                attrs.update({k:w[k] for k in ('phial','shell','kinsect','shellType') if k in w})
                if 'sh' in y:
                    attrs['sharpness']=y['sh']
                put(db,'weapon_level',group,i,j,form,x['slots'],x['raw'],x['defense'],aff,negative,positive,url,
                    ELEMENTS.get(w.get('element')),x.get('ele'),ELEMENTS.get(w.get('element2')),x.get('ele2'),pack(attrs))
    check(not slots and used==split.keys() and len(used)==14,'武器等级覆盖/双会心覆盖')


def verify_kiranico(db):
    snapshot=json.loads((DATA/'kiranico.json').read_text('utf-8'))
    pieces=json.loads((DATA/'kiranico-armor.json').read_text('utf-8'))
    by_part=defaultdict(list)
    for i,part,t,p in db.execute('SELECT series_id,part,tree_id,points FROM armor_point ORDER BY tree_id'):
        by_part[i,part].append([t,p])
    local={}
    for i,part,gender,torso,*stats in db.execute("""
        SELECT series_id,part,gender,torso_up,rarity,min_def,max_def,fire,water,thunder,ice,dragon,slots
        FROM armor WHERE style<>'通用'"""):
        if torso:
            by_part[i,part].append([203,0])
        local[i,part]=[stats[0],{'男':'Male','女':'Female','通用':'Both'}[gender],*stats[1:],by_part[i,part]]
    check(len(local)==len(pieces)==5562,'Kiranico 防具覆盖数')
    for i,part,*stats in pieces:
        check(local.pop((i,part))==stats,'Kiranico 防具差异',part,i)
    def values(sql):
        return set(db.execute(sql))
    check(values('SELECT id FROM skill_tree')=={(t,) for t in snapshot['trees']},'Kiranico 技能系')
    check(values('SELECT id,tree_id,threshold FROM skill')==set(map(tuple,snapshot['thresholds'])),'Kiranico 门槛')
    check(values('SELECT id,slots FROM jewel')=={(int(j),slots) for j,(slots,_) in snapshot['jewels'].items()},'Kiranico 珠孔')
    check(values('SELECT * FROM jewel_point')=={(int(j),t,p) for j,(_,pairs) in snapshot['jewels'].items()
                                                for t,p in pairs},'Kiranico 珠技能')
    check(values('SELECT t.tier,r.tree_id,r.first_min,r.first_max,r.second_min,r.second_max FROM talisman_range r JOIN talisman t ON t.id=r.talisman_id')
          =={(97+i,int(t),*limits) for t,items in snapshot['ranges'].items() for i,limits in enumerate(items)},'Kiranico 护石范围')


def verify_database(db):
    verify_kiranico(db)
    check(db.execute('PRAGMA integrity_check').fetchall()==[('ok',)],'SQLite 完整性')
    check(not db.execute('PRAGMA foreign_key_check').fetchall(),'外键')
    counts={name:db.execute('SELECT count(*) FROM '+name).fetchone()[0]
            for name, in db.execute("SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name")}
    for name,want in dict(source_file=85,armor=5677,skill_tree=205,skill=326,skill_grant=168,
                          jewel=242,jewel_point=424,talisman=10,talisman_range=2050,talisman_slot=80,
                          weapon_type=14,weapon=1585,weapon_level=10877,armor_stage=5977).items():
        check(counts[name]==want,'表条数',name,counts[name],want)
    for table in ('skill','skill_tree','armor','weapon','jewel','talisman','weapon_type'):
        for row in db.execute('SELECT zh,en FROM '+table):
            valid = re.search('[一-鿿]',row[0]) or (table=='skill_tree' and row==('KO','KO'))
            check(valid and 'DUMMY' not in row[1].upper(),'无效名称',table,row)
    for label,query,expected in [
        ('胴倍标记','SELECT sum(torso_up) FROM armor',25),
        ('双会心','SELECT count(*) FROM weapon_level WHERE affinity IS NULL',42),
        ('技能阈值无重复中文名','SELECT count(distinct zh) FROM skill',326),
        ('别名引用','SELECT count(*) FROM skill_alias a LEFT JOIN skill s USING(tree_id,threshold) WHERE a.threshold<>0 AND s.id IS NULL',0),
        ('二名阶段','SELECT count(*) FROM armor_point WHERE start_level>1',300),
        ('性别冲突',"SELECT count(*) FROM audit WHERE kind='性别冲突'",58),
        ('满级防御','SELECT count(*) FROM armor a JOIN armor_level l USING(part,series_id) WHERE (l.level=1 AND a.min_def<>l.defense) OR (l.level=a.max_level AND a.max_def<>l.defense)',0),
        ('强化防御下降','SELECT count(*) FROM armor_level a JOIN armor_level b USING(part,series_id) WHERE a.level=b.level+1 AND a.defense<b.defense',0)]:
        got=db.execute(query).fetchone()[0]
        check(got==expected,label,got,expected)
    return counts


def build(path):
    hashes=verify()
    db=sqlite3.connect(path)
    try:
        db.executescript((BASE/'schema.sql').read_text('utf8'))
        with db:
            for k,s in sorted(SOURCES.items()):
                put(db,'source',k,s['repo'],s['ref'],s['dir'])
            for f,h in hashes.items():
                put(db,'source_file',f,f[0],h)
            for category,suffix,file,coverage in [
                ('技能','skill','kiranico.json','205 个技能系、326 条发动门槛'),
                ('珠子','decorations','kiranico.json','242 种孔数和 424 条技能点关系'),
                ('护石','charms','kiranico.json','四档、205 个技能系、两个位置的上下限'),
                ('防具','armor?rare={1..11}','kiranico-armor.json','5,562 件，通用类 115 件不在列表内'),
                ('双会心','monster/680d5','chaotic.csv','14 条武器线、42 个等级，具体链接见 weapon_level.aff_source')]:
                put(db,'web_check',category,'https://mhgu.kiranico.com/'+suffix,file,digest((DATA/file).read_bytes()),coverage)
            tree,jt,ct=build_skills(db)
            build_jewels(db,tree,jt,ct)
            build_charms(db)
            build_armor(db,tree,jt,ct)
            build_weapons(db)
            counts=verify_database(db)
        return counts
    finally:
        db.close()


def export(db,path,counts):
    queries={
        '技能系':'SELECT * FROM skill_tree ORDER BY id',
        '技能':'SELECT * FROM skill_catalog ORDER BY tree_id,threshold DESC',
        '技能规则':'SELECT * FROM skill_rule ORDER BY code',
        '复合效果':'SELECT p.zh AS 父技能,g.kind AS 类型,c.zh AS 授予效果 FROM skill_grant g JOIN skill p ON p.id=g.parent JOIN skill c ON c.id=g.child ORDER BY p.id,c.id',
        '防具':'SELECT * FROM armor_catalog ORDER BY part,series_id',
        '防具技能':'SELECT p.part,p.series_id,a.zh,p.start_level,t.zh AS 技能系,p.points FROM armor_point p JOIN armor a USING(part,series_id) JOIN skill_tree t ON t.id=p.tree_id ORDER BY p.part,p.series_id,p.start_level,t.id',
        '二名强化阶段':"""SELECT a.part,a.series_id,a.zh,s.start_level,s.hub,s.village,s.requires_both,
            l.defense,group_concat(t.zh||' +'||p.points,'、') AS 新增技能点
            FROM armor a JOIN armor_stage s USING(part,series_id)
            JOIN armor_level l ON l.part=a.part AND l.series_id=a.series_id AND l.level=s.start_level
            JOIN armor_point p USING(part,series_id,start_level) JOIN skill_tree t ON t.id=p.tree_id
            WHERE a.rarity=11 GROUP BY a.part,a.series_id,s.start_level ORDER BY a.series_id,a.part,s.start_level""",
        '装饰珠':'SELECT * FROM jewel_catalog ORDER BY id',
        '护石':'SELECT a.zh,t.zh AS 技能系,r.first_min,r.first_max,r.second_min,r.second_max,a.max_slots FROM talisman_range r JOIN talisman a ON a.id=r.talisman_id JOIN skill_tree t ON t.id=r.tree_id WHERE r.first_max<>0 OR r.second_max<>0 ORDER BY a.id,t.id',
        '武器':'SELECT type_id,weapon_type,weapon_id,label_zh,line_zh,line_en,level,form_en,slots,attack,defense,affinity,aff_negative,aff_positive,element,element_value,element2,element2_value FROM weapon_catalog ORDER BY type_id,weapon_id,level',
        '差异记录':'SELECT * FROM audit ORDER BY kind,entity'
    }
    labels=dict(id='编号',zh='中文名',ja='日文名',en='英文名',kind='类型',part='部位',series_id='系列编号',
                series_en='系列英文',gender='性别',style='防具类别',equip_hint='穿戴提示',rarity='稀有度',
                slots='孔数',min_def='初始防御',max_def='最高防御',max_level='最高等级',fire='火耐性',
                water='水耐性',thunder='雷耐性',ice='冰耐性',dragon='龙耐性',torso_up='胴系统倍加',
                event_hint='活动装备提示',progress_source='进度来源',progress_uncertain='进度待核',
                hub='集会所进度码',village='村任务星级',requires_both='两个进度都要求',tree_id='技能系编号',
                tree_zh='技能系',threshold='发动门槛',description_zh='效果说明',usage_hint='用途提示',
                code='规则代码',param='参数',rule_zh='判定说明',evidence='依据',start_level='生效等级',
                points='点数',positive_tree='正技能系编号',positive_name='正技能系',positive_points='正点数',
                negative_tree='负技能系编号',negative_name='负技能系',negative_points='负点数',first_min='第一技能下限',
                first_max='第一技能上限',second_min='第二技能下限',second_max='第二技能上限',max_slots='最多孔数',
                type_id='武器类别编号',weapon_type='武器类别',weapon_id='武器编号',label_zh='武器线与等级',
                line_zh='武器线中文名',line_en='武器线英文名',level='等级',form_en='当前形态英文名',attack='攻击',
                defense='防御',affinity='普通会心率（%）',aff_negative='双会心负值（%）',aff_positive='双会心正值（%）',
                element='属性一',element_value='属性值一',element2='属性二',element2_value='属性值二',
                entity='对象',decision='处理方式',status='状态')
    terms=dict(head='头',chest='胴',arms='腕',waist='腰',legs='脚',compound='复合',includes='附带',
               points='普通点数',torso='胴倍标记',secret='秘术',double='护石强化',
               resolved='已处理',excluded='已排除',provisional='待核实')
    for name,q in queries.items():
        cursor=db.execute(q)
        with (path/(name+'.csv')).open('w',encoding='utf-8-sig',newline='') as f:
            writer=csv.writer(f)
            cols=[d[0] for d in cursor.description]
            writer.writerow([labels.get(k,k) for k in cols])
            writer.writerows([terms.get(v,v) if k in ('part','kind','类型','status') else v
                              for k,v in zip(cols,row)] for row in cursor)
    summary={'counts':counts,'decisions':dict(db.execute('SELECT kind,count(*) FROM audit GROUP BY kind')),
             'progress':dict(db.execute('SELECT progress_source,count(*) FROM armor GROUP BY progress_source')),
             'thresholds':dict(db.execute('SELECT threshold,count(*) FROM skill GROUP BY threshold'))}
    (path/'核对统计.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n','utf8')


def same_database(first, second):
    """Compare SQL contents when a live database has a different page layout."""
    from contextlib import closing
    from itertools import zip_longest
    def read(path):
        return sqlite3.connect(path.resolve().as_uri()+'?mode=ro',uri=True)
    with closing(read(first)) as a, closing(read(second)) as b:
        for field in ['user_version','application_id']:
            if a.execute('PRAGMA '+field).fetchone()!=b.execute('PRAGMA '+field).fetchone():
                return False
        return all(x==y for x,y in zip_longest(a.iterdump(),b.iterdump()))


def main():
    OUT.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=OUT) as folder:
        staging=Path(folder)
        target=staging/'mhgu_zh.sqlite'
        counts=build(target)
        db=sqlite3.connect(target)
        try:
            export(db,staging,counts)
        finally:
            db.close()
        # Do not publish changed CSVs if a viewer has the older database locked.
        for file in sorted(staging.iterdir(),key=lambda p:p!=target):
            destination=OUT/file.name
            if destination.exists() and file.read_bytes()==destination.read_bytes():
                continue
            try:
                file.replace(destination)
            except PermissionError:
                if file!=target or not destination.exists() or not same_database(file,destination):
                    raise
    print('M01 生成成功',OUT/'mhgu_zh.sqlite',counts)


if __name__=='__main__':
    main()
