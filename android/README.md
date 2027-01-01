# 猎装工坊 · Android 0.5.0 Beta 6

[直接下载 APK](https://github.com/fwffwj-sudo/mhgu-outfitter/releases/download/v0.5.0-beta.6/MHGU-0.5.0-beta.6.apk)　·　[发布页和 SHA-256](https://github.com/fwffwj-sudo/mhgu-outfitter/releases/tag/v0.5.0-beta.6)　·　[配装操作说明](../web/README.md)　·　[资料与授权说明](../docs/THIRD_PARTY_NOTICES.txt)

<a href="https://github.com/fwffwj-sudo/mhgu-outfitter/releases/download/v0.5.0-beta.6/MHGU-0.5.0-beta.6.apk"><img src="install.png" width="192" alt="扫码下载安卓测试版"></a>

## 语言

Beta 6 提供简体中文、日本語和 English。初次启动时匹配系统语言，其他语言默认使用中文。点顶栏翻译图标即可更改语言。切换时会重新加载页面，已存配装、护石和草稿保持不变。切换前请保存正在编辑的记录，未完成的搜索需要重跑。Beta 1 至 5 可直接覆盖安装，建议升级前先导出一份备份。

[中文介绍](https://fwffwj-sudo.github.io/mhgu-outfitter/download/) · [日本語](https://fwffwj-sudo.github.io/mhgu-outfitter/download/ja/) · [English](https://fwffwj-sudo.github.io/mhgu-outfitter/download/en/)

## 安装与存档

1. 用安卓手机浏览器下载 APK，打开文件并按系统提示安装「猎装工坊」。最低系统版本为 Android 8.0。配装计算需要较新的 Android System WebView。若出现启动提示，先检查系统 WebView 是否已启用并更新。
2. 首次启动即可断网使用。底栏分为配装台、自动配装、护石库、我的配装、技能查询、规则说明。点空孔就能在装备下方选珠，系统返回键可收起候选或回到上一页。
3. 要带入原始存档，在原网页或本地 HTML 点「导出备份」，把 JSON 传到手机，在 App 右上角点「恢复备份」。核对护石及配装数量，确认后会覆盖 App 当前护石、配装和草稿。反向迁移也用这两个按钮。
4. 只想追加护石时，到护石库点「批量导入」，粘贴或读取 UTF-8 的 CSV、TSV、TXT，检查预览后点「合并到护石库」。
5. 存档仅在本应用内自动保存。升级请使用同一签名的后续 APK 覆盖安装，换机、卸载和清除应用数据前先把备份导出到独立位置。未完成的自动搜索在应用进程退出后需要重新开始。

| 紧凑珠子网格 | 技能效果 | 优先级搜索 |
|:---:|:---:|:---:|
| <img src="../docs/download/jewel.png" width="245" alt="配装台点孔选珠"> | <img src="../docs/download/skills.png" width="245" alt="技能效果与目标"> | <img src="screens/priority.png" width="245" alt="达成与缺少的技能"> |

## 离线实现

- 前端使用 [web](../web/) 的 Android 构建模式，复用中文数据库导出、Vue 页面、计算器、搜索 Worker 和 v2 存档格式。页面、脚本、样式与运行用数据都打入 APK，安装和启动不依赖 GitHub Pages。
- [MainActivity](src/main/java/io/github/fwffwj_sudo/mhgu/MainActivity.java) 在系统 WebView 内只响应固定本地来源的入口及静态资源，禁止网络请求、外部导航和直接文件访问。清单没有申请联网、相机或存储权限。
- 系统文件选择器只处理用户指定的文档。导入使用网页端统一校验。导出通过限制来源的消息端口把 JSON 交给 Android 文件保存器。备份上限为 8 MB。
- 应用 ID 为 `io.github.fwffwj_sudo.mhgu`，本版 versionCode 为 5006，目标 API 35。签名证书 SHA-256 为 `73973ade37c9b72cb99e83979182627d82cf9bd5e227e8c634106e8bc3e196f2`。

## 从源码构建

使用 Python 3.10+、Node.js 22.13+ 或 24、JDK 17 或 21、Android SDK Platform 35 和 Build-Tools 35.0.0。设置 `JAVA_HOME` 和 `ANDROID_HOME` 后在仓库根目录执行以下命令。

```sh
npm --prefix web ci
python android/build_apk.py
```

脚本读取仓库提供的 SQLite，执行类型检查、Vite 构建、aapt2、javac、D8、zipalign 和 apksigner，并校验签名及包内文件。安装好依赖后可离线构建。输出位于 `android/build/outputs/`。只调试原生代码时可用 `--reuse-page` 复用上次安卓前端，不会改动网页发布目录。

第一次构建会在仓库外生成本机签名材料。Windows 默认使用 `%LOCALAPPDATA%\MHGU-Outfitter\signing`，其他平台默认使用 `~/.local/share/MHGU-Outfitter/signing`。也可用 `MHGU_SIGN_DIR` 指定私有目录。妥善离线备份该目录，不要上传。自行生成的签名无法覆盖安装公开测试包。

## 多语言资料

装备与技能按原始 ID 查询，显示名称独立于计算数据和存档。武器强化名由 [Kiranico MHGU](https://mhgu.kiranico.com/greatsword) 和 [Kiranico MHXX](https://mhxx.kiranico.com/dai) 的 14 类武器表按同一武器链接编号和强化等级配对，校验 10,877 个等级记录。仅保留 GU 存在的条目。技能说明使用已锁定的 [C 来源](https://github.com/xinranhe/MHGU/tree/94895e5a4b0e4d07f42b1244bc0c200aab37402b/data/)，按日文技能系与点数匹配 326 条发动技能。防具中 Zero Suit Wig 和 Zero Suit Toupee 没有确定的日文名，日文界面保留英文。自定义配装名称保持原文。

[补充资料](../data/game_text.json) 随仓库分发，正常构建无需联网。[重建脚本](../localize_data.py) 使用已还原的来源 C 和上述两站的表格，原页面只留在本地构建缓存。

## Beta 6 开荒配装

[强化与素材界面](screens/craft.png) · [核对记录](../PROGRESS.md)

按村与集会所进度分别计算武器等级和防具强化上限，展开每个部位的「强化与素材」查看详情。已在 Android 15 模拟器飞行模式测试覆盖安装和开荒搜索。

## Beta 5 历史测试

[中文手机布局](screens/stage-zh.png) · [Android 15 模拟器降档结果](screens/minimum.png)

飞行模式，不带武器、护石或珠子，洞悉最低 +1、目标 +3。集会所 ★1 配村庄 ★1 得到 57 套洞悉 +2，村庄 ★5 得到 1,606 套洞悉 +3。按社区进度和阶段初始防御计算，未校验素材及前置任务。

目标默认可选。点技能左侧标签设为必选，设定最低等级，达到下限后尽量提升至目标等级。可选技能从上到下先后尝试，每项从目标档位依次向下尝试同系正面档位，无法发动才跳过。结果显示每项降档和未满足目标，导入时按实际发动效果复核。更换同系技能的档位时保留必选状态。

核心回归遍历 38,296 套候选和 164 种必选、可选设置，并测试单技能降档、螳螂套、复合技能、混合优先级和必选冲突。

## Beta 3 验证

- 从 Beta 2 覆盖安装，Android 15 模拟器飞行模式下检查中、日、英三个版本，已存配装和护石保留。尚未在实体机上验证。
- 默认按技能优先级匹配，锁定、排除、武器和护石范围不会自动放宽。确实不能发动任何目标技能时会说明原因并提示修改条件。完整规则见[使用说明](../web/README.md)。
- 390 × 844 的触屏回归中，相同部位的详细列表同屏完整显示 6 颗，紧凑网格 16 颗。每次展开首批显示 36 颗，实际同屏数量随尺寸、语言和字长变化。

- 在示例三孔太刀、不带护石时，依次选择弱点特效、超会心、洞悉+3、锋利度等级+2、利刃、挑战者+2。模拟器实际命中 3 套，均保留第 1、2、3、5 项，最高防御 738。导入配装台后仍发动 4 项。
- 共用核心对照 38,296 套候选和 38 组条件，逐项比对严格匹配、优先级匹配、余孔和三种排序。6 个页面覆盖 11 种中文触屏尺寸和英日文各 14 种尺寸。

## 以往验证

- Beta 2 在 Android 15 模拟器中验证覆盖安装、飞行模式切换中日英、重启保留日语偏好和恢复旧存档。日语下导出的 JSON 与升级前的测试数据逐项一致。
- 浏览器执行英语与日语各 5 页 × 14 种尺寸的离线检查，验证护石导入、技能检索、自动搜索和配装转入。

- Android 15 模拟器，WebView 124，飞行模式。检查首次启动、选珠与返回键、JSON 导入与导出、CSV 追加护石、自动搜索、余孔排序、导入手动页、横竖屏和强制停止后重开。覆盖安装使用了同一签名。
- 以测试存档的两颗护石搜索「弱点特效＋超会心」，全量完成后按防御排序首套防御 952，按余孔排序首套留 12 孔。结果会随武器、护石和限制条件而变化。
- 用浏览器版恢复 App 存档，重开再导出，比较 4 颗护石、2 套配装和草稿的所有 JSON 字段。再将该文件恢复到清空测试数据的 App，重开核对。
- 共用逻辑通过 1,985 组独立计算对照、20,296 套穷举比对及 144 颗护石用例。浏览器执行五个页面和 11 种尺寸共 55 项布局检查。实体机、早期安卓版本及厂商定制系统仍待测试。
