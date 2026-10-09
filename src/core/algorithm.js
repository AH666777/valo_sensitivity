// 灵敏度智能生成算法（核心）
// 基于各测试数据加权计算，输出无畏契约合规灵敏度。
// 权重单一数据源 = TEST_META（审查项 Q1）：
//   AimLab 跟枪 40%、定点瞄准 30%、急停 20%、转视角 10%。
import { SENS_MIN, SENS_MAX } from "../stores/settings.js";

export const DEFAULT_TARGET_EDPI = 300; // 主流玩家常用 eDPI 基准

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const round2 = (v) => Math.round(v * 100) / 100;

// 生成测试场景文案（灵敏度测试专用，4 科；micro 归入急停同类操作，
// 仅存在于自由练枪，权重 = 0）
export const TEST_META = {
  aimlab: {
    name: "跟枪练习",
    weight: 0.4,
    desc: "练枪科目一 · 移动靶匀速/变速移动，鼠标触碰即命中，无需点击",
  },
  aim: {
    name: "瞄准练习",
    weight: 0.3,
    desc: "练枪科目二 · 静态多点位连续索敌，命中即消失，全部命中即完成",
  },
  stop: {
    name: "急停练习",
    weight: 0.2,
    desc: "练枪科目三 · 靶位移动后急停，模拟急停开镜/急停开枪的制动精度",
  },
  flick: {
    name: "转视角练习",
    weight: 0.1,
    desc: "练枪科目四 · 模拟转身防背身、大范围转移视角场景",
  },
};

// 自由练枪场景文案（训练专用，不参与灵敏度测试；micro 单独提供，不入测试权重）
export const PRACTICE_META = {
  aimlab: { name: "跟枪练习", desc: "移动靶匀速/变速移动，鼠标触碰即命中，无需点击，适合热身与跟枪手感训练" },
  aim: { name: "瞄准练习", desc: "静态多点位连续索敌，命中即消失，锻炼定点定位与快速索敌" },
  stop: { name: "急停练习", desc: "模拟急停开镜、急停开枪的瞬间制动精度，锻炼身法控制" },
  micro: { name: "微调练习", desc: "模拟爆头线微调、peek 探身微调场景，强化低灵敏度下的细操作" },
  flick: { name: "转视角练习", desc: "模拟转身防背身、大范围转移视角场景，锻炼大范围甩枪" },
};

// 各测试对灵敏度的修正系数（>1 提升灵敏度，<1 降低灵敏度）
function correction(stats) {
  let k = 1;
  const hints = [];

  // AimLab 跟枪：偏快(过冲多)则降低，偏慢(脱靶高)则提升
  if (stats.aimlab) {
    const { hitRate = 80, overshoot = 0 } = stats.aimlab;
    if (overshoot > 0.35) {
      k *= 1 - (overshoot - 0.35) * 0.4;
      hints.push("跟枪存在明显过冲，已适当降低灵敏度以提升跟枪稳定度");
    } else if (hitRate < 70) {
      k *= 1 + ((70 - hitRate) / 100) * 0.3;
      hints.push("跟枪命中偏低、跟枪断层，已小幅提升灵敏度");
    }
  }

  // 定点瞄准：命中率低(定位慢)则提升
  if (stats.aim) {
    const { hitRate = 80 } = stats.aim;
    if (hitRate < 65) {
      k *= 1 + ((65 - hitRate) / 100) * 0.35;
      hints.push("定点瞄准定位偏慢，已小幅提升灵敏度以加快定位");
    }
  }

  // 急停：制动偏差大(过冲)则降低
  if (stats.stop) {
    const { hitRate = 80, avgError = 0 } = stats.stop;
    if (hitRate < 60 || avgError > 8) {
      k *= 0.96;
      hints.push("急停制动存在偏差，已微调降低灵敏度保证急停精度");
    } else if (hitRate >= 85 && avgError <= 3) {
      k *= 1.02;
      hints.push("急停控制精准，可在该基础上略作提升保持机动性");
    }
  }

  // 转视角：大范围移动命中率低(转动不足)则提升
  if (stats.flick) {
    const { hitRate = 80 } = stats.flick;
    if (hitRate < 55) {
      k *= 1 + ((55 - hitRate) / 100) * 0.4;
      hints.push("大范围转视角偏吃力，已提升灵敏度增强机动性");
    } else if (hitRate >= 90) {
      k *= 0.98;
      hints.push("转视角略快导致过度甩动，已微调降低灵敏度");
    }
  }

  return { k: clamp(k, 0.6, 1.5), hints };
}

// 综合命中得分（0-100，仅统计已提交科目，按 TEST_META 权重加权）
function overallScore(stats) {
  let score = 0;
  let wsum = 0;
  for (const [key, meta] of Object.entries(TEST_META)) {
    if (stats[key] && typeof stats[key].hitRate === "number") {
      score += meta.weight * stats[key].hitRate;
      wsum += meta.weight;
    }
  }
  return wsum > 0 ? score / wsum : 0;
}

/**
 * 生成最终灵敏度
 * @param {object} stats 各测试统计 { aimlab, aim, stop, flick }
 * @param {number} dpi 鼠标 DPI
 * @returns {object} 主灵敏度 / 开镜倍率 / 狙击灵敏度 / EDPI / 建议
 */
export function generateSensitivity(stats, dpi) {
  const { k, hints } = correction(stats || {});
  const score = overallScore(stats || {});

  // DPI 合法性归一：非法/0 值时统一兜底 800，后续 edpi 等计算都用归一值，
  // 避免出现 edpi=0 或 NaN（单元测试捕获到的问题）
  const safeDpi = Math.max(1, Math.round(Number(dpi) || 800));

  // 基准灵敏度：目标 eDPI ÷ DPI（覆盖全域 DPI，无固定限制）
  const baseSens = DEFAULT_TARGET_EDPI / safeDpi;
  let sens = clamp(baseSens * k, SENS_MIN, SENS_MAX);
  sens = round2(sens);

  // 开镜灵敏度倍率（无畏契约默认 1.0，爆头线微调建议 0.9）
  const adsMult = round2(score >= 85 && sens >= 0.3 ? 0.9 : 1.0);
  const adsSens = round2(clamp(sens * adsMult, SENS_MIN, SENS_MAX));
  const edpi = Math.round(safeDpi * sens);

  const advice = buildAdvice({ score, hints, sens, adsSens, edpi, dpi: safeDpi, adsMult });

  return {
    sens, // 主灵敏度
    adsMult, // 开镜灵敏度倍率
    adsSens, // 开镜灵敏度
    sniperSens: adsSens, // 狙击镜灵敏度（与开镜一致）
    edpi,
    score: round2(score),
    advice,
  };
}

function buildAdvice({ score, hints, sens, adsSens, edpi, dpi, adsMult }) {
  const lines = [];
  if (score >= 85) lines.push("整体手感适配优秀，该灵敏度可直接应用并保持稳定练习。");
  else if (score >= 70) lines.push("整体手感良好，建议在游戏中按本结果应用后做 10 分钟热身对枪验证。");
  else lines.push("当前测试命中偏低，建议应用结果后在训练场专项练习跟枪与定位 15 分钟。");
  lines.push(...hints);
  lines.push(
    `已按 DPI ${Math.round(Number(dpi) || 800)} 联动换算 EDPI=${edpi}，主灵敏度 ${sens.toFixed(2)}，开镜倍率 ${adsMult.toFixed(2)}（开镜/狙击 ${adsSens.toFixed(2)}）。`
  );
  return lines.join("");
}
