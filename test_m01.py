"""Run after python build.py. All tests are offline."""
import sqlite3
import tempfile
import unittest
from pathlib import Path

import build
from skill_check import SkillCheck


def set_at(series, level):
    return {part:(series,level) for part in build.PARTS}


class M01(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.file=build.OUT/'mhgu_zh.sqlite'
        cls.db=sqlite3.connect(cls.file.as_uri()+'?mode=ro',uri=True)
        cls.calc=SkillCheck(cls.db)

    @classmethod
    def tearDownClass(cls):
        cls.db.close()

    def test_snapshot_and_database(self):
        self.assertEqual(dict(self.db.execute('SELECT path,sha256 FROM source_file')),build.verify())
        self.assertEqual(build.verify_database(self.db)['skill'],326)

    def test_rebuild(self):
        with tempfile.TemporaryDirectory(dir=build.OUT) as directory:
            path=Path(directory)/'replica.sqlite'
            build.build(path)
            replica=Path(directory)/'replica2.sqlite'
            build.build(replica)
            self.assertEqual(path.read_bytes(),replica.read_bytes())
            self.assertTrue(build.same_database(path,self.file))

    def test_every_threshold(self):
        rows=self.db.execute('SELECT tree_id,threshold FROM skill').fetchall()
        for t,n in rows:
            self.assertEqual(self.calc.threshold(t,n),n)
            self.assertNotEqual(self.calc.threshold(t,n-(1 if n>0 else -1)),n)
        for t in range(1,206):
            for n in range(-30,31):
                valid=[p for k,p in rows if k==t and p*n>0 and abs(p)<=abs(n)]
                self.assertEqual(self.calc.threshold(t,n),max(valid,key=abs,default=None))

    def test_attack_and_sharpness(self):
        for n,edge in [(9,None),(10,10),(14,10),(15,15),(19,15),(20,20),(-9,None),(-10,-10),(-19,-15),(-20,-20)]:
            self.assertEqual(self.calc.threshold(18,n),edge)
        self.assertEqual(self.calc.threshold(35,20),15)
        self.assertIsNone(self.calc.threshold(71,9))
        self.assertIsNone(self.calc.threshold(203,10))

    def test_neset_six_fixtures(self):
        for n in (3,4,5):
            for auto in (False,True):
                extra=(n==3 and auto)
                jewel={'arms':[2774],'legs':[2774],'head':[2765,2765] if extra else []}
                r=self.calc.evaluate(set_at(1066,1),talisman={71:n},jewels=jewel)
                self.assertEqual(r.points[71],n*2+2+(2 if extra else 0))
                self.assertEqual(r.points[75],10)
                self.assertEqual(r.points[18],-2)
                self.assertEqual(r.active.get(71),10 if n>=4 or auto else None)
                self.assertEqual(r.active[75],10)
                self.assertEqual(r.active[205],10)
                self.assertEqual(sum(r.free.values()),4 if extra else 6)

    def test_double_includes_talisman_jewels(self):
        r=self.calc.evaluate(set_at(1067,1),talisman={71:3},talisman_slots=1,jewels={'talisman':[2765]})
        self.assertEqual(r.points[71],10)
        self.assertEqual(r.points[20],0)
        plain=self.calc.evaluate(set_at(1067,1),talisman={71:3},jewels={'head':[2765]})
        self.assertEqual(plain.points[71],9)
        self.assertNotIn(71,plain.active)
        self.assertEqual(self.calc.settle({204:10,18:-10})[0][18],-8)
        self.assertEqual(self.calc.settle({205:10},{18:-5})[1][18],-10)

    def test_torso_copies_both_signs_but_not_slots(self):
        r=self.calc.evaluate({'head':(137,1),'arms':(188,1),'chest':(512,1)},jewels={'chest':[2669]})
        self.assertEqual(r.points,{18:15,19:-3})
        self.assertNotIn(203,r.active)
        self.assertEqual(r.free['chest'],0)
        with self.assertRaises(ValueError):
            self.calc.evaluate({'head':(137,1),'chest':(512,1)},jewels={'chest':[2669,2669]})

    def test_slots_cannot_be_pooled(self):
        with self.assertRaises(ValueError):
            self.calc.evaluate(set_at(1066,1),jewels={'head':[2774]})
        with self.assertRaises(ValueError):
            self.calc.evaluate({},weapon_slots=3,jewels={'weapon':[2717]})
        with self.assertRaises(ValueError):
            self.calc.evaluate({'head':(617,16)})

    def test_all_deviant_stages(self):
        groups=self.db.execute('SELECT DISTINCT series_id,max_level FROM armor WHERE rarity=11').fetchall()
        self.assertEqual(len(groups),36)
        for series,top in groups:
            for lv in range(1,top+1):
                r=self.calc.evaluate(set_at(series,lv))
                base=[t for t in r.active if 144<=t<=161]
                plus=[t for t in r.active if 162<=t<=179]
                self.assertEqual(len(base),int(lv>=(6 if top==15 else 1)))
                self.assertEqual(len(plus),int(lv>=(14 if top==15 else 4)))
                if plus:
                    self.assertEqual(plus[0],base[0]+18)
        mixed=set_at(617,6)
        mixed['legs']=(617,5)
        self.assertNotIn(144,self.calc.evaluate(mixed).active)
        self.assertIn(144,self.calc.evaluate(mixed,talisman={144:2}).active)

    def test_compound_effects_are_not_points(self):
        points,active,effects=self.calc.settle({187:10,18:8,35:15})
        self.assertEqual(points[18],8)
        self.assertNotIn(18,active)
        self.assertEqual(effects[18],20)
        self.assertEqual(effects[35],15)
        _,_,nested=self.calc.settle({174:10})
        for t in (181,36,37,130):
            self.assertIn(t,nested)
        self.assertEqual(self.calc.settle({194:10,70:20})[2][70],20)
        for root,threshold in self.db.execute("SELECT id,threshold FROM skill WHERE tree_id BETWEEN 138 AND 202"):
            t=self.db.execute('SELECT tree_id FROM skill WHERE id=?',(root,)).fetchone()[0]
            self.assertGreater(len(self.calc.settle({t:threshold})[2]),1)

    def test_armor_groups_and_levels(self):
        for i,gender in [(160,'男'),(696,'女')]:
            self.assertEqual(self.db.execute("SELECT gender,en FROM armor WHERE series_id=? AND part='head'",(i,)).fetchone(),(gender,'Gammoth Helm'))
        self.assertEqual(self.db.execute('SELECT sum(min_def),sum(max_def),sum(slots),sum(water) FROM armor WHERE series_id=1066').fetchone(),(670,860,12,-5))
        self.assertEqual(self.db.execute('SELECT count(*) FROM armor WHERE style=?',('通用',)).fetchone(),(115,))
        self.assertEqual(self.db.execute('SELECT count(*) FROM armor_level').fetchone(),self.db.execute('SELECT sum(max_level) FROM armor').fetchone())

    def test_weapons_and_talismans(self):
        self.assertEqual(self.db.execute('SELECT zh,en FROM weapon WHERE type_id=8 AND id=85').fetchone(),('猫？拳','Catspaw'))
        self.assertEqual(self.db.execute('SELECT label_zh,form_en,attack,element_value,slots FROM weapon_catalog WHERE type_id=8 AND weapon_id=85 ORDER BY level').fetchall(),
                         [(f'猫？拳 Lv.{lv}',name,atk,para,slots) for lv,(name,atk,para,slots) in enumerate([
                             ('Catspaw',80,18,1),('Catspaw',100,22,2),('Catspaw',110,25,2),
                             ('Catburglar',130,28,3),('Catburglar',190,29,3),('Catlike Tread',280,30,3)],1)])
        self.assertEqual(self.db.execute("SELECT group_concat(slots,'') FROM (SELECT slots FROM weapon_level WHERE type_id=14 AND weapon_id=1 ORDER BY level)").fetchone()[0],'00000111223')
        self.assertEqual(self.db.execute('SELECT affinity,aff_negative,aff_positive FROM weapon_level WHERE type_id=7 AND weapon_id=123 AND level=3').fetchone(),(None,-45,20))
        self.assertEqual(self.db.execute('SELECT * FROM talisman_range WHERE tree_id=71 AND talisman_id=10').fetchone(),(10,71,2,6,-3,5))
        self.assertEqual(self.db.execute('SELECT count(*) FROM weapon_level').fetchone(),self.db.execute('SELECT sum(max_level) FROM weapon').fetchone())

    def test_common_names(self):
        for text,t in [('弱特',71),('弱点特效',71),('痛击',71),('Weakness Exploit',71),('匠2',35),('业物',36),('看破+3',70),('胴倍',203)]:
            self.assertEqual(self.db.execute('SELECT DISTINCT tree_id FROM skill_alias WHERE term=?',(text,)).fetchall(),[(t,)])
        self.assertEqual(self.db.execute("SELECT count(*) FROM armor_alias WHERE term='螳螂套'").fetchone()[0],10)
        self.assertEqual(self.db.execute('SELECT zh FROM skill WHERE tree_id=196').fetchone()[0],'舞斗家')

    def test_csv_exports_and_rank_flags(self):
        expected={'技能系':205,'技能':326,'技能规则':7,'复合效果':168,'防具':5677,
                  '防具技能':14159,'二名强化阶段':480,'装饰珠':242,'护石':958,'武器':10877}
        for file,n in expected.items():
            data=build.rows(build.OUT/(file+'.csv'))
            self.assertEqual(len(data),n,file)
            self.assertTrue(all(None not in r and None not in r.values() for r in data))
        self.assertEqual(self.db.execute('SELECT sum(progress_uncertain) FROM armor_catalog').fetchone()[0],52)
        self.assertEqual(self.db.execute('SELECT count(*) FROM jewel_catalog').fetchone()[0],242)

    def test_detect_corrupt_threshold(self):
        copy=sqlite3.connect(':memory:')
        try:
            self.db.backup(copy)
            copy.execute("UPDATE skill SET threshold=15 WHERE tree_id=71")
            with self.assertRaisesRegex(ValueError,'Kiranico 门槛'):
                build.verify_kiranico(copy)
        finally:
            copy.close()

    def test_exclusions_and_progress(self):
        self.assertEqual(self.db.execute("SELECT count(*) FROM audit WHERE kind='占位武器'").fetchone()[0],7)
        self.assertIsNone(self.db.execute('SELECT id FROM weapon WHERE type_id=14 AND id=126').fetchone())
        self.assertIsNone(self.db.execute('SELECT id FROM jewel WHERE id=2717').fetchone())
        self.assertEqual(self.db.execute("SELECT water,thunder,ice,dragon FROM armor WHERE part='chest' AND series_id=1285").fetchone(),(-1,-1,-1,-1))
        self.assertEqual(self.db.execute("SELECT max_level FROM armor WHERE part='head' AND series_id=70").fetchone()[0],10)
        self.assertEqual(self.db.execute("SELECT count(*) FROM armor_catalog WHERE progress_source='unknown'").fetchone()[0],0)


if __name__=='__main__':
    unittest.main(verbosity=2)
