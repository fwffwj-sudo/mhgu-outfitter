# 猎装工坊 · MHGU 三语配装器

**[下载安卓离线版 APK](https://github.com/fwffwj-sudo/mhgu-outfitter/releases/download/v0.5.0-beta.5/MHGU-0.5.0-beta.5.apk)**　·　[安卓说明](android/README.md)　·　[手机和电脑网页版](https://fwffwj-sudo.github.io/mhgu-outfitter/)　·　[操作说明](web/README.md)　·　[性能报告](web/M04.md)　·　[第三方资料和署名](docs/THIRD_PARTY_NOTICES.txt)

**安卓介绍和下载**　[中文](https://fwffwj-sudo.github.io/mhgu-outfitter/download/) · [日本語](https://fwffwj-sudo.github.io/mhgu-outfitter/download/ja/) · [English](https://fwffwj-sudo.github.io/mhgu-outfitter/download/en/)

| 安卓下载页 · 中文 / 日本語 / English | 浏览器版 · M04 |
|:---:|:---:|
| <a href="https://fwffwj-sudo.github.io/mhgu-outfitter/download/"><img src="docs/download-qr.png" width="180" alt="扫码打开安卓介绍和下载页"></a> | <a href="https://fwffwj-sudo.github.io/mhgu-outfitter/"><img src="docs/qr.png" width="180" alt="扫码打开网页"></a> |

网页版和安卓 App 均支持简体中文、日本語和 English。点顶部翻译图标切换。已安装 Beta 1 至 4 的用户可以直接覆盖升级，无需卸载。安卓版支持首次启动离线使用，需 Android 8.0 或以上和较新的系统 WebView。[GitHub 测试发布页](https://github.com/fwffwj-sudo/mhgu-outfitter/releases/tag/v0.5.0-beta.5) 提供安装包和 SHA-256 校验文件。电脑也可下载 [MHGU配装器.html](MHGU配装器.html)，用能运行本地页面脚本的浏览器打开。

App、网页版和本地 HTML 各自保存配装、草稿和护石库。迁移时，在原来的版本点「导出备份」，再到目标版本点「恢复备份」选择 JSON。**恢复将覆盖目标端存档，卸载或换机前请先导出。** 不要把个人备份提交到公开仓库。

### Beta 5 · 开荒配装

- 选择洞悉 +3，切为必选，把最低等级调至 +1。先保证所有必选的下限，再依次提升必选、补充可选。最低与目标相同即严格必选。
- 「不插珠」保留七个部位的所有空孔。启用「按进度筛选」后，村庄、集会所可独立设为未推进或对应星级。留空技能也可按防御或余孔查找整套装备。
- 星级来自 [Athena GU](https://github.com/AthenaADP/MHGU-ASS/tree/ae7f125d1d381278d15908d7ce5b092076423918/Run/Data)。集会所 1–7 对应下位和上位，8 为 HR8，9–12 对应 G★1–4，13 为解禁。保留双线同时达成条件，排除活动标记和待核防具。普通防具按 Lv.1、二名按已知阶段起始等级，未核算强化素材、前置任务和库存。手动候选同步筛选，原存档不变。武器缺逐级星数，自动配装在进度模式下默认不带武器，可勾选自备武器。护石仍用个人库存。

### 自动配装

- [技能查询](https://fwffwj-sudo.github.io/mhgu-outfitter/#/skills) 支持按技能、别名或效果检索，显示发动门槛、当前点数、复合效果和相关来源。正面技能可以直接加入自动配装。
- [自动配装](https://fwffwj-sudo.github.io/mhgu-outfitter/#/auto) 逐项设置必选或可选。必选必须达到最低档位。可选按优先级尝试最高可用档位，例如洞悉 +3 → +2 → +1。结果会列明降档和未发动的技能。
- 点空孔默认打开紧凑网格，首批 36 颗。点击筛选栏的布局图标可切换回详细列表。

## 开发进度

| 版本 | 内容 |
|---|---|
| M01 | 中文装备库、技能门槛和多来源数据核对 |
| M02 至 M02.2 | 手动配装、护石管理、技能计算、独立页面和直接点孔装珠 |
| M03 至 M03.1 | 护石库全量配装、逐部位插珠、按防御或余孔排序、导回手动页 |
| M04 | 手机触控与横竖屏适配、大列表优化及性能回归。安卓实机测试待完成 |
| M05 Beta 2 | [安卓离线 App](android/README.md)，中日英三语，网页与安卓共用装备库、界面与搜索逻辑，接入系统文件选择器、返回键和屏幕安全区域。已通过 Android 15 模拟器测试，待真机试用 |
| M05 Beta 3 | 三语技能效果查询、按优先级自动配装、紧凑装饰珠网格 |
| M05 Beta 5 | 最低等级、无珠模式、双线星级筛选与阶段防御排名 |
| M05 Beta 4 | 必选与可选技能混合搜索、可选技能逐档回退、实际发动档位复核 |

[里程碑标签](https://github.com/fwffwj-sudo/mhgu-outfitter/tags) 按本地各版本归档恢复。标签保留当时的文件范围，不包含第三方原始下载缓存。当前源码和网站发布配置以 main 分支为准。

### 安卓试用建议

1. 在配装台点「＋」插珠，尝试替换、卸下和撤销，再查看技能点变化。
2. 到护石库录入一颗护石。在自动配装中选「弱点特效」和「超会心」，用指定护石搜索。也可以先选「不带护石」。
3. 按防御和余孔切换排序，翻页后导入手动配装，核对珠子和护石是否一致。
4. 保存一套配装，横竖屏切换后退出重开，再到「我的配装」检查存档。

### 构建与发布

仓库包含生成好的 SQLite 主库和 CSV。构建前端只需在 web 目录执行 `npm ci` 和 `npm run build`。构建会同时生成根目录的离线 HTML 和 GitHub Pages 使用的 `docs/index.html`。网站从 main 分支的 docs 目录发布。完整数据重建与自动化交叉校验还需先在仓库根目录执行 `python sources.py --restore`。

## M01 中文数据库

目标版本为 Switch《Monster Hunter Generations Ultimate》。当前范围为猎人配装所需的武器、防具、装饰珠、护石、技能与强化阶段。资料来自社区对照，未在 Switch 上逐件核验。日期 2026-12-27。

## 从哪里看

- [SQLite 主库](out/mhgu_zh.sqlite) 是后续程序的读取入口。数值、规则、别名、复核结论都在库中。
- [技能系](out/技能系.csv) 与 [发动技能](out/技能.csv) 配合看。后者每行对应一个带符号的发动门槛。[复合效果](out/复合效果.csv) 列出每个授予关系。
- [防具](out/防具.csv) 每行一件。配合 [防具技能](out/防具技能.csv) 和 [二名强化阶段](out/二名强化阶段.csv) 查看新增点数。胴倍单独在防具表标记。
- [武器](out/武器.csv) 按强化等级列出。[装饰珠](out/装饰珠.csv) 把正负技能放在同一行。[护石](out/护石.csv) 只展示至少有一个可用位置的范围。
- 片手剑 85 的「猫？拳」沿用来源 A 的全角问号。[日文原名](https://mhxx.kiranico.com/buki/4635a)也含这个标点。表中武器线名保持不变，[GU 实际形态](https://mhgu.kiranico.com/weapon/4635a)从 Lv.4 起改名 Catburglar，Lv.6 为 Catlike Tread。
- [核对统计](out/核对统计.json) 和 [差异记录](out/差异记录.csv) 说明合并、排除、修订与待复核项。审计行数包含已处理的差异。
- [技能规则](out/技能规则.csv) 与 [查询示例](queries.sql) 供接入时使用。CSV 均为带 BOM 的 UTF-8，可直接用 Excel 查看。

## 核对结果

| 数据 | 收录 | 核对方式 |
|---|---:|---|
| 防具 | 5,677 件 | A、B、E 按部位与游戏 ID 对上 5,637 件。E 另有 40 件女性同名部件，A 名称表及孔数均能对应，并与同名男款匹配数值。 |
| 防具强化 | 51,580 个等级 | 采用 E 的实际逐级防御，B 已收录的部件逐级相符。354 条 B 的最高等级标签与自身曲线不符，按曲线长度处理。 |
| 技能 | 205 系，326 条门槛 | 260 条正门槛、66 条负门槛。A、B、D、E 和 Kiranico 核对发动名与门槛，C 用日文技能系、带符号门槛、日文发动名核对。 |
| 复合效果 | 65 组、166 条直接授予关系 | B 和 D 逐项相同，E 能反查。另存北风、南风附带的寒冷无效与炎热无效，共 168 条。 |
| 珠子 | 242 种、424 条点数 | A 到 E 及 Kiranico 对齐孔数和点数。排除 20 条无有效关系的占位项，其中 9 条仍填有孔数。 |
| 护石 | 10 类、2,050 条技能范围、80 行孔数阈值 | A 与 B 对齐第一、第二技能上下限，再按四档对照 Kiranico。两端均为 0 表示该位置不可生成。范围与孔数上限不能单独证明任意组合都能获得。 |
| 武器 | 14 类、1,585 条线、10,877 个等级 | A/B 核对全部 10,911 条非零 ID 的等级孔数，排除 7 条占位线共 34 级。有效项再与 E 逐级对照名称、攻击、防御、孔数和属性。 |

**防具复核**。在 [Kiranico 按稀有度列出的防具](https://mhgu.kiranico.com/armor?rare=8) 第 1～11 档里，5,562 行可以用英文名、性别、稀有度、防御上下限、五耐性、孔位和技能点组成的唯一组合对应到主库，全部匹配。其余 115 件均是通用类，未计入这项网页比对。A 与 E 对性别一致，修正了 B 的 58 条差异。例子见巨兽的[男性款](https://mhgu.kiranico.com/armor/58096)和[女性款](https://mhgu.kiranico.com/armor/5b790)。两个 Zero Suit 头件用 B/E 稀有度与项目译名。对 D 中负号丢失的 [XX 角龙上衣](https://mhgu.kiranico.com/armor/579a0)及[射手款](https://mhgu.kiranico.com/armor/5b848)保留负耐性。

**双会心**。39 条武器会心值在 B/E 之间有差异。进一步对照[混沌黑蚀龙武器](https://mhgu.kiranico.com/monster/680d5)的 14 类、42 个等级，包括另 3 条单值恰好相同的轻弩记录。全部分为正负两栏，普通会心留空。来源逐行写在 weapon_level.aff_source。例见[大剑](https://mhgu.kiranico.com/weapon/4eb6a)与[片手剑](https://mhgu.kiranico.com/sword)。

## 技能的计算约定

1. 技能系是累计点数的对象，发动技能是达到门槛后的效果。同一技能系只选当前达到的最高正档或最深负档。攻击 +9 不发动，+10/+15/+20 分别触发小、中、大，−10、−15、−20 也各有一档。痛击 +10 发动弱点特效，匠 +15 发动锋利度等级 +2。各系具体档位以 [GU 技能表](https://mhgu.kiranico.com/skill) 和库内 skill 为准。
2. 武器、防具每一件和护石各自拥有 0～3 孔。同一颗珠只能装在同一件装备上，珠子的正点和负点同时计入。见 [GU 装饰珠](https://mhgu.kiranico.com/decorations)。
3. [胴系统倍加](https://mhgu.kiranico.com/skill/43d83) 属于独立标记。25 件装备带此标记。每件增加一份胴部及胴部装饰珠的正负点，两个标记合计三份。防御、耐性、孔数保持原值。A、D 用 1 表示，B、E 用 0 表示，库内统一用 armor.torso_up。
4. [螳螂套](https://mhgu.kiranico.com/armor/59bb6) 自带秘术 10、护石强化 8。按[社区结算实现](https://github.com/ArmoredRaven17/mhgu-set-builder/blob/2bd96c9301ba6fe8a15b2054a397f3e9c80cd5b8/docs/engine.js)先给已有非零总点的系加 2，再判定护石强化能否达标。护石本身和插在上面的珠子一起再计一份，秘术加点只计一次。痛击 +3 配护石上的一颗痛击珠【1】得到 10，珠子若装在头部则为 9。正负抵消恰好为零等极端顺序仍以社区模型为准。
5. 复合技能授予效果，不能把子技能的门槛重新当成装备点数。真打可给攻击力 UP【大】和锋利度等级 +1。无慈悲与独立洞悉 +3 并存时取有效高档。真·胧隐之魂还能通过心剑一体间接提供心眼和利刃。直接发动与展开后的效果分开记录。战斗中的条件触发、互斥和伤害公式不属于这次验收。
6. 二名防具按每件的实际强化等级提供点数。12 组旧二名的剑士与射手款在 Lv6 和 Lv14 增加普通魂与真魂点，6 组新增二名在 Lv1 和 Lv4 获得相应点数。查询 level_points 才是对应等级的点数，不能直接汇总 armor_point 全表。可对照 [Athena 分级表](https://github.com/AthenaADP/MHGU-ASS/blob/ae7f125d1d381278d15908d7ce5b092076423918/Run/Data/head.txt)、[红兜](https://mhgu.kiranico.com/armor/58300)和[青电主](https://mhgu.kiranico.com/armor/53496)。普通与真魂的共同效果不重复叠加。

## 数据边界与接入

- 防具用 part 与 series_id 联合定位，武器用 type_id、weapon_id 与显示等级定位。中文名、英文名都不能当唯一键。技能树 203 是标记，没有普通发动档位。skill_alias 的 threshold 为 0 时指向技能系。
- 中文来自社区词表与项目修订。此前 42 条缺失的发动名通过日文三项对应补齐，区分了同被标成“轻业师”的轻业师和舞斗家。中文效果说明用于查阅，复合技能说明按核对后的关系生成。C 的 2,174 个水耐性空值没有进入防具计算。武器按中文武器线名和等级定位，各阶段的实际形态名保留英文，未宣称全形态官方汉化。
- 集会所进度码沿用 Athena 的值，99 转为空值，保留需同时满足村与集会所条件的标志。此前缺少进度的 39 项已补入候选提示。共 52 件标记为进度待核，包括 40 件按属性匹配、10 件按同配方同名款推断、2 件其余的原进度冲突。严格筛选可用 armor_catalog.progress_uncertain=0。其他进度仍是社区参考，不能保证所有前置任务、活动或素材都可获得。
- style 为 GU 防具原分类，equip_hint 为 Athena 对穿戴限制的提示，尤其要分开处理头部。event_hint 是社区按排序推算的活动标记。珠子进度同样为参考。武器附加参数 details 不是已验证的伤害模型。
- [护石范围表](https://mhgu.kiranico.com/charms)中的位置约束已核对。当前数据库不推断掉率，也不判定整颗护石的生成合法性。未做实机遍历或游戏存档读写。
- 五份来源存在共用上游，尤其 B 和 E 的防具资料。比对通过表示这些字段一致。非官方玩家工具，资料、翻译及代码的使用条件各自独立，详见[来源与署名](docs/THIRD_PARTY_NOTICES.txt)。

## 来源与复现

| 代号 | 固定版本与用途 |
|---|---|
| A | [中英资料 CSV](https://github.com/AlexQFMM2/mhgu-xx-se/tree/f3cbf7f6c41c01b020922fbb9569d2137572034f/data/cn) 提供名称、游戏 ID、孔数、护石限制和属性。 |
| B | [MHGU Set Builder](https://github.com/ArmoredRaven17/mhgu-set-builder/tree/2bd96c9301ba6fe8a15b2054a397f3e9c80cd5b8/docs/data) 提供配装表、复合关系和武器分级。 |
| C | [中文配装表](https://github.com/xinranhe/MHGU/tree/94895e5a4b0e4d07f42b1244bc0c200aab37402b/data) 提供中日文译名、别名和说明。 |
| D | [Athena GU](https://github.com/AthenaADP/MHGU-ASS/tree/ae7f125d1d381278d15908d7ce5b092076423918/Run/Data) 提供日英对照、二名各阶段、进度和复合关系。 |
| E | [MHGU LookUp](https://github.com/ArmoredRaven17/MHGU-LookUp/tree/c8717077a93e8a6a8b540067b77ebaa3980692bc/public/data) 提供 GU 逐级武器、防具、性别和技能数据。 |

构建依赖 Python 3.10 以上及 SQLite 3.38 以上，无需第三方包。在此目录运行以下命令可还原并校验 85 份上游文件、重建主库和检查样本。重建通过后会替换 out 内同名产物，手工修订应放在源码或数据修订文件中。

```powershell
python sources.py --restore
python build.py
python test_m01.py
```

源文件散列按 UTF-8 原字节与 LF 换行、末尾一个换行计算。缺少原始缓存时可执行 `python sources.py --restore`，只补齐缺失文件并核对固定散列。网页比对使用本地数值快照，离线复跑不代表重新抓取。data/kiranico.json 含技能系、发动 ID 与门槛、珠子和分档护石数值。data/kiranico-armor.json 每行为系列 ID、部位、稀有度、性别、防御上下限、火水雷冰龙耐性、孔数与技能点对。data/chaotic.csv 保存双会心逐武器来源。

测试覆盖所有技能系的 −30 至 +30 共 12,505 个输入、全部 36 套二名防具的 420 个套装等级组合、六组螳螂套算例、胴倍、负点、复合嵌套、珠孔、占位排除、CSV 导出、异常数据拦截和同环境重建一致性。skill_check.py 只用于校验这些配装数据和示例。
