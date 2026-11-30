// 测试结果与灵敏度生成结果管理
import { defineStore } from "pinia";
import { generateSensitivity } from "../core/algorithm.js";
import { STORAGE_KEYS, safeGet, safeSet, safeRemove } from "../utils/storage.js";

function isPlainObject(v) {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

/** 结构校验：脏数据整体丢弃，避免运行时崩溃（审查项 B6/E4） */
function isValidStats(s) {
  if (!isPlainObject(s)) return false;
  return Object.values(s).every(
    (v) => isPlainObject(v) && typeof v.hitRate === "number"
  );
}

/** 数值字段安全读取：脏值一律回落到默认值，避免 NaN 污染榜单分数 */
function num(v, fallback = 0) {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function isValidResult(r) {
  if (!isPlainObject(r) || !isPlainObject(r.result)) return false;
  const res = r.result;
  return (
    typeof r.dpi === "number" &&
    ["sens", "adsMult", "adsSens", "sniperSens", "edpi", "score"].every(
      (k) => typeof res[k] === "number"
    )
  );
}

export const useResultsStore = defineStore("results", {
  state: () => ({
    stats: {}, // { aimlab: {...}, aim: {...}, stop: {...}, flick: {...} }
    generated: null, // 算法输出
    resultDpi: null, // 生成时使用的 DPI 快照（结果页展示以快照为准，审查项 B8）
  }),
  actions: {
    /** 提交某测试的统计结果 */
    submitTest(type, stat) {
      this.stats[type] = stat;
      safeSet(STORAGE_KEYS.stats, this.stats);
    },
    /**
     * micro 结果并入 stop（加权合并，审查项 B9）：
     * stop 命中样本量通常较大，按样本数加权避免简单平均失真。
     * 耗时与反应时间按样本量同步合并，保证排行榜速度分口径一致。
     */
    submitMicro(stat) {
      const prev = this.stats.stop;
      const curN = stat.samples || 0;
      const prevN = prev?.samples || 0;
      if (prev && prevN + curN > 0) {
        const total = prevN + curN;
        const w = (prevN / total) * 100;
        const c = (curN / total) * 100;
        this.submitTest("stop", {
          hitRate: Math.round((prev.hitRate * prevN + stat.hitRate * curN) / total),
          avgError: (prev.avgError * prevN + stat.avgError * curN) / total,
          samples: total,
          duration: num(prev.duration) + num(stat.duration),
          firstHitMs: num(prev.firstHitMs) || num(stat.firstHitMs),
          avgReactionMs:
            num(prev.avgReactionMs) * w + num(stat.avgReactionMs) * c,
        });
      } else {
        this.submitTest("stop", stat);
      }
    },
    /** 基于全部已提交数据生成灵敏度（记录 DPI 快照） */
    generate(dpi) {
      const d = Number(dpi) || 800;
      this.generated = generateSensitivity(this.stats, d);
      this.resultDpi = d;
      safeSet(STORAGE_KEYS.result, { dpi: d, result: this.generated });
      return this.generated;
    },
    loadFromStorage() {
      const s = safeGet(STORAGE_KEYS.stats);
      if (isValidStats(s)) this.stats = s;
      const r = safeGet(STORAGE_KEYS.result);
      if (isValidResult(r)) {
        this.generated = r.result;
        this.resultDpi = r.dpi;
      }
    },
    reset() {
      this.stats = {};
      this.generated = null;
      this.resultDpi = null;
      safeRemove(STORAGE_KEYS.stats);
      safeRemove(STORAGE_KEYS.result);
    },
  },
});
