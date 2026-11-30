// localStorage 安全读写封装
// 统一 try/catch（隐私模式 / 配额超限 / 存储被禁用）与 JSON 解析防御，
// 所有 store 的持久化统一走这里，杜绝“存储异常中断用户流程”（审查项 E1/B6）。

export const STORAGE_KEYS = {
  stats: "val-sens-stats-v1",
  result: "val-sens-result-v1",
  settings: "val-sens-settings-v1",
  presets: "val-sens-presets-v1",
  lastSens: "val-sens-lastsen-v1",
  lastView: "val-sens-lastview-v1",
  introDone: "val-sens-intro-done-v1",
  authSession: "val-sens-auth-session-v1", // 当前登录会话
  authUsers: "val-sens-auth-users-v1", // 本地演示账号表（仅前端流程演示）
  playerKey: "val-sens-player-key-v1", // 排行榜设备标识（用于去重，只保留最高分）
  rankNickname: "val-sens-rank-nickname-v1", // 排行榜昵称
};

export function safeGet(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

export function safeSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function safeRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* 忽略 */
  }
}

/** 生成唯一 ID（预设等场景），带非安全上下文兜底 */
export function uid() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id_${Date.now()}_${Math.floor(Math.random() * 1e9).toString(36)}`;
}
