// 登录状态与认证流程。
// 当前项目没有后端认证接口，默认走「本地演示适配器」：完整实现表单校验、错误提示、
// 加载态与会话持久化，但**不具备真实安全性**（前端无法安全保管凭据）。
// 后续接入后端时，只需在应用入口调用 configureAuthAdapter() 替换为真实实现，
// 组件与 store 的调用方式无需改动。

import { defineStore } from "pinia";
import { STORAGE_KEYS, safeGet, safeSet, safeRemove, uid } from "../utils/storage.js";

// ---------- 表单校验规则（纯函数，便于单测复用） ----------

export function validateUsername(value) {
  const s = String(value ?? "").trim();
  if (!s) return "请输入用户名";
  if (s.length < 3 || s.length > 20) return "用户名长度需为 3–20 个字符";
  if (/\s/.test(s)) return "用户名不能包含空格";
  return "";
}

export function validatePassword(value) {
  const s = String(value ?? "");
  if (!s) return "请输入密码";
  if (s.length < 6 || s.length > 32) return "密码长度需为 6–32 位";
  return "";
}

export function validateDisplayName(value) {
  const s = String(value ?? "").trim();
  if (!s) return "请输入昵称";
  if (s.length > 16) return "昵称不能超过 16 个字符";
  return "";
}

// ---------- 演示适配器 ----------

// 固定的公开演示账号，方便评审直接体验登录流程。
const DEMO_ACCOUNTS = [
  { username: "demo", password: "demo1234", displayName: "演示玩家" },
];

/** 非加密散列，仅用于避免注册密码以明文落盘；绝不可当作安全措施（审查提示 A1） */
function demoHash(password, salt) {
  const str = `${salt}::${password}`;
  let h = 5381;
  for (let i = 0; i < str.length; i += 1) {
    h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  }
  return (h >>> 0).toString(16);
}

function loadUsers() {
  const raw = safeGet(STORAGE_KEYS.authUsers);
  return Array.isArray(raw)
    ? raw.filter((u) => u && typeof u.username === "string" && typeof u.hash === "string")
    : [];
}

function loadSession() {
  const s = safeGet(STORAGE_KEYS.authSession);
  if (!s || typeof s !== "object" || typeof s.username !== "string") return null;
  return s;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 本地演示认证适配器。
 * 对外契约：login / register 均返回 { ok: true, user } 或 { ok: false, error }。
 */
export function createLocalAuthAdapter() {
  return {
    async login({ username, password }) {
      await delay(420); // 模拟网络往返，让加载反馈可见
      const name = String(username ?? "").trim().toLowerCase();

      // 先按用户名识别演示账号：密码错误也要提示「密码不正确」，
      // 否则会错误地告诉用户「账号不存在」，误导排查方向。
      const demo = DEMO_ACCOUNTS.find((a) => a.username === name);
      if (demo) {
        if (demo.password !== String(password ?? "")) {
          return { ok: false, error: "密码不正确，请重新输入" };
        }
        return {
          ok: true,
          user: { id: "demo", username: demo.username, displayName: demo.displayName, demo: true },
        };
      }

      const found = loadUsers().find((a) => a.username === name);
      if (!found) return { ok: false, error: "账号不存在，请先注册或使用演示账号" };
      if (found.hash !== demoHash(String(password ?? ""), found.salt)) {
        return { ok: false, error: "密码不正确，请重新输入" };
      }
      return {
        ok: true,
        user: { id: found.id, username: found.username, displayName: found.displayName },
      };
    },

    async register({ username, password, displayName }) {
      await delay(420);
      const name = String(username ?? "").trim().toLowerCase();
      const users = loadUsers();
      const exists =
        DEMO_ACCOUNTS.some((a) => a.username === name) ||
        users.some((a) => a.username === name);
      if (exists) return { ok: false, error: "该用户名已被占用，请换一个" };

      const salt = uid();
      const record = {
        id: uid(),
        username: name,
        displayName: String(displayName ?? "").trim() || name,
        salt,
        hash: demoHash(String(password ?? ""), salt),
        createdAt: Date.now(),
      };
      users.push(record);
      if (!safeSet(STORAGE_KEYS.authUsers, users)) {
        return { ok: false, error: "本地存储不可用，无法保存注册信息" };
      }
      return {
        ok: true,
        user: { id: record.id, username: record.username, displayName: record.displayName },
      };
    },
  };
}

let adapter = createLocalAuthAdapter();

/**
 * 接入真实后端的扩展点。示例：
 * configureAuthAdapter({
 *   async login({ username, password }) {
 *     const res = await fetch("/api/login", { method: "POST", body: JSON.stringify({ username, password }) });
 *     if (!res.ok) return { ok: false, error: "登录失败" };
 *     return { ok: true, user: await res.json() };
 *   },
 *   async register(payload) { ... },
 * });
 */
export function configureAuthAdapter(next) {
  if (!next || typeof next.login !== "function" || typeof next.register !== "function") {
    throw new Error("认证适配器必须实现 login 与 register 方法");
  }
  adapter = next;
}

// ---------- Pinia store ----------

export const useAuthStore = defineStore("auth", {
  state: () => ({
    user: loadSession(),
    loading: false,
    error: "",
  }),
  getters: {
    isAuthenticated: (s) => !!s.user,
    displayName: (s) => s.user?.displayName || s.user?.username || "",
    initial: (s) =>
      String(s.user?.displayName || s.user?.username || "?").trim().charAt(0).toUpperCase() || "?",
  },
  actions: {
    restore() {
      this.user = loadSession();
    },
    clearError() {
      this.error = "";
    },
    async login(payload) {
      this.error = "";
      this.loading = true;
      try {
        const res = await adapter.login(payload);
        if (!res?.ok) {
          this.error = res?.error || "登录失败，请稍后重试";
          return false;
        }
        this.user = { ...res.user, loginAt: Date.now() };
        safeSet(STORAGE_KEYS.authSession, this.user);
        return true;
      } catch (err) {
        this.error = err?.message || "登录失败，请稍后重试";
        return false;
      } finally {
        this.loading = false;
      }
    },
    async register(payload) {
      this.error = "";
      this.loading = true;
      try {
        const res = await adapter.register(payload);
        if (!res?.ok) {
          this.error = res?.error || "注册失败，请稍后重试";
          return false;
        }
        // 注册成功后自动建立会话，避免用户重复填写
        this.loading = false;
        return await this.login({ username: payload.username, password: payload.password });
      } catch (err) {
        this.error = err?.message || "注册失败，请稍后重试";
        return false;
      } finally {
        this.loading = false;
      }
    },
    logout() {
      this.user = null;
      this.error = "";
      safeRemove(STORAGE_KEYS.authSession);
    },
  },
});
