-- 复制到 SQLite 打开 mhgu_zh.sqlite 后运行。这些查询只读。
-- 1. 用简称查技能。把“弱特”改成“匠2”“痛击”“业物”等。
SELECT DISTINCT t.zh AS 技能系, s.threshold AS 门槛, s.zh AS 发动技能, s.description_zh AS 效果
FROM skill_alias a JOIN skill_tree t ON t.id=a.tree_id
LEFT JOIN skill s ON s.tree_id=a.tree_id AND (a.threshold=0 OR a.threshold=s.threshold)
WHERE a.term='弱特' ORDER BY s.threshold;

-- 2. 输入一组技能系总点数，查看各系达到的唯一档位。调用前完成胴倍、秘术和护石加成。
WITH total(tree_id,points) AS (VALUES(18,17),(70,-12),(71,9),(35,15)),
candidates AS (
  SELECT total.*,s.zh,s.threshold,row_number() OVER (
    PARTITION BY total.tree_id ORDER BY abs(s.threshold) DESC) AS priority
  FROM total LEFT JOIN skill s ON s.tree_id=total.tree_id
    AND ((s.threshold>0 AND total.points>=s.threshold) OR (s.threshold<0 AND total.points<=s.threshold))
)
SELECT t.zh AS 技能系,c.points AS 点数,c.threshold AS 已达门槛,coalesce(c.zh,'未发动') AS 名称
FROM candidates c JOIN skill_tree t ON c.tree_id=t.id WHERE priority=1;

-- 3. 列出同名的男女防具，避免名称去重导致缺件。
SELECT series_id,part,zh,en,gender,style,slots FROM armor WHERE en='Gammoth Helm';

-- 4. 查询红兜剑士头盔的技能变化。
SELECT l.level AS 强化等级,t.zh AS 技能系,l.points AS 点数
FROM level_points l JOIN skill_tree t ON t.id=l.tree_id
WHERE l.part='head' AND l.series_id=617 AND l.level IN(1,6,14) ORDER BY l.level,t.id;

-- 5. 展开真·胧隐之魂的直接和嵌套效果，未向技能系添加点数。
WITH RECURSIVE granted(id) AS (
    SELECT id FROM skill WHERE tree_id=174
    UNION SELECT g.child FROM skill_grant g JOIN granted p ON p.id=g.parent
)
SELECT t.zh AS 技能系,s.zh AS 效果 FROM granted g JOIN skill s USING(id)
JOIN skill_tree t ON s.tree_id=t.id ORDER BY s.id;

-- 6. 痛击珠与会心珠各自占孔和扣点。
SELECT zh,slots,positive_name,positive_points,negative_name,negative_points
FROM jewel_catalog WHERE positive_tree IN(71,75) ORDER BY id;

-- 7. 查天之护石两个位置的痛击范围。未涉及两个技能的联合合法性。
SELECT a.zh,t.zh,r.first_min,r.first_max,r.second_min,r.second_max,a.max_slots
FROM talisman_range r JOIN talisman a ON a.id=r.talisman_id JOIN skill_tree t ON t.id=r.tree_id
WHERE r.talisman_id=10 AND r.tree_id=71;

-- 8. 武器的中文线名、显示等级、对应英文形态及孔数。
SELECT label_zh,form_en,slots,attack,affinity,aff_negative,aff_positive
FROM weapon_catalog WHERE type_id=14 AND weapon_id IN(1,114) ORDER BY weapon_id,level;

-- 9. 首先过滤推断进度或进度存在争议的部件。仍须另查任务和活动条件。
SELECT part,series_id,zh,gender,style,equip_hint,hub,village,requires_both
FROM armor_catalog WHERE progress_uncertain=0 AND series_id=1066;
