// 排行榜评分算法（独立于灵敏度生成算法）
//
// 职责：把 4 科测试的原始统计，换算成可横向比较的竞技分数。
// 灵敏度算法回答「你该用多少灵敏度」，本模块回答「你打得有多好」，
// 两者相互独立，修改任何一方都不会影响另一方的输出。
//
// 三个维度（各 0-100）：
//   准度分 accuracy  —— 命中率加权，反映整体打中能力
//   反应分 reaction  —— 命中速度与偏移量，反映「看到→打中」的效率
//   稳定分 stability —— 过冲率与误差波动，反映动作一致性
//
// 综合分 total = 准度 × 0.5 + 反应 × 0.3 + 稳定 × 0.2
// 权重理由：准度是竞技基础（权重最高），反应是区分度的主要来源，
// 稳定分用于在同水平玩家之间做微调，避免「一次爆发」刷榜。

// 各科目在排行榜中的权重（与灵敏度测试权重一致：跟枪 40% / 定点 30% / 急停 20% / 转视角 10%）
export const RANK_WEIGHTS = {
  aimlab: 0.4,
  aim: 0.3,
  stop: 0.2,
  flick: 0.1,
};

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const round2 = (v) => Math.round(v * 100) / 100;

/**
 * 有效数值判定。
 * 注意：typeof NaN === "number" 为 true，只用 typeof 判断会把 NaN 当成有效值，
 * 导致脏数据污染榜单总分（单测捕获到的真实缺陷）。
 */
function isNum(v) {
  return typeof v === "number" && Number.isFinite(v);
}

/** 安全取数：非有限值一律回落默认值 */
function safeNum(v, fallback = 0) {
  return isNum(v) ? v : fallback;
}

/**
 * 准度分：按科目权重对命中率加权。
 * 与灵敏度算法 overallScore 同构，但这里做归一化处理——
 * 只统计已完成的科目，权重重新分配（避免只测一科就满分）。
 */
export function accuracyScore(stats) {
  let sum = 0;
  let wsum = 0;
  for (const [key, weight] of Object.entries(RANK_WEIGHTS)) {
    const st = stats?.[key];
    if (st && isNum(st.hitRate)) {
      sum += weight * st.hitRate;
      wsum += weight;
    }
  }
  return wsum > 0 ? clamp(Math.round(sum / wsum), 0, 100) : 0;
}

/**
 * 反应分：由「命中速度」与「命中精度」共同决定。
 *
 * 速度：样本数 / 耗时（秒）= 每秒命中数。aimlab 是逐帧跟枪，样本语义不同，
 * 因此跟枪科目改用「命中帧占比」参与加权，避免口径混淆。
 * 精度：平均偏移越小越好（0px 满分，12px 归零）。
 */
export function reactionScore(stats) {
  const entries = [];
  for (const key of Object.keys(RANK_WEIGHTS)) {
    const st = stats?.[key];
    if (!st || !isNum(st.hitRate)) continue;
    const durationSec = safeNum(st.duration) / 1000;
    const samples = safeNum(st.samples);

    let speedPart = 0;
    if (key === "aimlab") {
      // 跟枪：命中帧占比即「贴靶时间比例」，用命中率近似连续控制效率
      speedPart = st.hitRate;
    } else if (durationSec > 0 && samples > 0) {
      // 点射类：每秒命中数，2 次/秒 记 60 分，5 次/秒 记 100 分
      const perSec = samples / durationSec;
      speedPart = clamp(perSec * 20, 0, 100);
    } else {
      speedPart = 0;
    }

    // 精度：偏移 0px→100，12px→0
    const avgError = safeNum(st.avgError);
    const precisionPart = clamp(100 - (avgError / 12) * 100, 0, 100);

    entries.push(speedPart * 0.5 + precisionPart * 0.5);
  }
  if (entries.length === 0) return 0;
  return clamp(Math.round(entries.reduce((a, b) => a + b, 0) / entries.length), 0, 100);
}

/**
 * 稳定分：过冲率与误差水平共同决定。
 * 过冲率只在跟枪科目有效（aimlab 逐帧记录），其余科目用偏移量的
 * 相对水平折算「抖动」——偏移越大说明动作越毛躁。
 */
export function stabilityScore(stats) {
  const entries = [];
  for (const key of Object.keys(RANK_WEIGHTS)) {
    const st = stats?.[key];
    if (!st || !isNum(st.hitRate)) continue;

    const overshoot = safeNum(st.overshoot);
    const avgError = safeNum(st.avgError);

    // 过冲惩罚：35% 以上开始扣分，60% 扣满
    const overshootPenalty = clamp(((overshoot - 0.35) / 0.25) * 100, 0, 100);
    // 抖动惩罚：偏移 4px 起扣，14px 扣满
    const jitterPenalty = clamp(((avgError - 4) / 10) * 100, 0, 100);

    const base = 100 - Math.max(overshootPenalty, jitterPenalty);
    entries.push(clamp(base, 0, 100));
  }
  if (entries.length === 0) return 0;
  return clamp(Math.round(entries.reduce((a, b) => a + b, 0) / entries.length), 0, 100);
}

/**
 * 生成排行榜分数
 * @param {object} stats 各测试统计 { aimlab, aim, stop, flick }
 * @param {object} result 灵敏度生成结果（可选，用于回填 DPI / 灵敏度快照）
 * @returns {object} total / accuracy / reaction / stability 及明细
 */
export function computeRankScore(stats, result = null) {
  const s = stats || {};
  const accuracy = accuracyScore(s);
  const reaction = reactionScore(s);
  const stability = stabilityScore(s);

  const total = clamp(
    Math.round(accuracy * 0.5 + reaction * 0.3 + stability * 0.2),
    0,
    100
  );

  // 已完成的科目数：用于前端提示「还差几科」
  const completed = Object.keys(RANK_WEIGHTS).filter(
    (k) => isNum(s[k]?.hitRate)
  ).length;

  return {
    total,
    accuracy,
    reaction,
    stability,
    completed,
    totalSubjects: Object.keys(RANK_WEIGHTS).length,
    // 快照：写入榜单时一起存，便于展示「TA 用什么灵敏度打出这个分」
    dpi: isNum(result?.dpi) ? result.dpi : null,
    sens: isNum(result?.sens) ? result.sens : null,
    edpi: isNum(result?.edpi) ? result.edpi : null,
    hitRate: accuracy,
    avgError: round2(
      completed > 0
        ? Object.keys(RANK_WEIGHTS).reduce(
            (sum, k) => sum + safeNum(s[k]?.avgError),
            0
          ) / completed
        : 0
    ),
  };
}

/** 分数段位（用于榜单展示的段位标签） */
export function rankTier(total) {
  if (total >= 90) return { label: "宗师", color: "var(--accent)" };
  if (total >= 75) return { label: "钻石", color: "#8b5cf6" };
  if (total >= 60) return { label: "铂金", color: "#3b82f6" };
  if (total >= 40) return { label: "黄金", color: "var(--warn)" };
  return { label: "白银", color: "var(--text-dim)" };
}
