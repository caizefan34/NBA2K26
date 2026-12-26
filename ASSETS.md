# 数据来源与素材清单

## 项目、场馆与音效

- 王朝经营模块基于 [caizefan34/NBA2K26 的 f71c43b](https://github.com/caizefan34/NBA2K26/tree/f71c43b3a5e5e0ec65c5e823f46d89d214101ed5)。沿用项目的数据、存档、赛程、解说和界面入口并作修改。
- Courtline 标记、队色球衣、场地纹理、训练馆、球架、电子屏、比赛镜头、输入和动作逻辑由本项目生成。队名、简称与球员信息用于标识。未包含 NBA 2K 的球员模型、面部扫描、球衣、贴图、动作文件、音频或游戏代码。运行时不读取 Steam 游戏目录。
- 首页的篮球、奖杯、球衣、篮筐、场馆与笔刷图案由 `scripts/art/` 与 `scripts/promo.mjs` 用 Canvas 绘制，随包提供 `assets/arena/` 中的 WebP 成图。队徽的离线载入和解码失败时的备用图形见 `src/crest.js`。场地、市名、看台、球网、裁判服与球鞋由本地代码绘制。
- `src/sound.js` 使用 Web Audio 在本机合成球场环境、运球、哨声和碰撞声。没有采样音乐、配乐或电视解说录音。

## 2026–27 主场与球队标志

- **主标志**　[NBA 球队目录](https://www.nba.com/teams) 和联盟官网使用的 [NBA CDN](https://cdn.nba.com/logos/nba/1610612744/primary/L/logo.svg)。`src/emblems/` 内为 30 个球队 SVG 与一个联盟 SVG，文件来源和 SHA-256 见 [逐队清单](src/emblems/sources.json)。构建时校验原文件并内嵌图像，比赛、球馆巡礼和图鉴无须联网取队徽。标志、队名、场馆及赞助品牌归各自权利人，本项目未取得官方授权或商业使用许可。
- **球场平面**　逐队对照 [NBA LockerVision](https://lockervision.nba.com/) 的 2026–27 常规主场图。清单每队的 `floorReference` 指向 NBA 场地图，例如 [勇士](https://appimages.nba.com/p/tr:n-slnfre/2026/Courts/Golden%20State%20Warriors/GSW_CT_1.jpg)、[湖人](https://appimages.nba.com/p/tr:n-slnfre/2026/Courts/Los%20Angeles%20Lakers/LAL_CT_1.jpg)。参考图不随包分发。程序从 `src/venues.js` 读取配色与构图，用 `src/parquet.js`、`src/hardwood.js`、`src/lettering.js`、`src/court-details.js` 绘制。图鉴的平面与 3D 实景均来自游戏。
- **尺寸与判分**　[NBA 规则第 1 条](https://official.nba.com/rule-no-1-court-dimensions-equipment/) 和 [第 5 条](https://official.nba.com/rule-no-5-scoring-and-timing/)。`src/court.js` 中场地长宽 94 × 50 英尺，直线三分区距边线 3 英尺，三分弧半径 23 英尺 9 英寸。绘制两英寸白线时把笔画中线内收一英寸。出手图与三分判定使用同一规则边界。模拟只取出手时角色的地面坐标。
- **计时器**　参考 [NBA 比赛时间规则](https://official.nba.com/rule-no-5-scoring-and-timing/)、[进攻时间规则](https://official.nba.com/rule-no-7-24-second-clock/) 和 [联盟公布的计时设备资料](https://pr.nba.com/tissot-nba-partnership-expansion/)。`src/timeboard.js` 决定比赛时间与进攻时间需要显示的精度，`src/baskets.js` 生成分段数字、篮板镜头、双面钟和支架。取整用于显示，物理模拟按原有固定时间步进。
- **馆名与装饰**　参考 [联盟球馆目录](https://www.nba.com/news/all-30-nba-arenas-by-team)、[76 人主场更名公告](https://www.nba.com/sixers/news/home-of-76ers-to-have-new-name-xfinity-mobile-arena)、[冠军队史](https://www.nba.com/news/most-championships-nba-history)、[凯尔特人 6 号纪念图案](https://www.nba.com/news/boston-celtics-add-no-6-to-home-court-in-celebration-of-bill-russell)、[纽约球馆结构资料](https://www.severud.com/icons/madison-square-garden/) 和 [快船场馆资料](https://www.nba.com/gamenotes/clippers.pdf#page=3)。年份按现存球队沿革统计，1948 年已解散的巴尔的摩子弹队不计入华盛顿。场馆使用共享结构、独立装饰与按画质调整的座位数。旗帜取部分年份，灯光亮度为游戏美术参数。
- **球衣**　参考 LockerVision 所示 [金州](https://lockervision.nba.com/game-outfit/golden-state-warriors?gameid=0022600101)、[洛杉矶](https://lockervision.nba.com/game-outfit/los-angeles-lakers?gameid=0022600380)、[芝加哥](https://lockervision.nba.com/game-outfit/chicago-bulls?gameid=0022600443)、[波特兰](https://lockervision.nba.com/game-outfit/portland-trail-blazers?gameid=0022600413)、[奥兰多](https://lockervision.nba.com/game-outfit/orlando-magic?gameid=0022600096) 等队的配色和图案。`src/club-kit.js`、`src/jersey.js` 用本地绘图生成衣料、文字、条纹和号码。主客配色以游戏中易于区分为准，3D 实战用 1 至 10 号区分首发与替补，战术棋保留真实球员的号码。未接入真实赛程的逐场换装。

- **背名与号码**　档案和战术棋按 NBA 名单的拼法保留重音、复姓及后缀。姓名顺序参考[杨瀚森亮相](https://www.ttplus.cn/publish/app/data/2025/06/28/560960/os_news.html)，重音参考[湖人商店的东契奇球衣](https://lakersstore.com/collections/nike/products/doncic-association-edition-authentic-jersey)。未逐件核验 526 人每一款实物球衣的排印。`src/garment.js`、`src/display-kit.js` 用前后裁片、滚边和折痕生成独立球衣物件。3D 实战使用 `src/court-names.js` 中的 32 个常见姓氏，每个姓氏至少出现在两份球员条目中，分配给原创球员时不对应同队真人。脚下名称、比赛统计、替补名单和球衣共享这一标识。

## 球员记录

数据集为 `rosters.js`，由 `scripts/roster.py` 保存，名单响应的 UTC 日期为 2026-12-26。静态快照不会在开局时重新抓取。名单变化时，外部网页可能显示其他日期的数据。

| 内容 | 来源和处理 |
| --- | --- |
| 30 队名单 | 按 [NBA 球队目录](https://www.nba.com/teams) 的逐队名单页核对，示例为 [金州](https://www.nba.com/team/1610612744/roster)、[波特兰](https://www.nba.com/team/1610612757/roster)、[快船](https://www.nba.com/team/1610612746/roster)。球队归属、号码、位置、生日、年龄、身高、体重和职业年数以 2026-12-26 快照为准。`scripts/nba-20261226.json` 收录球队编号和 526 个球员 ID 的对应行。体重按每磅 0.45359237 千克换算，2 条缺失。3 条空号码显示为「—」，保留 0 和 00 及同队重号 |
| 姓名、球员 ID 与教练 | [ESPN 球队目录](https://www.espn.com/nba/teams) 及各队公开数据接口，例如 [勇士名单](https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/gs/roster)。按姓名、球队和生日交叉匹配。缺在该名单中的 [Gary Trent Jr.](https://www.nba.com/news/trail-blazers-sign-veteran-guard-gary-trent-jr) 使用 ESPN 当季统计中的记录 |
| 赛季数据 | [ESPN 球员统计](https://www.espn.com/nba/stats/player) 及 [2026–27 常规赛球员数据接口](https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/statistics/byathlete?region=us&lang=en&contentorigin=espn&isqualified=false&limit=650&season=2027&seasontype=2)。496 人有赛季数据。得分、篮板、助攻、抢断、盖帽和上场时间按场均显示。30 人无统计行。缺失项和没有对应出手的命中率留空 |
| 静态球员照 | 可选联网上屏，由 `src/league.js` 优先请求 [ESPN 静态照片](https://a.espncdn.com/i/headshots/nba/players/full/3975.png)。对缺图记录或请求失败的条目，按 NBA 名单页提供的 526 个编号请求 `cdn.nba.com`，例如 [库里个人资料](https://www.nba.com/player/201939/stephen-curry) 和[静态档案照](https://cdn.nba.com/headshots/nba/latest/1040x760/201939.png)。游戏包没有照片文件。关闭这一设置后使用本地缩写和图案。对缺图和断网作降级处理。照片不会贴到 3D 人物上 |
| 薪金与规则 | 312 条名单记录提供当季年薪，其余经营用工资按能力估算。薪资帽、奢侈税线和两档围裙线参考 [NBA 2026–27 赛季公告](https://www.nba.com/news/2026-27-salary-cap)。经营模块对规则作了简化 |
| 候选人 | 从 [Tankathon 2027 Big Board](https://www.tankathon.com/big-board) 取 60 人分三组。进入游戏的年份和评分是玩法设定。自由球员池的 20 个名字从上赛季名单中筛选，与当前快照和候选人去重，不表示这些人现实中的合同或签约资格 |

中文显示名与搜索别名见 `src/names.js`、`src/league.js`。部分中文名为音译。能力值按场均得分、助攻、篮板、抢断、盖帽与出场时间推算，取整后限制在 60 至 99。两季均有数据时，当季权重为 `min(出场数 / 16, 0.7)`。模型、模拟伤病、首发推荐、士气、球员合同年限、赛程和交易结果均属于游戏设定。

如需重建数据，在仓库根目录运行 `python scripts/roster.py <缓存目录>`。依赖 Python 3.10 以上、curl 和 beautifulsoup4。仅当响应日期匹配时才应用这张 NBA 对照表。其他日期请准备新的逐队核对数据，默认仅生成 ESPN 快照。`--refresh` 会重新请求外部来源，运行前请保留旧快照。接口与选秀榜可能变动。更新时应复核赛季、重复 ID、中文名、缺失值和相应测试。原始响应缓存不进入发行目录。

## 造型与依赖

- 3D 造型使用 [MakeHuman 通用网格与形态数据](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data)。上游 [许可说明 C 节](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.md) 与 [随附 CC0 文本](licenses/makehuman-CC0.md) 说明图形数据的许可。未包含 MakeHuman 应用源码。
- `src/sculpts.bin`、`src/arms.bin`、`src/legs.bin` 存储裁剪并处理后的 12 组面部基形、上肢和腿部几何及权重。300 套原创外观按球队、位置和首发或替补的固定种子组合五官、轮廓、发型、体型、护具和配色。`src/features.js` 细调眼距、颧骨、下颌、鼻梁和额头，保留颈部拼接环。`src/markings.js` 在本地绘制 8 幅几何、植物和星形图案，投影到部分运动员的手臂。骨骼、衣裤、发型和姿态在运行时生成。不同造型使用共享拓扑和动画算法。
- `src/expressions.bin` 用同一套 CC0 网格的眼睑、眉眼、口鼻等相对位移组合了眨眼、发力、呼吸与庆祝四组表情。`scripts/neck.py` 统一头部与躯干的边界，`scripts/skin_uv.py` 写入 `src/head-uv.bin`、`src/arms-uv.bin` 和 `src/legs-uv.bin`。这些数据只描述游戏中的独立人物，和实名档案没有身份关联。
- `src/maps/` 的材质取自 Mindfront 在 [MakeHuman 社区 skins02 素材包](https://static.makehumancommunity.org/assets/assetpacks/skins02.html) 中以 CC0 提供的 `mindfront_aksel_skin` 和 `mindfront_skin_male_african_middleage`。从两套基础色与法线图中保留头部、手臂和腿部网格需要的区域，生成 4 张 WebP。运行时按角色肤色调节明暗与凹凸度。程序不联网获取模型、动作或材质。
- 可选重建步骤为分别运行 `python scripts/faces.py <makehuman/data>`、`python scripts/upper.py <makehuman/data>`、`python scripts/legs.py <makehuman/data>`。使用上面指定的提交与 numpy、trimesh、scipy、embreex。其中 `faces.py` 同时写入表情文件。日常编译直接读取仓库中的二进制数据。
- 如需重建皮肤材质，先运行 `npm ci`，准备 Python 和 Chrome 或 Edge，保留上述三份 UV 文件。使用 [skins02_cc0.zip](https://files.makehumancommunity.org/asset_packs/skins02/skins02_cc0.zip) 运行 `node scripts/surfaces.mjs <skins02_cc0.zip 的本地路径>`。脚本校验该压缩包 SHA-256 为 `1613f1ef3afca53094511d26620ed7cf1d2dedc29ed3d384d60bdebe250698ae`。如源文件有更新，先复核许可、目录结构和网格映射。
- Three.js 与 Reflector 组件采用 [MIT 许可](licenses/three.txt)。[Anton](licenses/anton.txt) 和 [Barlow Condensed](licenses/barlow-condensed.txt) 的拉丁字体文件来自 Fontsource，许可文本随包提供。中文使用系统字体。
- Windows 包使用 [Microsoft.Web.WebView2 1.0.3537.50](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3537.50)。随桌面资源解包的 `site/licenses` 目录包含 SDK 的 LICENSE 和 NOTICE。系统 WebView2 运行时单独安装。
- 源码仓库中的 esbuild、playwright-core 和 Python 辅助工具用于构建或测试。JavaScript 依赖版本锁定在 `package-lock.json`。未打包安装目录、浏览器用户数据与测试存档。
- 生涯模式的入口图 `assets/arena/pro.webp` 由 `scripts/pro-art.mjs` 通过本项目的展示间、原创球员和球衣离线渲染。人物模型沿用上文列出的素材许可和自制网格。