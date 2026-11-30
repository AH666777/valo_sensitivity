<template>
  <Transition name="modal">
    <div v-if="open" class="modal-backdrop" @mousedown.self="requestClose">
      <div class="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button class="modal-close" type="button" aria-label="关闭" @click="requestClose">✕</button>

        <div class="auth-brand">
          <span class="auth-brand-mark">VS</span>
          <div>
            <div id="auth-title" class="auth-brand-title">VAL SENS LAB</div>
            <div class="auth-brand-sub">登录以保存你的训练档案</div>
          </div>
        </div>

        <div class="auth-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            :aria-selected="mode === 'login'"
            :class="{ active: mode === 'login' }"
            @click="switchMode('login')"
          >
            登录
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="mode === 'register'"
            :class="{ active: mode === 'register' }"
            @click="switchMode('register')"
          >
            注册
          </button>
        </div>

        <form novalidate @submit.prevent="submit">
          <div class="auth-field" :class="{ invalid: !!errors.username }">
            <label for="auth-username">用户名</label>
            <input
              id="auth-username"
              ref="usernameEl"
              v-model.trim="form.username"
              type="text"
              autocomplete="username"
              placeholder="3–20 个字符"
              :aria-invalid="!!errors.username"
              @blur="touch('username')"
              @input="auth.clearError()"
            />
            <span v-if="errors.username" class="auth-error">{{ errors.username }}</span>
          </div>

          <div class="auth-field" :class="{ invalid: !!errors.password }">
            <label for="auth-password">密码</label>
            <div class="auth-password-wrap">
              <input
                id="auth-password"
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                placeholder="6–32 位"
                :aria-invalid="!!errors.password"
                @blur="touch('password')"
                @input="auth.clearError()"
              />
              <button
                class="auth-eye"
                type="button"
                :aria-label="showPassword ? '隐藏密码' : '显示密码'"
                @click="showPassword = !showPassword"
              >
                {{ showPassword ? '隐藏' : '显示' }}
              </button>
            </div>
            <span v-if="errors.password" class="auth-error">{{ errors.password }}</span>
          </div>

          <template v-if="mode === 'register'">
            <div class="auth-field" :class="{ invalid: !!errors.displayName }">
              <label for="auth-nickname">昵称</label>
              <input
                id="auth-nickname"
                v-model.trim="form.displayName"
                type="text"
                placeholder="展示在顶栏的名称"
                :aria-invalid="!!errors.displayName"
                @blur="touch('displayName')"
              />
              <span v-if="errors.displayName" class="auth-error">{{ errors.displayName }}</span>
            </div>
            <div class="auth-field" :class="{ invalid: !!errors.confirm }">
              <label for="auth-confirm">确认密码</label>
              <input
                id="auth-confirm"
                v-model="form.confirm"
                type="password"
                autocomplete="new-password"
                placeholder="再次输入密码"
                :aria-invalid="!!errors.confirm"
                @blur="touch('confirm')"
              />
              <span v-if="errors.confirm" class="auth-error">{{ errors.confirm }}</span>
            </div>
          </template>

          <div v-if="auth.error" class="auth-banner" role="alert">{{ auth.error }}</div>

          <button class="btn auth-submit" type="submit" :disabled="auth.loading">
            <span v-if="auth.loading" class="spinner" aria-hidden="true"></span>
            {{ auth.loading ? (mode === 'login' ? '登录中…' : '注册中…') : (mode === 'login' ? '登录' : '注册并登录') }}
          </button>
        </form>

        <div v-if="mode === 'login'" class="demo-hint">
          <span>演示账号：<code>demo</code> / <code>demo1234</code></span>
          <button type="button" @click="fillDemo">一键填入</button>
        </div>

        <p class="auth-disclaimer">
          演示用途：本流程为纯前端校验，账号信息仅存于当前浏览器，不具备真实身份认证能力。
          请勿使用重要密码。
        </p>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { ref, reactive, watch, nextTick, onMounted, onBeforeUnmount } from "vue";
import {
  useAuthStore,
  validateUsername,
  validatePassword,
  validateDisplayName,
} from "../stores/auth.js";

const props = defineProps({
  open: { type: Boolean, default: false },
});
const emit = defineEmits(["close", "success"]);

const auth = useAuthStore();
const mode = ref("login");
const showPassword = ref(false);
const usernameEl = ref(null);

const form = reactive({ username: "", password: "", displayName: "", confirm: "" });
const errors = reactive({ username: "", password: "", displayName: "", confirm: "" });

const rules = {
  username: (v) => validateUsername(v),
  password: (v) => validatePassword(v),
  displayName: (v) => (mode.value === "register" ? validateDisplayName(v) : ""),
  confirm: (v) => {
    if (mode.value !== "register") return "";
    if (!v) return "请再次输入密码";
    return v === form.password ? "" : "两次输入的密码不一致";
  },
};

function validateField(key) {
  errors[key] = rules[key](form[key]);
  return !errors[key];
}

function touch(key) {
  validateField(key);
}

function clearErrors() {
  Object.keys(errors).forEach((k) => {
    errors[k] = "";
  });
}

function validateAll() {
  const keys = mode.value === "register"
    ? ["username", "password", "displayName", "confirm"]
    : ["username", "password"];
  let ok = true;
  keys.forEach((k) => {
    if (!validateField(k)) ok = false;
  });
  return ok;
}

function resetForm() {
  Object.assign(form, { username: "", password: "", displayName: "", confirm: "" });
  showPassword.value = false;
  clearErrors();
}

function switchMode(next) {
  if (mode.value === next) return;
  mode.value = next;
  auth.clearError();
  clearErrors();
}

function fillDemo() {
  form.username = "demo";
  form.password = "demo1234";
  clearErrors();
  auth.clearError();
}

function requestClose() {
  if (!auth.loading) emit("close");
}

async function submit() {
  if (!validateAll()) return;
  const ok = mode.value === "login"
    ? await auth.login({ username: form.username, password: form.password })
    : await auth.register({
        username: form.username,
        password: form.password,
        displayName: form.displayName,
      });
  if (ok) {
    emit("success", auth.user);
    requestClose();
  }
}

// 用户重新输入时立即清除该字段的旧错误，避免「已改正但仍显示红字」
watch(() => form.username, () => { errors.username = ""; });
watch(() => form.password, () => {
  errors.password = "";
  // 密码变化后确认框可能由一致变为不一致，重新校验
  if (errors.confirm) validateField("confirm");
});
watch(() => form.displayName, () => { errors.displayName = ""; });
watch(() => form.confirm, () => { errors.confirm = ""; });

watch(() => props.open, async (open) => {
  if (open) {
    auth.clearError();
    clearErrors();
    await nextTick();
    usernameEl.value?.focus();
  }
});

function onKeydown(e) {
  if (props.open && e.key === "Escape") requestClose();
}
onMounted(() => window.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => window.removeEventListener("keydown", onKeydown));
</script>
