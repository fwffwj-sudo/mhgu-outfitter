PRAGMA foreign_keys=ON;
PRAGMA user_version=1;
CREATE TABLE source(id TEXT PRIMARY KEY,repository TEXT NOT NULL,revision TEXT NOT NULL,root TEXT NOT NULL) STRICT;
CREATE TABLE source_file(path TEXT PRIMARY KEY,source TEXT NOT NULL REFERENCES source,sha256 TEXT NOT NULL) STRICT;
CREATE TABLE web_check(category TEXT PRIMARY KEY,url TEXT NOT NULL,local_file TEXT NOT NULL,sha256 TEXT NOT NULL,coverage TEXT NOT NULL) STRICT;
CREATE TABLE audit(kind TEXT NOT NULL,entity TEXT NOT NULL,evidence TEXT NOT NULL,decision TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('resolved','excluded','provisional')),PRIMARY KEY(kind,entity)) STRICT;
CREATE TABLE skill_tree(id INTEGER PRIMARY KEY,zh TEXT NOT NULL,en TEXT NOT NULL UNIQUE,ja TEXT NOT NULL UNIQUE,kind TEXT NOT NULL CHECK(kind IN ('points','compound','torso','secret','double'))) STRICT;
CREATE TABLE skill(id INTEGER PRIMARY KEY,tree_id INTEGER NOT NULL REFERENCES skill_tree,threshold INTEGER NOT NULL CHECK(threshold IN(-20,-15,-10,10,15,20)),zh TEXT NOT NULL,en TEXT NOT NULL,ja TEXT NOT NULL,description_zh TEXT NOT NULL,usage_hint TEXT NOT NULL,UNIQUE(tree_id,threshold)) STRICT;
CREATE TABLE skill_alias(term TEXT NOT NULL,tree_id INTEGER NOT NULL REFERENCES skill_tree,threshold INTEGER NOT NULL,origin TEXT NOT NULL,PRIMARY KEY(term,tree_id,threshold,origin)) STRICT;
CREATE TABLE skill_grant(parent INTEGER NOT NULL REFERENCES skill,child INTEGER NOT NULL REFERENCES skill,kind TEXT NOT NULL CHECK(kind IN ('compound','includes')),PRIMARY KEY(parent,child),CHECK(child<>parent)) STRICT;
CREATE TABLE skill_rule(code TEXT PRIMARY KEY,tree_id INTEGER REFERENCES skill_tree,param INTEGER,rule_zh TEXT NOT NULL,evidence TEXT NOT NULL) STRICT;
CREATE TABLE armor(part TEXT NOT NULL CHECK(part IN('head','chest','arms','waist','legs')),series_id INTEGER NOT NULL,zh TEXT NOT NULL,en TEXT NOT NULL,ja TEXT,series_en TEXT NOT NULL,gender TEXT NOT NULL CHECK(gender IN ('男','女','通用')),style TEXT NOT NULL CHECK(style IN ('剑士','射手','通用')),equip_hint TEXT NOT NULL,rarity INTEGER NOT NULL CHECK(rarity BETWEEN 1 AND 11),slots INTEGER NOT NULL CHECK(slots BETWEEN 0 AND 3),min_def INTEGER NOT NULL,max_def INTEGER NOT NULL CHECK(max_def>=min_def),max_level INTEGER NOT NULL,fire INTEGER NOT NULL,water INTEGER NOT NULL,thunder INTEGER NOT NULL,ice INTEGER NOT NULL,dragon INTEGER NOT NULL,torso_up INTEGER NOT NULL CHECK(torso_up IN (0,1)),event_hint INTEGER NOT NULL,progress_source TEXT NOT NULL,PRIMARY KEY(part,series_id)) STRICT;
CREATE TABLE armor_level(part TEXT NOT NULL,series_id INTEGER NOT NULL,level INTEGER NOT NULL CHECK(level>0),defense INTEGER NOT NULL,PRIMARY KEY(part,series_id,level),FOREIGN KEY(part,series_id) REFERENCES armor) STRICT;
CREATE TABLE armor_stage(part TEXT NOT NULL,series_id INTEGER NOT NULL,start_level INTEGER NOT NULL,hub INTEGER,village INTEGER,requires_both INTEGER CHECK(requires_both IN (0,1)),PRIMARY KEY(part,series_id,start_level),FOREIGN KEY(part,series_id,start_level) REFERENCES armor_level) STRICT;
CREATE TABLE armor_point(part TEXT NOT NULL,series_id INTEGER NOT NULL,tree_id INTEGER NOT NULL REFERENCES skill_tree CHECK(tree_id<>203),points INTEGER NOT NULL CHECK(points<>0),start_level INTEGER NOT NULL,PRIMARY KEY(part,series_id,tree_id),FOREIGN KEY(part,series_id,start_level) REFERENCES armor_stage) STRICT;
CREATE TABLE armor_alias(term TEXT NOT NULL,part TEXT NOT NULL,series_id INTEGER NOT NULL,origin TEXT NOT NULL,PRIMARY KEY(term,part,series_id,origin),FOREIGN KEY(part,series_id) REFERENCES armor) STRICT;
CREATE TABLE jewel(id INTEGER PRIMARY KEY,zh TEXT NOT NULL,en TEXT NOT NULL,ja TEXT NOT NULL,slots INTEGER NOT NULL CHECK(slots BETWEEN 1 AND 3),rarity INTEGER NOT NULL,hub INTEGER,village INTEGER,requires_both INTEGER NOT NULL) STRICT;
CREATE TABLE jewel_point(jewel_id INTEGER NOT NULL REFERENCES jewel,tree_id INTEGER NOT NULL REFERENCES skill_tree CHECK(tree_id<>203),points INTEGER NOT NULL CHECK(points<>0),PRIMARY KEY(jewel_id,tree_id)) STRICT;
CREATE TABLE talisman(id INTEGER PRIMARY KEY,zh TEXT NOT NULL,en TEXT NOT NULL,tier INTEGER NOT NULL,max_slots INTEGER NOT NULL CHECK(max_slots BETWEEN 0 AND 3)) STRICT;
CREATE TABLE talisman_range(talisman_id INTEGER NOT NULL REFERENCES talisman,tree_id INTEGER NOT NULL REFERENCES skill_tree,first_min INTEGER NOT NULL,first_max INTEGER NOT NULL,second_min INTEGER NOT NULL,second_max INTEGER NOT NULL,PRIMARY KEY(talisman_id,tree_id),CHECK(first_min<=first_max AND second_min<=second_max)) STRICT;
CREATE TABLE talisman_slot(tier INTEGER NOT NULL,fulfillment INTEGER NOT NULL,slot1 INTEGER NOT NULL,slot2 INTEGER NOT NULL,slot3 INTEGER NOT NULL,PRIMARY KEY(tier,fulfillment)) STRICT;
CREATE TABLE weapon_type(id INTEGER PRIMARY KEY,key TEXT NOT NULL UNIQUE,zh TEXT NOT NULL,en TEXT NOT NULL,style TEXT NOT NULL) STRICT;
CREATE TABLE weapon(type_id INTEGER NOT NULL REFERENCES weapon_type,id INTEGER NOT NULL,zh TEXT NOT NULL,en TEXT NOT NULL,rarity INTEGER NOT NULL,max_level INTEGER NOT NULL,PRIMARY KEY(type_id,id)) STRICT;
CREATE TABLE weapon_level(type_id INTEGER NOT NULL,weapon_id INTEGER NOT NULL,level INTEGER NOT NULL CHECK(level>0),form_en TEXT NOT NULL,slots INTEGER NOT NULL CHECK(slots BETWEEN 0 AND 3),attack INTEGER NOT NULL,defense INTEGER NOT NULL,affinity INTEGER,aff_negative INTEGER,aff_positive INTEGER,aff_source TEXT,element TEXT,element_value INTEGER,element2 TEXT,element2_value INTEGER,details TEXT NOT NULL CHECK(json_valid(details)),PRIMARY KEY(type_id,weapon_id,level),FOREIGN KEY(type_id,weapon_id) REFERENCES weapon,CHECK((affinity IS NOT NULL AND aff_negative IS NULL AND aff_positive IS NULL) OR (affinity IS NULL AND aff_negative IS NOT NULL AND aff_positive IS NOT NULL AND aff_negative<0 AND aff_positive>0 AND aff_source IS NOT NULL))) STRICT;
CREATE INDEX armor_by_name ON armor(zh);
CREATE INDEX armor_by_tree ON armor_point(tree_id,part,points);
CREATE INDEX jewel_by_tree ON jewel_point(tree_id,points);
CREATE INDEX weapon_by_name ON weapon(zh);
CREATE INDEX weapon_by_form ON weapon_level(form_en);
CREATE INDEX grant_reverse ON skill_grant(child);
CREATE VIEW level_points AS
 SELECT l.part,l.series_id,l.level,p.tree_id,p.points FROM armor_level l JOIN armor_point p USING(part,series_id) WHERE p.start_level<=l.level;
CREATE VIEW skill_catalog AS
 SELECT s.id,t.id tree_id,t.zh tree_zh,s.threshold,s.zh,s.en,s.ja,s.description_zh,s.usage_hint FROM skill s JOIN skill_tree t ON t.id=s.tree_id;
CREATE VIEW weapon_catalog AS
 SELECT t.zh weapon_type,w.zh line_zh,w.en line_en,w.zh||' Lv.'||l.level AS label_zh,l.* FROM weapon_level l JOIN weapon w ON w.type_id=l.type_id AND w.id=l.weapon_id JOIN weapon_type t ON w.type_id=t.id;
CREATE VIEW armor_catalog AS
 SELECT a.*,s.hub,s.village,s.requires_both,
   (a.progress_source NOT IN ('D-name','D-stage') OR EXISTS(
      SELECT 1 FROM audit u WHERE u.status='provisional' AND u.entity=a.part||':'||a.series_id
   )) AS progress_uncertain
 FROM armor a JOIN armor_stage s USING(part,series_id) WHERE s.start_level=1;
CREATE VIEW jewel_catalog AS
 SELECT j.*, p.tree_id positive_tree, t.zh positive_name, p.points positive_points,
        n.tree_id negative_tree, u.zh negative_name, n.points negative_points
 FROM jewel j JOIN jewel_point p ON j.id=p.jewel_id AND p.points>0 JOIN skill_tree t ON t.id=p.tree_id
 LEFT JOIN jewel_point n ON j.id=n.jewel_id AND n.points<0 LEFT JOIN skill_tree u ON u.id=n.tree_id;
