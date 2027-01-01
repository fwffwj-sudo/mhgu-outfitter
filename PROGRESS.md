# 开荒进度数据 · Beta 6

## 使用和范围

配装台与自动配装共用同一组进度。星数指已开放的任务，默认能重复狩猎、采集和刷取报酬，不检查玩家背包、掉率、钱、实际完成记录、联机蹭任务或领取补给。以收录信息推算的可达等级可能偏高或偏低。

- [武器进度](out/武器进度.csv) 共 10,877 级。9,359 级找到至少一条参考路线，1,518 级仍待核。逐级比较直接生产及从前序武器强化，较高等级的直接生产不要求造出所有低级形态。15 个锈蚀、风化起点按鉴定机会估算。掉落有随机性。
- [防具强化进度](out/防具强化进度.csv) 共 5,677 件、51,580 级。默认能给出非空进度的有 34,702 级。开启生产来源待核选项后为 42,360 级。剩余记录包括活动、条件不明、无强化记录、缺少上级素材等情况。1,727 件生产配方缺来源或缺配方。75 个系列按异性同配方、同防御曲线、同技能和耐性的唯一配对补强，5 个系列无法配对，未猜测中间强化等级。
- [任务前置](out/任务前置.csv) 以 1,468 个任务为基础，收录 250 条明确的前置关系。原 55 条加上五份 Wiki 列表匹配的 218 条，重合 23 条，新增 195 条，其中跨线关系 40 条。剔除含任选条件或任务名不唯一的新增关系。仅这部分有明确前置图。许可任务还按同系列连续编号与 HR 限制估算。未覆盖所有 NPC 委托、特殊许可首解、贡献度、交易、票券和隐藏任务。部分中文界面使用英文任务名。
- 村★1–10，集★1–7，HR8，G★1–4，解禁。HR13 以上不再细分。部分高级村任务保守要求对应集会所进度。排除活动、训练及斗技大会作为常规来源。装饰珠仍用 Athena 门槛，护石按已有库存。

## 数据核对

使用 [MHGU-LookUp](https://github.com/ArmoredRaven17/MHGU-LookUp/tree/c8717077a93e8a6a8b540067b77ebaa3980692bc/public/data)、[MHGUDB-iOS](https://github.com/JoeLago/MHGUDB-iOS/tree/a91a02bc076883df671c2a4fff3ac53be7d710a8)、[Athena GU](https://github.com/AthenaADP/MHGU-ASS/tree/ae7f125d1d381278d15908d7ce5b092076423918/Run/Data) 与 [中文物品表](https://github.com/AlexQFMM2/mhgu-xx-se/blob/f3cbf7f6c41c01b020922fbb9569d2137572034f/data/cn/items.csv)。这些社区项目可能共享上游，数量表示记录对照，不等同于逐件实机确认。

- 对照 10,877 个武器前序关系、11,236 条生产或强化配方、2,624 个物品及 28,450 组任务报酬的任务、素材和数量。防具的逐级强化配方主要来自 LookUp，iOS 库没有对应的逐级强化表。
- 730 个防具生产记录的附加槽位疑将素材类别编号解释为普通物品。对常规配方一致、额外槽位可映射到有效素材组的记录改用类别点数，保留 audit.category_repair 明细。这是按结构推断的批量修正。例为奇怪龙 R 头盔的 8 点素材，Athena 有类别标记。剔除产出的边角料，保留实际使用的千刃龙素材。
- 对低阶采集数据中混入的上位矿石，保守排除只有固定采集记录的下位节点。村★6 和 ★10 的高级任务另加限制。阁螳螂最终紧急任务的素材按解禁后使用。缺失素材不会绕过前序强化。参考 [Kiranico 阁螳螂](https://mhgu.kiranico.com/quest/adea6)、[皮制防具](https://mhgu.kiranico.com/armor/454d5)、[圆盘石](https://mhgu.kiranico.com/item/5a030)、[上铠玉](https://mhgu.kiranico.com/item/5364a)。
- 任务名与显式完成条件对照 Monster Hunter Wiki 的 [村下位](https://monsterhunterwiki.org/wiki/MHGU/Quests/Low_Rank_Village_Quests)、[村上位](https://monsterhunterwiki.org/wiki/MHGU/Quests/High_Rank_Village_Quests)、[集下位](https://monsterhunterwiki.org/wiki/MHGU/Quests/Low_Rank_Hub_Quests)、[集上位](https://monsterhunterwiki.org/wiki/MHGU/Quests/High_Rank_Hub_Quests)、[G 位](https://monsterhunterwiki.org/wiki/MHGU/Quests/G_Rank_Hub_Quests)。只保留可映射的编号关系。

## 重建

使用仓库现有 out/mhgu_zh.sqlite 或先按 M01 流程生成。运行 python sources.py --restore，python progress.py --restore，python test_m01.py 和 python test_progress.py。在 web 目录运行 npm test 与 npm run build，再运行 node tests/stage-ui.mjs。进度库绑定基础库 SHA-256，基础库改动后须重建进度库。

[progress.sqlite](out/progress.sqlite) 内的 gates 是最小条件对的 JSON 数组。每项的低四位为集会所码，高位为村星数，两者须同时满足，数组内各项任选。空数组代表不推荐。armor.gates 按等级嵌套一层。forge、improve 和 upgrades.costs 各级以编号和数量交替存储，points 记录每份可折算点数。source 存放可用来源，prerequisite.evidence 记录前置关系出处，audit 存放修正和待核项。
