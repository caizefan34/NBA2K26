# 数据来源与素材清单

## 项目、场馆与音效

- 王朝经营模块基于 [caizefan34/NBA2K26 的 f71c43b](https://github.com/caizefan34/NBA2K26/tree/f71c43b3a5e5e0ec65c5e823f46d89d214101ed5)。沿用项目的数据、存档、赛程、解说和界面入口并作修改。
- Courtline 标记、队色球衣、场地纹理、训练馆、球架、电子屏、比赛镜头、输入和动作逻辑由本项目生成。队名、简称与球员信息用于标识。未包含 NBA 2K 的球员模型、面部扫描、球衣、贴图、动作文件、音频或游戏代码。运行时不读取 Steam 游戏目录。
- 首页的篮球、奖杯、球衣、篮筐、场馆与笔刷图案由 `scripts/art/` 与 `scripts/promo.mjs` 用 Canvas 绘制，随包提供 `assets/arena/` 中的 WebP 成图。30 个队徽的图形路径见 `src/crest.js`。场地、市名、看台、球网、裁判服与球鞋由本地代码绘制。
- `src/sound.js` 使用 Web Audio 在本机合成球场环境、运球、哨声和碰撞声。没有采样音乐、配乐或电视解说录音。

## 球员记录

数据集为 `rosters.js`，由 `scripts/roster.py` 保存，名单响应的 UTC 日期为 2026-12-26。静态快照不会在开局时重新抓取。名单变化时，外部网页可能显示其他日期的数据。

| 内容 | 来源和处理 |
| --- | --- |
| 30 队球员及主教练 | [ESPN 球队目录](https://www.espn.com/nba/teams) 及各队公开数据接口，例如 [金州勇士名单](https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/gs/roster)。529 条去重 ID。姓名、位置、号码、年龄、身高、部分年薪来自快照。身高换算为厘米，薪金单位为百万美元 |
| 场均数据 | [ESPN 球员统计](https://www.espn.com/nba/stats/player) 及 [2026–27 常规赛球员数据接口](https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/statistics/byathlete?region=us&lang=en&contentorigin=espn&isqualified=false&limit=650&season=2027&seasontype=2)。497 条记录含当季数据。其余不补写实测统计 |
| 静态球员照 | 可选联网上屏，由 `src/league.js` 按 ESPN 球员 ID 请求 `a.espncdn.com`，例如 [静态照片样例](https://a.espncdn.com/i/headshots/nba/players/full/3975.png)。游戏包没有照片文件。关闭这一设置后使用本地缩写和图案。对缺图和断网作降级处理。照片不会贴到 3D 人物上 |
| 薪金与规则 | 312 条名单记录提供当季年薪，其余经营用工资按能力估算。薪资帽、奢侈税线和两档围裙线参考 [NBA 2026–27 赛季公告](https://www.nba.com/news/2026-27-salary-cap)。经营模块对规则作了简化 |
| 候选人 | 从 [Tankathon 2027 Big Board](https://www.tankathon.com/big-board) 取 60 人分三组。进入游戏的年份和评分是玩法设定。自由球员池的 20 个名字从上赛季名单中筛选，与当前快照和候选人去重，不表示这些人现实中的合同或签约资格 |

中文显示名与搜索别名见 `src/names.js`、`src/league.js`。部分中文名为音译。能力值按场均得分、助攻、篮板、抢断、盖帽与出场时间推算，取整后限制在 60 至 99。两季均有数据时，当季权重为 `min(出场数 / 16, 0.7)`。模型、模拟伤病、首发推荐、士气、球员合同年限、赛程和交易结果均属于游戏设定。

如需重建数据，在仓库根目录运行 `python scripts/roster.py <缓存目录>`。依赖 Python 3.10 以上、curl 和 beautifulsoup4。`--refresh` 会重新请求外部来源，运行前请保留旧快照。接口与选秀榜可能变动。更新时应复核赛季、重复 ID、中文名、缺失值和相应测试。原始响应缓存不进入发行目录。

## 造型与依赖

- 3D 造型使用 [MakeHuman 通用网格与形态数据](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data)。上游 [许可说明 C 节](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.md) 与 [随附 CC0 文本](licenses/makehuman-CC0.md) 说明图形数据的许可。未包含 MakeHuman 应用源码。
- `src/sculpts.bin`、`src/arms.bin`、`src/legs.bin` 存储裁剪并处理后的 12 组面部基形、上肢和腿部几何及权重。每个造型按球队和位置的固定种子组合五官、轮廓、发型、体型、护具和配色。骨骼、衣裤、发型和姿态在运行时生成。
- `src/expressions.bin` 用同一套 CC0 网格的眼睑、眉眼、口鼻等相对位移组合了眨眼、发力、呼吸与庆祝四组表情。`scripts/neck.py` 统一头部与躯干的边界，`scripts/skin_uv.py` 写入 `src/head-uv.bin`、`src/arms-uv.bin` 和 `src/legs-uv.bin`。这些数据只描述游戏中的独立人物，和实名档案没有身份关联。
- `src/maps/` 的材质取自 Mindfront 在 [MakeHuman 社区 skins02 素材包](https://static.makehumancommunity.org/assets/assetpacks/skins02.html) 中以 CC0 提供的 `mindfront_aksel_skin` 和 `mindfront_skin_male_african_middleage`。从两套基础色与法线图中保留头部、手臂和腿部网格需要的区域，生成 4 张 WebP。运行时按角色肤色调节明暗与凹凸度。程序不联网获取模型、动作或材质。
- 可选重建步骤为分别运行 `python scripts/faces.py <makehuman/data>`、`python scripts/upper.py <makehuman/data>`、`python scripts/legs.py <makehuman/data>`。使用上面指定的提交与 numpy、trimesh、scipy、embreex。其中 `faces.py` 同时写入表情文件。日常编译直接读取仓库中的二进制数据。
- 如需重建皮肤材质，先运行 `npm ci`，准备 Python 和 Chrome 或 Edge，保留上述三份 UV 文件。使用 [skins02_cc0.zip](https://files.makehumancommunity.org/asset_packs/skins02/skins02_cc0.zip) 运行 `node scripts/surfaces.mjs <skins02_cc0.zip 的本地路径>`。脚本校验该压缩包 SHA-256 为 `1613f1ef3afca53094511d26620ed7cf1d2dedc29ed3d384d60bdebe250698ae`。如源文件有更新，先复核许可、目录结构和网格映射。
- Three.js 与 Reflector 组件采用 [MIT 许可](licenses/three.txt)。[Anton](licenses/anton.txt) 和 [Barlow Condensed](licenses/barlow-condensed.txt) 的拉丁字体文件来自 Fontsource，许可文本随包提供。中文使用系统字体。
- Windows 包使用 [Microsoft.Web.WebView2 1.0.3537.50](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3537.50)。随桌面资源解包的 `site/licenses` 目录包含 SDK 的 LICENSE 和 NOTICE。系统 WebView2 运行时单独安装。
- 源码仓库中的 esbuild、playwright-core 和 Python 辅助工具用于构建或测试。JavaScript 依赖版本锁定在 `package-lock.json`。未打包安装目录、浏览器用户数据与测试存档。