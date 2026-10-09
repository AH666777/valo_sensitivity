// settings store 单元测试（审查项 Q4）：预设健壮性 / 输入边界 / lastSens 持久化
// 使用 node:test + pinia（内存 localStorage），零额外测试依赖
import { describe, it, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createPinia, setActivePinia } from "pinia";
import { STORAGE_KEYS } from "../utils/storage.js";

// Node 环境无 localStorage，注入内存实现
const memory = new Map();
globalThis.localStorage = {
  getItem: (k) => (memory.has(k) ? memory.get(k) : null),
  setItem: (k, v) => memory.set(k, String(v)),
  removeItem: (k) => memory.delete(k),
  clear: () => memory.clear(),
};

let settingsStore;
let DPI_MIN;
let DPI_MAX;

describe("settings store", () => {
  before(async () => {
    setActivePinia(createPinia());
    const mod = await import("./settings.js");
    settingsStore = mod.useSettingsStore();
    DPI_MIN = mod.DPI_MIN;
    DPI_MAX = mod.DPI_MAX;
  });

  beforeEach(() => {
    memory.clear();
    settingsStore.$reset();
  });

  describe("DPI 输入边界（审查项 E7）", () => {
    it("合法整数原样通过", () => {
      assert.equal(settingsStore.validateDpi("800"), 800);
      assert.equal(settingsStore.validateDpi(1600), 1600);
    });

    it("空值 / 非数值拒绝", () => {
      assert.equal(settingsStore.validateDpi(""), null);
      assert.equal(settingsStore.validateDpi(null), null);
      assert.equal(settingsStore.validateDpi("abc"), null);
    });

    it("越界值被钳制到合规区间并取整", () => {
      assert.equal(settingsStore.validateDpi(0), DPI_MIN);
      assert.equal(settingsStore.validateDpi(1e9), DPI_MAX);
      assert.equal(settingsStore.validateDpi(123.7), 124);
    });
  });

  describe("预设（审查项 E2/E3）", () => {
    it("连续保存两次的预设 ID 互不相同", () => {
      const a = settingsStore.savePreset("A");
      const b = settingsStore.savePreset("B");
      assert.notEqual(a.id, b.id);
      assert.equal(settingsStore.presets.length, 2);
    });

    it("应用旧版预设时缺失的 crosshair 字段被默认值补齐", () => {
      const p = settingsStore.savePreset("基线");
      // 模拟旧版本缺少 crosshair.outline / outlineColor 字段
      const legacy = { id: p.id, name: "旧版", dpi: 2400, crosshair: { color: "#ffffff" } };
      memory.set(STORAGE_KEYS.presets, JSON.stringify([legacy]));
      settingsStore.$reset();

      settingsStore.applyPreset(p.id);
      assert.equal(settingsStore.settings.dpi, 2400);
      assert.equal(settingsStore.settings.crosshair.color, "#ffffff");
      assert.equal(settingsStore.settings.crosshair.outline, true);
      assert.equal(settingsStore.settings.crosshair.outlineColor, "#0f1923");
    });
  });

  describe("lastSens 跨会话持久化（审查项 C3）", () => {
    it("重载 store 后仍恢复上次生成的灵敏度", () => {
      settingsStore.setLastSens(0.42);
      settingsStore.$reset();
      assert.equal(settingsStore.lastSens, 0.42);
    });

    it("非法值回落默认 0.35", () => {
      settingsStore.setLastSens(-1);
      assert.equal(settingsStore.lastSens, 0.35);
    });
  });
});
