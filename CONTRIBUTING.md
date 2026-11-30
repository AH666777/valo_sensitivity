# 贡献指南

感谢你愿意为这个项目付出时间。以下约定能显著降低沟通成本。

## 开发环境

- Node.js ≥ 20
- 包管理器：npm（仓库含 `package-lock.json`，请勿混用 yarn / pnpm）

## 本地运行

```bash
npm install      # 安装依赖
npm run dev      # 启动开发服务器（默认 5173，代码热更新）
npm test         # 运行单元测试
npm run build    # 生产构建，产物在 dist/
npm run serve    # 构建并启动本地预览（4173）
```

Windows 用户也可以直接双击 `start.bat`（构建 + 启动 + 自动开浏览器）和 `stop.bat`（停止服务）。

## 代码规范

### 单一数据源

各科目时长、靶径、运动参数统一维护在 `src/core/config.js`，**不要在组件里写魔法数字**。
灵敏度算法的权重与阈值集中在 `src/core/algorithm.js`，排行榜评分集中在 `src/core/score.js`。

### 职责分层

```
src/core/     纯逻辑，零 Vue 依赖，必须可单元测试
src/stores/   状态与持久化，负责「取」和「存」
src/components/  只负责展示与交互，不写业务计算
src/cloud/    云服务客户端，勿在组件里直接调用 SDK
```

**硬性要求：`src/core/` 下的任何文件不得引入 Vue 或 Pinia**，否则单元测试无法在 Node 环境运行。

### 提交前必须做

1. `npm test` 全部通过
2. `npm run build` 无报错
3. 新增算法逻辑必须补对应单测，放在同目录 `*.test.js`，并注册进 `package.json` 的 `test` 脚本

### 数值防御

`src/core/` 里的计算必须能承受脏数据。`typeof NaN === "number"` 为真，
判断数值有效性请用 `Number.isFinite()`，不要只用 `typeof`。
这条规则有真实的 bug 依据——排行榜评分模块曾因 `typeof` 判断漏掉 NaN，导致总分变成 NaN。

### 样式

- 用 CSS 变量（`src/styles.css` 的 `:root`），不要写死颜色
- 动画只用 `transform` / `opacity`，避免触发重排
- 断点集中在 `@media` 区块内，不要把零散媒体查询散落到各组件
- 必须支持 `prefers-reduced-motion`

## 提交信息

用中文描述，格式参考：

```
feat(排行榜): 新增竞技分维度与云端榜单
fix(算法): 修复 NaN 命中率导致总分为 NaN 的问题
docs(README): 补充算法原理说明
```

## 提交 Pull Request

1. 从 `main` 创建分支：`git checkout -b feature/xxx`
2. 保持每个 PR 聚焦单一改动
3. 在 PR 描述里写清「改了什么、为什么、怎么验证」
4. 关联对应的 Issue

## 需要帮助

如果某个环节不清楚，先开一个 Issue 讨论，不要猜着改。
