// 认证流程单元测试：覆盖校验规则、演示登录、错误提示、注册与会话清理。
// 使用内存版 localStorage，避免污染真实浏览器数据。
import test from "node:test";
import assert from "node:assert/strict";
import { createPinia, setActivePinia } from "pinia";

const memory = new Map();
globalThis.localStorage = {
  getItem: (k) => (memory.has(k) ? memory.get(k) : null),
  setItem: (k, v) => memory.set(k, String(v)),
  removeItem: (k) => memory.delete(k),
};

const {
  useAuthStore,
  validateUsername,
  validatePassword,
  validateDisplayName,
} = await import("./auth.js");

function freshStore() {
  memory.clear();
  setActivePinia(createPinia());
  return useAuthStore();
}

test("用户名校验：空值、长度、空格与合法输入", () => {
  assert.match(validateUsername(""), /请输入/);
  assert.match(validateUsername("ab"), /3–20/);
  assert.match(validateUsername("a b c"), /空格/);
  assert.equal(validateUsername("demo"), "");
});

test("密码与昵称校验", () => {
  assert.match(validatePassword(""), /请输入/);
  assert.match(validatePassword("12345"), /6–32/);
  assert.equal(validatePassword("demo1234"), "");
  assert.match(validateDisplayName("  "), /请输入/);
  assert.equal(validateDisplayName("演示玩家"), "");
});

test("演示账号登录成功并持久化会话", async () => {
  const auth = freshStore();
  const ok = await auth.login({ username: "demo", password: "demo1234" });
  assert.equal(ok, true);
  assert.equal(auth.isAuthenticated, true);
  assert.equal(auth.displayName, "演示玩家");
  assert.equal(auth.initial, "演");
  assert.ok(memory.has("val-sens-auth-session-v1"));

  // 重新创建 store 模拟刷新页面，会话应自动恢复
  setActivePinia(createPinia());
  assert.equal(useAuthStore().isAuthenticated, true);
});

test("错误密码给出明确提示且不建立会话", async () => {
  const auth = freshStore();
  const ok = await auth.login({ username: "demo", password: "wrongpass" });
  assert.equal(ok, false);
  assert.equal(auth.isAuthenticated, false);
  assert.match(auth.error, /密码不正确/);
});

test("不存在的账号给出提示", async () => {
  const auth = freshStore();
  const ok = await auth.login({ username: "nobody", password: "123456" });
  assert.equal(ok, false);
  assert.match(auth.error, /账号不存在/);
});

test("注册后自动登录，重复用户名被拒绝", async () => {
  const auth = freshStore();
  const ok = await auth.register({
    username: "tester",
    password: "secret123",
    displayName: "测试玩家",
  });
  assert.equal(ok, true);
  assert.equal(auth.displayName, "测试玩家");

  auth.logout();
  assert.equal(auth.isAuthenticated, false);
  assert.equal(memory.has("val-sens-auth-session-v1"), false);

  const again = await auth.register({
    username: "tester",
    password: "secret123",
    displayName: "另一个",
  });
  assert.equal(again, false);
  assert.match(auth.error, /已被占用/);
});
