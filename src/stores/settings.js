// DPI 与基础参数模块：全局自定义参数系统 + 预设保存
import { defineStore } from "pinia";
import { STORAGE_KEYS, safeGet, safeSet, uid } from "../utils/storage.js";

// 合规区间（匹配 2026 无畏契约版本；来源与免责见 DpiSettings 页面底部）
export const DPI_MIN = 100;
export const DPI_MAX = 32000;
export const SENS_MIN = 0.01;
export const SENS_MAX = 10.0;

const defaults = () => ({
  dpi: 800,
  pollingRate: 1000, // Hz
  rawInput: true, // 原始输入开关
  mouseAccel: false, // 系统鼠标加速开关
  countdownSec: 5, // 默认倒计时 3/5/10
  crosshair: {
    color: "#4ade80",
    thickness: 2,
    length: 6,
    gap: 2,
    dot: true,
    outline: true,
    outlineColor: "#0f1923",
  },
});

function loadPresets() {
  const raw = safeGet(STORAGE_KEYS.presets);
  return Array.isArray(raw) ? raw.filter((p) => p && typeof p === "object") : [];
}

function loadLastSens() {
  const v = safeGet(STORAGE_KEYS.lastSens);
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0.35;
}

/** 深合并默认值与已保存数据，确保嵌套对象（如 crosshair）始终存在 */
export function mergeDefaults(saved) {
  const d = defaults();
  if (!saved || typeof saved !== "object") return d;
  const merged = { ...d, ...saved };
  // 嵌套对象逐字段合并，避免旧数据缺失某字段导致 undefined
  if (saved.crosshair && typeof saved.crosshair === "object") {
    merged.crosshair = { ...d.crosshair, ...saved.crosshair };
  } else {
    merged.crosshair = { ...d.crosshair };
  }
  return merged;
}

export const useSettingsStore = defineStore("settings", {
  state: () => ({
    settings: mergeDefaults(safeGet(STORAGE_KEYS.settings)),
    presets: loadPresets(),
    lastSens: loadLastSens(), // 上次生成的灵敏度（用于 EDPI 联动预览，持久化）
  }),
  getters: {
    dpi: (s) => s.settings.dpi,
    countdownSec: (s) => s.settings.countdownSec ?? 5,
    crosshair: (s) => s.settings.crosshair ?? defaults().crosshair,
    // EDPI 联动预览
    edpiPreview: (s) => Math.round(s.settings.dpi * (s.lastSens || 0.35) * 100) / 100,
  },
  actions: {
    /** 数值合规校验：空值/非有限数拒绝；越界钳制到合法区间（审查项 E7） */
    validateDpi(v) {
      if (v === "" || v == null) return null;
      const n = Number(v);
      if (!Number.isFinite(n)) return null;
      return Math.min(DPI_MAX, Math.max(DPI_MIN, Math.round(n)));
    },
    updateDpi(v) {
      const n = this.validateDpi(v);
      if (n != null) {
        this.settings.dpi = n;
        this.persist();
      }
    },
    setPollingRate(v) {
      this.settings.pollingRate = Number(v) || 1000;
      this.persist();
    },
    toggleRawInput(v) {
      this.settings.rawInput = !!v;
      this.persist();
    },
    toggleMouseAccel(v) {
      this.settings.mouseAccel = !!v;
      this.persist();
    },
    setCountdownSec(v) {
      this.settings.countdownSec = Number(v) || 5;
      this.persist();
    },
    setCrosshair(patch) {
      this.settings.crosshair = { ...this.settings.crosshair, ...patch };
      this.persist();
    },
    persist() {
      safeSet(STORAGE_KEYS.settings, this.settings);
    },
    /** 上次生成灵敏度持久化（审查项 C3），供 EDPI 预览跨会话一致 */
    setLastSens(v) {
      const n = Number(v);
      this.lastSens = Number.isFinite(n) && n > 0 ? n : 0.35;
      safeSet(STORAGE_KEYS.lastSens, this.lastSens);
    },
    /** 预设保存：唯一 ID（审查项 E3），适配个人习惯 */
    savePreset(name) {
      const n = (name || "自定义预设").trim();
      const preset = { id: uid(), name: n, ...this.settings };
      this.presets.push(preset);
      safeSet(STORAGE_KEYS.presets, this.presets);
      return preset;
    },
    /** 应用预设：深合并默认值，旧预设缺失字段自动补齐（审查项 E2） */
    applyPreset(id) {
      const p = this.presets.find((x) => x.id === id);
      if (!p) return;
      const { id: _id, name: _name, ...rest } = p;
      this.settings = mergeDefaults(rest);
      this.persist();
    },
    deletePreset(id) {
      this.presets = this.presets.filter((x) => x.id !== id);
      safeSet(STORAGE_KEYS.presets, this.presets);
    },
  },
});
