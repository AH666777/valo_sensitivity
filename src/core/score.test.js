// 排行榜评分算法单元测试
// 覆盖：维度分计算边界、综合分权重、空数据防护、段位划分
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  accuracyScore,
  reactionScore,
  stabilityScore,
  computeRankScore,
  rankTier,
  RANK_WEIGHTS,
} from "./score.js";

// 一份"表现优秀"的完整数据
const goodStats = {
  aimlab: { hitRate: 92, avgError: 2.1, overshoot: 0.1, samples: 420, duration: 12000 },
  aim: { hitRate: 95, avgError: 1.8, overshoot: 0, samples: 5, duration: 9000 },
  stop: { hitRate: 88, avgError: 2.4, overshoot: 0, samples: 4, duration: 8000 },
  flick: { hitRate: 90, avgError: 3.0, overshoot: 0, samples: 6, duration: 9000 },
};

// 一份"表现较差"的完整数据
const badStats = {
  aimlab: { hitRate: 40, avgError: 14, overshoot: 0.7, samples: 80, duration: 12000 },
  aim: { hitRate: 35, avgError: 15, overshoot: 0, samples: 2, duration: 15000 },
  stop: { hitRate: 30, avgError: 16, overshoot: 0, samples: 1, duration: 10000 },
  flick: { hitRate: 45, avgError: 13, overshoot: 0, samples: 2, duration: 12000 },
};

test("accuracyScore：按科目权重加权，且仅统计已完成科目", () => {
  // 只测满权重科目 → 应等于该科目命中率
  assert.equal(accuracyScore({ aimlab: { hitRate: 80 } }), 80);
  assert.equal(accuracyScore({ aim: { hitRate: 60 } }), 60);

  // 两科按权重归一化（权重重新分配，不被未完成科目稀释）
  const two = accuracyScore({
    aimlab: { hitRate: 100 },
    aim: { hitRate: 50 },
  });
  // (0.4*100 + 0.3*50) / 0.7 = 78.57 → 79
  assert.equal(two, 79);

  // 空数据 → 0
  assert.equal(accuracyScore({}), 0);
  assert.equal(accuracyScore(null), 0);
});

test("accuracyScore：结果恒在 0-100", () => {
  assert.equal(accuracyScore({ aimlab: { hitRate: 150 } }), 100);
  assert.equal(accuracyScore({ aimlab: { hitRate: -20 } }), 0);
});

test("reactionScore：表现好得分高于表现差", () => {
  const good = reactionScore(goodStats);
  const bad = reactionScore(badStats);
  assert.ok(good > bad, `期望 ${good} > ${bad}`);
  assert.ok(good <= 100 && good >= 0);
  assert.ok(bad <= 100 && bad >= 0);
});

test("reactionScore：空数据返回 0，不抛异常", () => {
  assert.equal(reactionScore({}), 0);
  assert.equal(reactionScore(undefined), 0);
});

test("reactionScore：命中速度越快得分越高", () => {
  const fast = reactionScore({
    aim: { hitRate: 80, avgError: 2, samples: 20, duration: 10000 },
  });
  const slow = reactionScore({
    aim: { hitRate: 80, avgError: 2, samples: 5, duration: 10000 },
  });
  assert.ok(fast > slow, `期望 ${fast} > ${slow}`);
});

test("stabilityScore：过冲与偏移都会拉低稳定分", () => {
  const clean = stabilityScore({
    aimlab: { hitRate: 90, avgError: 1, overshoot: 0 },
  });
  const shaky = stabilityScore({
    aimlab: { hitRate: 90, avgError: 1, overshoot: 0.8 },
  });
  const jittery = stabilityScore({
    aim: { hitRate: 90, avgError: 15, overshoot: 0 },
  });
  assert.ok(clean > shaky, `过冲应拉低分数: ${clean} > ${shaky}`);
  assert.ok(clean > jittery, `偏移应拉低分数: ${clean} > ${jittery}`);
});

test("stabilityScore：空数据返回 0", () => {
  assert.equal(stabilityScore({}), 0);
});

test("computeRankScore：综合分按 50/30/20 加权", () => {
  const s = computeRankScore(goodStats);
  const expected = Math.round(
    s.accuracy * 0.5 + s.reaction * 0.3 + s.stability * 0.2
  );
  assert.equal(s.total, expected);
  assert.ok(s.total > 0 && s.total <= 100);
});

test("computeRankScore：优异表现应得高分，糟糕表现应得低分", () => {
  const good = computeRankScore(goodStats);
  const bad = computeRankScore(badStats);
  assert.ok(good.total > 70, `优秀表现应 >70，实际 ${good.total}`);
  assert.ok(bad.total < 50, `糟糕表现应 <50，实际 ${bad.total}`);
  assert.ok(good.total > bad.total);
});

test("computeRankScore：completed 统计已完成科目数", () => {
  assert.equal(computeRankScore(goodStats).completed, 4);
  assert.equal(computeRankScore({ aimlab: { hitRate: 80 } }).completed, 1);
  assert.equal(computeRankScore({}).completed, 0);
  assert.equal(computeRankScore({}).totalSubjects, 4);
});

test("computeRankScore：脏数据不产生 NaN", () => {
  const dirty = {
    aimlab: { hitRate: "abc" },
    aim: { hitRate: NaN },
    stop: { hitRate: 80, avgError: undefined, samples: undefined },
  };
  const s = computeRankScore(dirty);
  assert.ok(Number.isFinite(s.total), `total 必须是有限数，实际 ${s.total}`);
  assert.ok(Number.isFinite(s.avgError));
  assert.ok(Number.isFinite(s.accuracy));
});

test("computeRankScore：空数据总分 0", () => {
  const s = computeRankScore({});
  assert.equal(s.total, 0);
  assert.equal(s.accuracy, 0);
  assert.equal(s.reaction, 0);
  assert.equal(s.stability, 0);
});

test("computeRankScore：result 快照被正确回填", () => {
  const s = computeRankScore(goodStats, { dpi: 1600, sens: 0.42, edpi: 672 });
  assert.equal(s.dpi, 1600);
  assert.equal(s.sens, 0.42);
  assert.equal(s.edpi, 672);
});

test("rankTier：分数段位划分正确", () => {
  assert.equal(rankTier(95).label, "宗师");
  assert.equal(rankTier(80).label, "钻石");
  assert.equal(rankTier(65).label, "铂金");
  assert.equal(rankTier(45).label, "黄金");
  assert.equal(rankTier(10).label, "白银");
  assert.equal(rankTier(0).label, "白银");
});

test("RANK_WEIGHTS：与灵敏度测试权重一致", () => {
  assert.equal(RANK_WEIGHTS.aimlab, 0.4);
  assert.equal(RANK_WEIGHTS.aim, 0.3);
  assert.equal(RANK_WEIGHTS.stop, 0.2);
  assert.equal(RANK_WEIGHTS.flick, 0.1);
});
