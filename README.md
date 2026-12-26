<a href="https://caizefan34.github.io/NBA2K26/"><img src="docs/media/hero.jpg" width="100%" alt="COURTLINE 27 · 巅峰球场，点击在线开打"></a>

<p align="center">
  <strong><a href="https://caizefan34.github.io/NBA2K26/">▶ 在线试玩</a>　 ·　 <a href="https://github.com/caizefan34/NBA2K26/releases/download/v1.8.0/Courtline27-v1.8.exe">Windows 下载</a>　 ·　 <a href="https://caizefan34.github.io/NBA2K26/highlights/">21 秒实机视频</a>　 ·　 <a href="https://github.com/caizefan34/NBA2K26/releases/download/v1.8.0/Courtline27-v1.8-Web.zip">离线网页包</a>　 ·　 <a href="GUIDE.md">操作指南</a></strong>
</p>

**巅峰球场**是一款中文 3D 篮球游戏。你可以和朋友同屏单挑，打满四节五对五，也可以在场边叫一次挡拆，再把回放拉回到出手前一秒。

**30 支球队**　／　**526 份球员档案**　／　**6 个比赛机位**　／　**键盘、手柄与触屏**

## 先打一场

| [![3D 实战，芝加哥主场的底线视角](docs/media/baseline.jpg)](https://caizefan34.github.io/NBA2K26/highlights/) | [![实名战术棋，正在展开的掩护和传球路线](docs/media/tactics.jpg)](GUIDE.md#操作) |
| :--- | :--- |
| **3D 实战**　选「快速比赛 → 3D 实战」，控制原创运动员。可选单人、同屏双人、执教或电脑对战观赛。 | **实名对局**　首次在选队页按回车进入。战术棋显示 NBA 姓名和背号，个人能力由比赛数据估算。 |
| [![生涯模式的球员成长与训练](docs/media/career.jpg)](GUIDE.md#选哪一种玩法) | [![王朝经理的赛程与阵容管理](docs/media/dynasty.jpg)](GUIDE.md#存档与赛季) |
| **球员生涯**　只控制一个人。跑位要球、做掩护、空切，在赛后训练投射和防守。 | **王朝经理**　从交易和轮换开始，亲自带队打完 82 场常规赛，或模拟到关键场次再接手。 |

### 第一个进攻回合

用 **WASD** 移动，按 **L** 叫掩护，**K** 变向，**J** 分球。出现空位后按住 **空格**，指针进入绿区时松开。

- **场边指挥**　五对五按 `Y` 看跑位，`F` 调战术，`T` 暂停换人，`N` 切换姓名。
- **回看进球**　`R` 打开全场时间轴，`C` 换机位，`F2` 将比赛保存到本机录像室。
- **选一座主场**　[金州](https://caizefan34.github.io/NBA2K26/#arenas-GSW) · [洛杉矶湖人](https://caizefan34.github.io/NBA2K26/#arenas-LAL) · [波士顿](https://caizefan34.github.io/NBA2K26/#arenas-BOS) · [查看全部 30 座球馆 →](https://caizefan34.github.io/NBA2K26/highlights/#arenas)

## 运行与存档

网页版推荐新版 Chrome 或 Edge，3D 需要 WebGL 2。离线包完整解压后打开 `Courtline27/index.html`。Windows x64 单文件版使用 WebView2，未做发行商签名。[版本说明与 SHA-256 校验](https://github.com/caizefan34/NBA2K26/releases/tag/v1.8.0)

进度保存在本机，网页和桌面版相互独立。王朝支持[导出和导入 JSON](GUIDE.md#存档与赛季)。比赛掉帧时按 `F3` 查看实际显卡和帧时间。

### 从源码运行

[![GitHub Pages](https://github.com/caizefan34/NBA2K26/actions/workflows/jekyll-gh-pages.yml/badge.svg?branch=main)](https://github.com/caizefan34/NBA2K26/actions/workflows/jekyll-gh-pages.yml)

使用 Node.js 24，在仓库根目录执行以下命令，然后打开 [localhost:4173](http://127.0.0.1:4173/)。

```sh
npm ci
npm test
npm run build
npm run play
```

[开发与复验](GUIDE.md#开发与复验) · [数据与素材](ASSETS.md) · [反馈问题](https://github.com/caizefan34/NBA2K26/issues/new) · [English quick start](docs/EN.md)

本项目独立开发，与 NBA、2K 或其关联公司无隶属关系。名单为 2026-12-26 的资料快照。球员照片仅用于静态资料展示，可在设置中关闭。3D 比赛使用原创角色。
