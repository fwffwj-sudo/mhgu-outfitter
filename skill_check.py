"""M01 reference checks for skill points and granted effects, not an equipment optimizer."""
from collections import Counter, defaultdict
from dataclasses import dataclass


@dataclass
class Result:
    points: dict       # skill-tree ID -> signed total
    active: dict       # skill-tree ID -> actual threshold reached directly
    effects: dict      # including effects granted by compound skills
    free: dict         # independent spaces per equipment part


class SkillCheck:
    def __init__(self, db):
        self.db = db
        self.steps = defaultdict(list)
        self.links = defaultdict(set)
        for tree, threshold in db.execute('SELECT tree_id,threshold FROM skill ORDER BY abs(threshold)'):
            self.steps[tree].append(threshold)
        for pt, pp, ct, cp in db.execute("""
                SELECT a.tree_id,a.threshold,b.tree_id,b.threshold
                FROM skill_grant g JOIN skill a ON g.parent=a.id JOIN skill b ON g.child=b.id"""):
            self.links[pt,pp].add((ct,cp))
        self.rules = {k:(t,v) for k,t,v in db.execute('SELECT code,tree_id,param FROM skill_rule')}

    def threshold(self, tree, total):
        for edge in reversed(self.steps[tree]):
            if (total >= edge > 0) or (total <= edge < 0):
                return edge
        return None

    def settle(self, regular, talisman=None):
        # Torso copies have already been applied at this point.
        talisman = talisman or {}
        points = Counter(regular)
        points.update(talisman)
        secret, add = self.rules['secret']
        double, multiplier = self.rules['double']
        if self.threshold(secret,points[secret]):
            for t in points:
                if points[t] != 0:
                    points[t] += add
        if self.threshold(double,points[double]):
            for t,p in talisman.items():
                points[t] += p * (multiplier-1)
        active = {t:q for t,p in points.items() if (q:=self.threshold(t,p)) is not None}
        effects = active.copy()
        # The children describe effects. Never add their thresholds back into the point ledger.
        pending = list(active.items())
        seen = set()
        while pending:
            src = pending.pop()
            if src in seen:
                continue
            seen.add(src)
            for t,p in self.links.get(src,()):
                if p > effects.get(t,0):
                    effects[t] = p
                    pending.append((t,p))
        return dict(points),active,effects

    def evaluate(self, pieces, *, weapon_slots=0, talisman=None, talisman_slots=0, jewels=None):
        """Use {part: (series ID, displayed level)}, {tree ID: points}, {part: [jewel ID]}.

        Synthetic charm points are allowed here to test boundaries. Acquisition, gender,
        weapon compatibility and charm generation legality are separate from this check.
        """
        jewels = jewels or {}
        free = {'weapon':weapon_slots,'talisman':talisman_slots}
        if not all(isinstance(n,int) and 0<=n<=3 for n in free.values()):
            raise ValueError('非法孔数')
        values = defaultdict(Counter)
        values['talisman'].update(talisman or {})
        mult = 1
        for part,(i,lv) in pieces.items():
            row = self.db.execute("""SELECT slots,torso_up FROM armor JOIN armor_level
                USING(part,series_id) WHERE part=? AND series_id=? AND level=?""",(part,i,lv)).fetchone()
            if not row:
                raise ValueError(f'无此防具或等级 {part} {i} Lv{lv}')
            free[part] = row[0]
            mult += row[1]
            values[part].update(dict(self.db.execute("""SELECT tree_id,points FROM level_points
                WHERE part=? AND series_id=? AND level=?""",(part,i,lv))))
        for part,ids in jewels.items():
            for jewel in ids:
                row = self.db.execute('SELECT slots FROM jewel WHERE id=?',(jewel,)).fetchone()
                if not row or part not in free or free[part]<row[0]:
                    raise ValueError(f'无效珠位 {part} {jewel}')
                free[part] -= row[0]
                values[part].update(dict(self.db.execute(
                    'SELECT tree_id,points FROM jewel_point WHERE jewel_id=?',(jewel,))))
        regular = Counter()
        for part,part_points in values.items():
            if part!='talisman':
                for t,p in part_points.items():
                    regular[t] += p*(mult if part=='chest' else 1)
        return Result(*self.settle(regular,values['talisman']),free)
