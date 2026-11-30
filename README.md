<div align="center">

# 无畏契约专属灵敏度智能生成器

**打出来的手感，算出来的灵敏度**

基于真实测试数据（命中率 / 过冲率 / 制动偏差）按权重换算 eDPI，
输出主灵敏度、开镜倍率与狙击灵敏度，附逐条中文调整说明。

[![Vue](https://img.shields.io/badge/Vue-3.5-42b883?logo=vuedotjs)](https://vuejs.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646cff?logo=vitedotjs)](https://vitejs.dev/)
[![Electron](https://img.shields.io/badge/Electron-33-47848F?logo=electron&logoColor=47848F)](https://www.electronjs.org/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Tests](https://img.shields.io/badge/tests-45%20passed-success)](https://nodejs.org/)
[![GitHub Stars](https://img.shields.io/github/stars/AH666777/valo_sensitivity?style=social)](https://github.com/AH666777/valo_sensitivity)
[![同步发布](https://img.shields.io/badge/%E5%90%8C%E6%AD%A5%E5%8F%91%E5%B8%83-Gitee-C71D23?style=flat-square&logo=gitee&logoColor=white)](https://gitee.com/ah6667778/valo_sensitivity)

[在线体验](https://valo-sens-generator.app.workbuddy.host/?sharecode=RTDP7UCY4L) ·
[GitHub](https://github.com/AH666777/valo_sensitivity) ·
[Gitee 镜像](https://gitee.com/ah6667778/valo_sensitivity) ·
[报告问题](https://github.com/AH666777/valo_sensitivity/issues) ·
[贡献指南](CONTRIBUTING.md)

</div>

---

## 这东西解决什么问题

市面上绝大多数「灵敏度推荐工具」是**问卷式**的：填几个身高、鼠标垫、操作习惯，
套一个固定公式，输出一个数字。它不问你的真实手感，给出的结果本质上是**别人的平均值**。

这个项目的思路相反——**先测后算**：

```
问卷式工具                          本项目
┌──────────────┐                   ┌──────────────────────────────┐
│ 填问卷        │                   │ 真的打几轮（4 科仿真测试）      │
│      ↓       │                   │            ↓                 │
│ 套固定公式    │                   │ 采集命中率 / 过冲率 / 制动偏差  │
│      ↓       │                   │            ↓                 │
│ 别人的平均值  │                   │ 按权重换算你的专属 eDPI        │
└──────────────┘                   └──────────────────────────────┘
```

**结果**：输出的灵敏度是**基于你自己的实际操作数据**算出来的，而不是猜的。

---

## 功能

### 🎯 灵敏度生成

- **4 科加权测试**：跟枪 40%、定点瞄准 30%、急停 20%、转视角 10%
- **基准换算**：目标 eDPI 300，按你的 DPI 联动计算基准灵敏度（覆盖 100–32000 全域 DPI）
- **修正系数 k**：根据各科实际表现动态调整，钳制在 0.6–1.5
- **合规输出**：主灵敏度、开镜倍率、狙击灵敏度、eDPI，数值落在游戏合规区间
- **逐条中文说明**：告诉你每一步为什么这么调，不只给数字

### 🎮 自由练枪

5 个场景，只为找手感、不计分、不出结果：
跟枪练习 · 定点瞄准练习 · 急停练习 · 微调练习 · 转视角练习

### 🏆 竞技排行榜

完成测试后按 **准度 50% + 反应 30% + 稳定 20%** 计算综合分，可提交上榜：

- 三维度分数独立展示（准度 / 反应 / 稳定）
- 段位评级：白银 → 黄金 → 铂金 → 钻石 → 宗师
- 同一设备只保留最高分（服务端 `ON CONFLICT` 实现，防刷榜）
- 榜单附带玩家的 DPI 与灵敏度快照，可横向对比手感差异
- 网络异常时自动降级为本地模式，不中断使用

### 🔐 登录流程

前端演示级的完整认证流程：登录 / 注册切换、字段级校验、错误提示、加载态、密码显隐、
会话持久化。代码预留 `configureAuthAdapter()` 扩展点，接入真实后端只需替换适配器。

> ⚠️ 这是**纯前端演示实现**，不具备真实身份认证能力，请勿使用重要密码。
> 详见 [SECURITY.md](SECURITY.md)。

### 🖥️ 桌面端

基于 Electron 打包，Windows / macOS 双平台。启用 `contextIsolation`、
关闭 `nodeIntegration`，通过 preload 暴露最小 IPC 接口。

---

## 技术栈

| 层 | 选型 | 说明 |
| --- | --- | --- |
| 框架 | Vue 3.5 | Composition API + `<script setup>` |
| 构建 | Vite 5 | 产物为 iife 格式，规避 `file://` 下的 ESM CORS 限制 |
| 状态 | Pinia 2 | settings / results / auth / leaderboard 四份状态 |
| 样式 | 原生 CSS | CSS 变量 + 响应式断点，无 UI 框架依赖 |
| 后端 | WorkBuddy Cloud Service | 托管 PostgreSQL，排行榜读写 |
| 桌面 | Electron 33 | Win / macOS 打包 |
| 测试 | `node:test` | 45 项单元测试，零测试框架依赖 |

**运行时依赖仅 3 个**：`vue`、`pinia`、`@tencent-ai/workbuddy-cloud-sdk`。

---

## 快速开始

### 环境要求

- Node.js ≥ 20
- npm

### 本地运行

```bash
npm install      # 安装依赖
npm run dev      # 开发服务器 → http://localhost:5173
```

### Windows 一键脚本

| 脚本 | 作用 |
| --- | --- |
| `start.bat` | 构建 → 启动预览服务（4173）→ 自动打开浏览器 |
| `start.bat dev` | 开发模式（5173），改代码即时生效 |
| `stop.bat` | 按窗口标题 + 端口双重清理，释放 4173 / 5173 |
| `push-all.bat` | 跑测试 → 依次推送到 Gitee 与 GitHub |

> 脚本采用 **GBK(cp936) 编码 + CRLF**，这是中文 Windows 下 cmd 的标准做法。
> 请勿随意改变编码，否则 cmd 解析多字节汉字时会崩溃。

### 全部命令

```bash
npm run dev        # 开发服务器
npm test           # 单元测试（45 项）
npm run build      # 生产构建 → dist/
npm run serve      # 构建并预览（4173）
npm run build:win  # 打包 Windows 安装包
npm run build:mac  # 打包 macOS 应用
npm run dev:all    # Electron 开发模式
```

### 双平台同步推送

仓库同时发布在 [GitHub](https://github.com/AH666777/valo_sensitivity) 与
[Gitee](https://gitee.com/ah6667778/valo_sensitivity)，本地配置了两个远程：

```bash
git remote -v
# origin  https://gitee.com/ah6667778/valo_sensitivity.git
# github  https://github.com/AH666777/valo_sensitivity.git

git push origin main    # 推到 Gitee
git push github main    # 推到 GitHub
```

Windows 下可直接双击 `push-all.bat`：自动跑测试再依次推送两个平台，
任一平台失败不影响另一平台。

> ⚠️ 推送到 GitHub 需要**个人访问令牌**（Personal Access Token）而非账号密码，
> GitHub 已停用密码方式推送。令牌在 Settings → Developer settings →
> Personal access tokens 生成，勾选 `repo` 权限即可。

### Docker 部署

```bash
docker compose up -d --build
# 访问 http://localhost:8080
```

内置健康检查与 Nginx 静态托管，`script-src 'self'` 的 CSP 加固。

---

## 算法原理

### 基准灵敏度

```
baseSens = 300 / DPI          # 目标 eDPI 取 300（主流玩家常用值）
sens     = baseSens × k        # k 为修正系数，钳制在 0.6–1.5
```

不设固定档位，任意 DPI 都能算出对应基准值。

### 修正系数 k 的触发条件

| 科目 | 条件 | 调整方向 | 依据 |
| --- | --- | --- | --- |
| 跟枪 | 过冲率 > 35% | ↓ 降低 | 提升跟枪稳定度 |
| 跟枪 | 命中率 < 70% | ↑ 提升 | 跟枪存在断层 |
| 定点瞄准 | 命中率 < 65% | ↑ 提升 | 加快定位速度 |
| 急停 | 命中率 < 60% 或 平均误差 > 8 | ↓ 降低 | 保住急停精度 |
| 急停 | 命中率 ≥ 85% 且 平均误差 ≤ 3 | ↑ 略提升 | 保住机动性 |
| 转视角 | 命中率 < 55% | ↑ 提升 | 增强大范围机动 |
| 转视角 | 命中率 ≥ 90% | ↓ 略降低 | 防止过度甩动 |

### 开镜倍率

综合得分 ≥ 85 且主灵敏度 ≥ 0.3 时取 **0.9**（爆头线微调建议），否则取 **1.0**。

### 竞技分（排行榜）

```
total = accuracy × 0.5 + reaction × 0.3 + stability × 0.2
```

- **准度**：各科命中率按科目权重加权，权重在已完成科目间重新分配（只测一科不会满分）
- **反应**：命中速度与落点精度各占一半。点射类用「每秒命中数」，跟枪用「贴靶帧占比」
- **稳定**：过冲率与动作抖动取较高惩罚项，35% 过冲起扣、4px 偏移起扣

---

## 项目结构

```
.
├── src/
│   ├── core/                    # 纯逻辑层：零 Vue 依赖，全部可单元测试
│   │   ├── algorithm.js         #   灵敏度生成算法（权重、修正系数、合规钳制）
│   │   ├── score.js             #   竞技分算法（三维度评分 + 段位）
│   │   ├── config.js            #   科目参数单一数据源（时长 / 靶径 / 运动参数）
│   │   ├── targets.js           #   靶位生成与运动（六种运动模式）
│   │   ├── timer.js             #   计时器
│   │   ├── crosshair.js         #   准星绘制
│   │   └── *.test.js            #   对应单测
│   ├── stores/                  # 状态与持久化
│   │   ├── settings.js          #   鼠标参数 / 准星 / 预设
│   │   ├── results.js           #   测试统计与灵敏度结果
│   │   ├── auth.js              #   认证流程（可插拔适配器）
│   │   └── leaderboard.js       #   排行榜云端读写与降级
│   ├── components/              # 纯展示层，不写业务计算
│   │   ├── TestCanvas.vue       #   测试画布（命中判定与数据采集）
│   │   ├── TestWizard.vue       #   测试向导
│   │   ├── PracticeHub.vue      #   自由练枪
│   │   ├── DpiSettings.vue      #   参数设置
│   │   ├── ResultPanel.vue      #   结果报告
│   │   ├── Leaderboard.vue      #   排行榜
│   │   ├── AuthModal.vue        #   登录 / 注册弹窗
│   │   └── HeroBanner.vue       #   首屏欢迎区
│   ├── cloud/client.js          # 云服务客户端（唯一实例）
│   ├── utils/storage.js         # localStorage 安全读写封装
│   ├── styles.css               # 全局样式 + 响应式断点
│   ├── App.vue
│   └── main.js
├── electron/
│   ├── main.js                  # 主进程（contextIsolation 已启用）
│   └── preload.js               # 最小 IPC 桥接
├── .github/
│   ├── workflows/ci.yml         # CI：测试 + 构建 + 产物完整性检查
│   └── ISSUE_TEMPLATE/          # Issue 模板
├── db/                          # 排行榜数据库结构（结构记录与重建参考）
│   ├── 001_leaderboard_schema.sql  #   表结构 + RLS 策略
│   └── 002_leaderboard_rpc.sql     #   提交函数（含防刷与越界校验）
├── Dockerfile
├── docker-compose.yml
├── nginx.conf
├── start.bat / stop.bat         # Windows 一键启停
├── CONTRIBUTING.md
├── SECURITY.md
└── LICENSE
```

---

## 工程实践

这个项目在实现过程中做了一些刻意的工程决策，记录在此以便理解代码为何这样写。

### 纯逻辑与展示严格分离

`src/core/` 下的文件**不引入 Vue 或 Pinia**，因此可以直接在 Node 环境跑单元测试，
无需 jsdom 或测试框架。测试总计 45 项，覆盖算法边界、脏数据防护与持久化行为。

### 数值防御贯穿始终

`typeof NaN === "number"` 为 **true** —— 只用 `typeof` 判断数值有效性会把 NaN 当成合法值。
排行榜评分模块曾因此算出 NaN 总分，现已统一改用 `Number.isFinite()`。
这条规则已写入 [CONTRIBUTING.md](CONTRIBUTING.md)，作为硬性要求。

### 存储永不抛异常

`src/utils/storage.js` 统一封装 localStorage 读写，全部 `try/catch` 包裹。
隐私模式、配额超限、JSON 解析失败都不会让页面崩溃。

### 画布坐标与帧率防护

- 统一使用 CSS 像素作为逻辑坐标，与鼠标事件坐标一致，避免缩放错位
- 帧间隔 `dt` 钳制在 100ms 内，防止后台切回时靶位瞬移
- 离屏预渲染背景网格，避免每帧重复绘制

### CSP 与 Electron 加固

- 产物 HTML 不含任何内联脚本（`script-src 'self'` 下会被拦截），CI 有专门检查
- Electron 启用 `contextIsolation`，关闭 `nodeIntegration`
- preload 仅暴露必要 IPC 接口

### 动画性能

进场动画只用 `transform` / `opacity`，不触发重排；完整支持
`prefers-reduced-motion`，系统开启「减少动态效果」时内容仍可见。

### 排行榜的防刷设计

榜单写入走 PostgreSQL 函数 `submit_leaderboard_score`（`SECURITY DEFINER`），
而非客户端直接 INSERT。服务端强制三件事：

1. **分数越界直接拒绝** —— 不是钳制到边界。
   钳制会让「提交 9999」变成合法满分，比不校验更危险。
2. **同设备只保留最高分** —— `player_key` 唯一约束 + `ON CONFLICT` 时比较总分，
   低分提交不会覆盖高分，重复提交也无法堆积刷榜。
3. **名次由服务端计算** —— 跨行聚合统计在函数内完成，客户端无法伪造排名。

表结构与函数定义记录在 [`db/`](db/) 目录下，可在自有环境重建。

---

## 部署

### Web

```bash
npm run build
# 产物在 dist/，为纯静态文件，任意静态服务器可托管
```

### Docker

```bash
docker compose up -d --build    # http://localhost:8080
```

### 桌面端

```bash
npm run build:win    # Windows NSIS 安装包
npm run build:mac    # macOS DMG + ZIP
```

### 云服务配置

排行榜依赖 WorkBuddy Cloud Service。默认使用内置配置，clone 后开箱即用；
如需接入自己的环境，复制 `.env.example` 为 `.env.local` 并覆盖：

```bash
VITE_CLOUD_ENDPOINT=https://your-app.app.workbuddy.host
VITE_CLOUD_OAUTH_RELAY=https://www.workbuddy.cn/v2/as/genie-baas/oauth
VITE_CLOUD_PUBLISHABLE_KEY=wbpk_xxx
```

> 这些是面向终端用户的公开配置，不含服务端密钥。
> 服务端会对请求来源做精确 Origin 校验，因此本地 `localhost` 访问线上榜单可能受限。

---

## 常见问题

**Q：为什么不用现成的灵敏度计算公式？**
A：现成公式基于问卷输入，输入的是「自我感觉」，不是「实际表现」。
本项目的输入是真实测试数据，所以结果与你自己的手感绑定。

**Q：跟枪科目为什么用逐帧判定而不是点击？**
A：跟枪考察的是「能否持续贴住移动靶」，点击判定无法反映贴靶时长。
逐帧统计命中率能更真实地反映跟枪稳定性。

**Q：转视角的限时窗口为什么放宽到 2.8 秒？**
A：需要覆盖「发现目标 → 转身 → 瞄准」的完整链路。
窗口过短会系统性拉低命中率，进而误导灵敏度校正逻辑。

**Q：排行榜分数能改吗？**
A：服务端做了分数范围钳制与「同设备只保留最高分」处理，
但无法完全阻止篡改客户端代码伪造分数 —— 这是纯前端竞技榜单的固有特性。

**Q：为什么登录不能真的保护数据？**
A：纯前端无法安全保管凭据。当前实现用于展示完整认证流程，
真实接入需替换 `configureAuthAdapter()` 的适配器。详见 [SECURITY.md](SECURITY.md)。

---

## 路线图

- [x] 4 科仿真测试与加权算法
- [x] 自由练枪 5 场景
- [x] 准星自定义与预设管理
- [x] 首屏进场动画与响应式适配
- [x] 登录流程（前端演示级）
- [x] 竞技排行榜与云端存储
- [ ] 接入真实认证服务，替换演示适配器
- [ ] 排行榜服务端校验（防客户端篡改）
- [ ] 成绩趋势图与个人历史对比
- [ ] 更多练习场景与难度分级

---

## 许可协议

[MIT](LICENSE) © VAL Sens Studio

本项目为个人作品，与 Riot Games 无任何关联。
《无畏契约》/ VALORANT 为 Riot Games 的商标，此处仅作工具名称指代。

---

## 致谢

感谢每一个提交 Issue、提出算法改进建议的人。
