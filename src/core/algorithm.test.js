// 灵敏度算法单元测试（审查项 Q4），node:test 运行（零额外依赖）
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { generateSensitivity, TEST_META, DEFAULT_TARGET_EDPI } from "./algorithm.js";

describe("TEST_META 权重单一数据源", () => {
  it("应恰好包含 4 个测试科目（micro 不参与灵敏度测试）", () => {
    assert.equal(Object.keys(TEST_META).length, 4);
    assert.equal(TEST_META.micro, undefined);
  });

  it("权重合计应为 1（消除 WEIGHTS 与 META 不一致）", () => {
    const sum = Object.values(TEST_META).reduce((acc, m) => acc + m.weight, 0);
    assert.ok(Math.abs(sum - 1) < 1e-9, `权重合计应为 1，实际 ${sum}`);
  });

  it("权重均为 (0,1) 区间的有限数", () => {
    for (const meta of Object.values(TEST_META)) {
      assert.ok(meta.weight > 0 && meta.weight < 1 && Number.isFinite(meta.weight));
    }
  });
});

describe("generateSensitivity", () => {
  it("空数据也能生成合规结果（不崩溃）", () => {
    const r = generateSensitivity({}, 800);
    assert.ok(r.sens >= 0.01 && r.sens <= 10);
    assert.ok(r.advice && r.advice.length > 0);
  });

  it("结果字段齐全且为数值", () => {
    const stats = {
      aimlab: { hitRate: 85, overshoot: 0.1, samples: 60 },
      aim: { hitRate: 80, samples: 5 },
      stop: { hitRate: 80, avgError: 3, samples: 4 },
      flick: { hitRate: 70, samples: 8 },
    };
    const r = generateSensitivity(stats, 800);
    for (const key of ["sens", "adsMult", "adsSens", "sniperSens", "edpi", "score"]) {
      assert.ok(Number.isFinite(r[key]), `${key} 应为有限数`);
    }
    assert.equal(typeof r.advice, "string");
  });

  it("EDPI = DPI × 主灵敏度（取整）", () => {
    const r = generateSensitivity({}, 1600);
    assert.equal(r.edpi, Math.round(1600 * r.sens));
  });

  it("基准灵敏度 = 目标EDPI/DPI；DPI=0 时兜底 800", () => {
    const r = generateSensitivity({}, 0);
    // edpi 必须由兜底 dpi(800) 计算，而非原始 dpi(0)，否则会得 0
    assert.ok(r.edpi > 0, "dpi=0 时 edpi 不应为 0");
    assert.equal(r.edpi, Math.round(r.sens * 800));
    // round2 取整误差允许 ±6（sens 两位小数 * 800 最多差 4）
    assert.ok(Math.abs(r.edpi - DEFAULT_TARGET_EDPI) <= 6);
  });

  it("满分数据（score≈100）自动启用 0.9 开镜倍率", () => {
    const full = {
      aimlab: { hitRate: 100, overshoot: 0, samples: 120 },
      aim: { hitRate: 100, samples: 5 },
      stop: { hitRate: 100, avgError: 0, samples: 4 },
      flick: { hitRate: 100, samples: 8 },
    };
    const r = generateSensitivity(full, 800);
    assert.ok(Math.abs(r.score - 100) < 1e-6);
    assert.equal(r.adsMult, 0.9);
    assert.ok(r.adsSens >= 0.01);
  });

  it("灵敏度始终被钳制在合规区间 [0.01, 10]", () => {
    for (let dpi = 400; dpi <= 6400; dpi *= 2) {
      const r = generateSensitivity({}, dpi);
      assert.ok(r.sens >= 0.01 && r.sens <= 10, `dpi=${dpi} sens=${r.sens}`);
    }
  });
});
