# NBA 王朝经营 · Dynasty GM 2026

<p align="center">
  <img src="https://img.shields.io/badge/Season-2025--26-orange?style=for-the-badge&logo=nba" alt="Season" />
  <img src="https://img.shields.io/badge/Teams-30-blue?style=for-the-badge" alt="Teams" />
  <img src="https://img.shields.io/badge/Platform-Web%20%7C%20GitHub%20Pages-brightgreen?style=for-the-badge&logo=github" alt="Platform" />
  <img src="https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge" alt="License" />
</p>

<p align="center">
  <b>基于 2026年5月真实 NBA 季后赛赛况的总经理模拟器</b><br>
  管理阵容、交易、财务、选秀 — 书写你的王朝传奇
</p>

<p align="center">
  <a href="https://caizefan34.github.io/NBA2K26/"><b>立即开始游戏</b></a>
</p>

---

## 火热背景

- **尼克斯横扫骑士** 130-93，自 1999 年以来首次打进总决赛！布伦森 & 唐斯领衔
- **西部决赛**：雷霆 3-2 领先马刺 — SGA 32分 G5，文班亚马 G4 33分扳平
- **2026 总决赛** 6月3日开打：MSG vs Paycom Center
- **薪资帽** $154.647M · 第二围裙 $207.824M 触发硬帽与选秀权冻结

---

## 核心特性

### 总经理模拟
- 担任 **30 支球队** 之一的 GM，从 2026 休赛期开始打造王朝
- 管理 **15人阵容**、球员合同、薪资帽合规
- 模拟 **82场常规赛** + 完整季后赛 bracket
- 实现 **2-2-1-1-1 主场赛制** 的七场四胜季后赛

### 真实明星阵容
- 尼克斯：Brunson (92), Towns (88), Bridges (82)
- 雷霆：SGA (97), Chet (86), Jalen Williams (88)
- 马刺：Wembanyama (96), Castle (82), Fox (86)
- 凯尔特人：Tatum (94), Brown (90)
- 掘金：Jokic (99), Murray (86)
- 湖人：Doncic (96), LeBron (85)

### 化学反应系统
- 知名双人组默契加成（纽约双星、雷霆双子、丹佛双核等）
- 球队团建提升全队化学反应
- 经纪人动态：续约、交易申请、降薪留队、商业活动

### 中文解说直播
- 逐节比分 + 解说词条回放单场
- 关键时刻高亮、MVP 评选
- 沉浸式比赛体验

### 深度经营
- 球员交易、自由市场签约、选秀大会
- 球馆扩容、Luxury Suite、大屏升级
- 聘请名帅（Thibodeau、Popovich、Kerr、Spoelstra）
- 球迷满意度、媒体声望、球队现金管理

### 王朝存档
- 5 个本地槽位 + JSON 导入导出
- 跨设备继续王朝征程

---

## 快速开始

直接用浏览器打开 `index.html` 即可，无需安装任何依赖。

```bash
git clone https://github.com/caizefan34/NBA2K26.git
cd NBA2K26
# Windows
start index.html
# macOS
open index.html
```

或使用本地服务器：

```bash
npx serve .
```

---

## 推荐体验

选择 **尼克斯 (NYK)**、**雷霆 (OKC)** 或 **马刺 (SAS)** 可体验与真实 2026 季后赛一致的明星阵容。

---

## 技术栈

- 纯前端：HTML5 + CSS3 + Vanilla JavaScript
- 零依赖，开箱即用
- localStorage 持久化存档
- 响应式布局，支持移动端

---

## 文件结构

```
NBA2K26/
├── index.html          # 主界面
├── styles.css          # 样式表
├── data.js             # 球队、球员、CBA 规则、化学反应
├── engine.js           # 比赛模拟、季后赛、财务、交易引擎
├── broadcast.js        # 中文解说单场生成
├── save.js             # 王朝模式 localStorage 存档
├── ui.js               # 界面渲染
├── playoff-schedule.js # 季后赛赛程 (2-2-1-1-1)
└── main.js             # 入口
```

---

## Star History

如果喜欢这个项目，请给个 Star！

---

## License

MIT © [caizefan34](https://github.com/caizefan34)