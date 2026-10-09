<div align="center">

# 无畏契约专属灵敏度智能生成器

**VAL Sens Generator** · 通过真实测试数据算出属于你的灵敏度

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Vue 3](https://img.shields.io/badge/Vue-3.5-42b883.svg)](https://vuejs.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646cff.svg)](https://vitejs.dev/)
[![Electron](https://img.shields.io/badge/Electron-33-47848F.svg)](https://www.electronjs.org/)

</div>

---

## 这是什么

一个开箱即用的**灵敏度生成器 + 练枪场**，专为《无畏契约》(VALORANT) 设计。

大部分「灵敏度推荐工具」只是让你填一份问卷，然后套一个公式给你一个数字。这里的做法不一样：
**先让你真的练，再根据你的实际表现算**。

工具会在页面上跑 4 科仿真的射击测试（跟枪 / 定点瞄准 / 急停 / 转视角），
采集你的命中率、过冲率、制动偏差等真实数据，再加权算出最贴合你手感的灵敏度 ——
包括主灵敏度、开镜倍率、狙击灵敏度和换算后的 eDPI。

**训练 / 测试双模式**：
- **自由练枪** — 5 个练习场景（含仅训练用的微调练习），不计分、不生成结果，纯练手感
- **灵敏度测试** — 4 科加权测试，跑完直接出结果

整个流程无需登录、无需后端，数据全部存在浏览器本地。

---

## 效果预览

```
参数设置  →  灵敏度测试（4 科）  →  领取结果（一键复制）
   ↓                ↓
 DPI / 准星      跟枪 · 瞄准 · 急停 · 转视角
```

---

## 快速开始

### 环境要求

- **Node.js ≥ 20**
- 现代浏览器（Chrome / Edge / Firefox）
- Windows 用户额外提供 `.bat` 快捷脚本（macOS / Linux 见下方命令）

### Web 版（本地预览）

```bash
# 1. 安装依赖
npm install

# 2. 开发模式（热更新）
npm run dev
# 打开 http://localhost:5173

# 3. 生产构建 + 本地预览
npm run serve
# 打开 http://localhost:4173
```

<details>
<summary>Windows 用户：双击脚本（推荐）</summary>

项目根目录提供两个脚本，省去手动敲命令：

| 脚本 | 作用 |
| --- | --- |
| `start.bat` | 双击即可：自动构建 → 启动服务 → 打开浏览器（`4173` 端口） |
| `start.bat dev` | 命令行加 `dev` 参数，走 Vite 热更新模式（`5173` 端口） |
| `stop.bat` | 双击即可：关闭服务窗口并释放 `4173` / `5173` 端口 |

> 脚本采用 GBK 编码以兼容 Windows 中文控制台。如双击无反应，右键选择「以管理员身份运行」，
> 并确认 Node.js 已正确安装并加入 PATH。

</details>

### Docker 一键部署

```bash
# 构建并启动（访问 http://localhost:8080）
docker compose up -d --build

# 停止
docker compose down
```

采用多阶段构建：`node:20-alpine` 构建 SPA → `nginx:1.27-alpine` 托管静态文件，
容器内置健康检查。如需修改宿主机端口，改 `docker-compose.yml` 中的 `ports` 左侧值。

也可以手动构建镜像：

```bash
docker build -t valorant-sens-generator .
docker run -d -p 8080:80 valorant-sens-generator
```

### 桌面端（Electron）

```bash
# 同时启动 vite 与 electron（开发调试）
npm run dev:all

# 打包当前平台安装包，输出到 release/
npm run build:app

# 打包 Windows（NSIS 安装程序）
npm run build:win

# 打包 macOS（dmg + zip）
npm run build:mac
```

桌面端通过 `file://` 加载 `dist/`，使用 `contextIsolation` + `contextBridge` 安全桥接，
渲染层无Node 权限。`file://` 下剪贴板不可靠，由主进程 IPC 兜底。

---

## 算法原理

### 测试权重

灵敏度由 4 科测试加权计算，权重定义在 `src/core/algorithm.js` 的 `TEST_META`：

| 科目 | 权重 | 考察点 |
| --- | :---: | --- |
| 跟枪练习 | 40% | 移动靶匀速/变速跟随的稳定性，过冲与脱靶检测 |
| 瞄准练习 | 30% | 静态多点位的定位速度与索敌连贯性 |
| 急停练习 | 20% | 靶位移动后急停的制动精度（开镜/开枪瞬间） |
| 转视角练习 | 10% | 转身防背身、大范围转移视角的机动性 |

> **微调练习**仅存在于自由练枪模式，权重为 0，不参与灵敏度测试。

### 计算流程

1. **基准值** —— 以主流玩家常用的 `eDPI = 300` 为基准，除以你的 DPI 得到基准灵敏度
   （覆盖 100–32000 全域 DPI，不设固定档位限制）
2. **修正系数 `k`** —— 逐项分析测试数据：
   - 跟枪过冲 > 35% → 降灵敏度；命中率 < 70% → 升灵敏度
   - 定点瞄准命中率 < 65% → 升灵敏度加快定位
   - 急停偏差大 → 降灵敏度保精度；控制精准（≥85% 且偏差 ≤3px）→ 略升保机动
   - 转视角吃力 → 升灵敏度；过度甩动 → 略降
   - 系数最终钳制在 `0.6 – 1.5` 区间，避免过度修正
3. **合规钳制** —— 输出值限制在游戏允许的 `0.01 – 10.0` 内，保留两位小数
4. **开镜倍率** —— 综合得分 ≥ 85 且灵敏度 ≥ 0.3 时建议 `0.9`（爆头线微调），否则 `1.0`
5. **生成建议** —— 附带逐条中文说明，告知本次调整的原因

所有试验参数（科目时长、靶径、存活窗口、运动参数）集中在 `src/core/config.js`，
作为单一数据源供组件与靶位系统共享，避免魔法常量散落。

---

## 项目结构

```
├── src/
│   ├── core/                # 核心逻辑（无 UI 依赖，可独立测试）
│   │   ├── algorithm.js     #   灵敏度生成算法 + 权重/修正系数
│   │   ├── config.js        #   试验参数单一数据源
│   │   ├── targets.js       #   靶位生成与运动逻辑
│   │   ├── timer.js         #   计时器
│   │   └── crosshair.js     #   准星绘制
│   ├── components/          # Vue 组件
│   │   ├── DpiSettings.vue  #   DPI / 回报率 / 准星设置
│   │   ├── PracticeHub.vue  #   自由练枪
│   │   ├── TestWizard.vue   #   灵敏度测试流程
│   │   ├── TestCanvas.vue   #   测试画布
│   │   └── ResultPanel.vue  #   结果展示与复制
│   ├── stores/              # Pinia 状态管理
│   │   ├── settings.js      #   参数与预设持久化
│   │   └── results.js       #   测试结果管理
│   ├── utils/storage.js     # localStorage 安全读写封装
│   ├── App.vue
│   └── main.js
├── electron/                # Electron 主进程与 preload
│   ├── main.js              #   主进程：窗口、CSP、IPC、单实例锁
│   └── preload.js           #   contextBridge 安全桥接
├── dist/                    # 构建产物（git 忽略）
├── Dockerfile               # 多阶段构建镜像
├── docker-compose.yml       # 一键部署编排
├── nginx.conf               # 生产环境静态托管配置
├── start.bat / stop.bat     # Windows 启动/停止脚本
└── vite.config.js
```

---

## 技术栈

| 层| 选型 | 说明 |
| --- | --- | --- |
| 框架 | Vue 3.5 | Composition API + `<script setup>` |
| 构建 | Vite 5.4 | 产物为 IIFE 格式，规避 `file://` 下 ESM 的 CORS 限制 |
| 状态 | Pinia 2 | 设置与结果的集中管理 |
| 桌面 | Electron 33 | `contextIsolation` + `contextBridge` 安全桥接 |
| 部署 | Nginx / Docker | gzip + 资源长缓存 + 容器健康检查 |
| 测试 | `node:test` | 零依赖跑核心逻辑单测 |

---

## 安全设计

项目对安全做了系统性加固，可直接对外部署：

- **CSP 响应头** —— Nginx 与 Electron 双侧注入 `script-src 'self'`，禁止内联脚本与第三方脚本
- **上下文隔离** —— 渲染层 `nodeIntegration: false` + `contextIsolation: true`，preload 仅白名单暴露两个接口
- **外链白名单** —— `setWindowOpenHandler` 只放行 `http/https`，其余协议一律拒绝
- **导航限制** —— `will-navigate` 限定应用自身源，防止任意跳转
- **单实例锁** —— 避免多开共享 `localStorage` 产生写竞争
- **存储防御** —— 所有 `localStorage` 读写经try/catch 封装，隐私模式/配额超限不中断用户流程
- **输入校验** —— DPI 等数值统一钳制到合法区间，非法值兜底

---

## 开发与测试

```bash
# 单元测试（算法 / 靶位 / 设置 store，共 24 项）
npm test

# 构建产物预览
npm run build && npm run serve
```

测试覆盖核心算法（灵敏度生成、DPI 归一、权重计算）与设置 store（深合并、预设应用、CRUD）。

---

## 常见问题

<details>
<summary><b>双击 start.bat 没反应？</b></summary>

确认 Node.js 已安装并加入 PATH。右键脚本 →「以管理员身份运行」，观察命令行窗口的报错信息。
若提示端口占用，先运行 `stop.bat` 清理。
</details>

<details>
<summary><b>直接双击 index.html 为什么白屏？</b></summary>

根目录的 `index.html` 是 Vite **开发入口**，引用 `/src/main.js`，仅在 dev server 下可用。
现在检测到 `file://` 协议会自动跳转到 `dist/index.html`。
若仍白屏，说明尚未构建产物，执行 `npm run build` 或直接双击 `start.bat`。
</details>

<details>
<summary><b>测试需要多久？</b></summary>

4 科合计约 49 秒纯测试时间（12s + 15s + 10s + 12s），加上每科倒计时与科目间休息，
完整流程约 2–3 分钟。建议按顺序完成，跳过科目会降低最终得分的统计权重。
</details>

<details>
<summary><b>测试结果准吗？</b></summary>

结果反映的是你在浏览器环境下的**相对手感**，而非游戏内绝对表现——鼠标垫摩擦、
屏幕尺寸、手指发力习惯都会造成偏差。建议将结果作为起点，在训练场实测 10 分钟对枪验证后再固化。
</details>

<details>
<summary><b>数据会上传吗？</b></summary>

不会。项目是纯前端应用，无后端服务，所有数据仅存于浏览器 `localStorage`。
清除浏览器数据即完全重置。
</details>

---

## 免责声明

本工具生成的灵敏度是基于网页端仿真测试数据的**建议值**，不保证与游戏内实际手感完全一致。
《无畏契约》为 Riot Games 的商标，本项目为第三方开源工具，与 Riot Games 无任何关联。
请自行判断并承担使用后果。

---

## 贡献

欢迎提交 Issue 和 Pull Request。提交前请确保：

```bash
npm test        # 单元测试全部通过
npm run build   # 构建无报错
```

新增功能建议同步更新对应模块的测试，并在 README 中补充说明。

## License

[MIT](./LICENSE) © 2026 VAL Sens Studio