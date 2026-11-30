<template>
  <div class="app-shell">
    <div v-if="navOpen" class="nav-backdrop" @click="navOpen = false"></div>

    <aside class="sidebar" :class="{ open: navOpen }">
      <div class="sidebar-head">
        <div>
          <div class="logo">无畏契约<span>SENS</span></div>
          <div class="logo-sub">自由练枪 · 专属灵敏度生成器</div>
        </div>
        <button class="nav-close" type="button" aria-label="关闭菜单" @click="navOpen = false">✕</button>
      </div>

      <nav class="nav-list" aria-label="主导航">
        <button
          class="nav-item"
          :class="{ active: view === 'practice' }"
          type="button"
          @click="setView('practice')"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></svg>
          自由练枪
        </button>
        <button
          class="nav-item"
          :class="{ active: view === 'setup' }"
          type="button"
          @click="setView('setup')"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /><circle cx="9" cy="6" r="2" /><circle cx="15" cy="12" r="2" /><circle cx="8" cy="18" r="2" /></svg>
          参数设置
        </button>
        <button
          class="nav-item"
          :class="{ active: view === 'test' }"
          type="button"
          @click="setView('test')"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" /></svg>
          灵敏度测试
        </button>
        <button
          class="nav-item"
          :class="{ active: view === 'rank' }"
          type="button"
          @click="setView('rank')"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 21V10M12 21V4M16 21v-7M20 21H4" /></svg>
          排行榜
        </button>
      </nav>

      <div class="sidebar-foot">
        <div class="sidebar-status">
          <span class="status-dot"></span>
          本地计算 · 仅榜单分数上云
        </div>
        <div class="sidebar-version">v{{ appVersion }} · 训练 / 测试双模式</div>
      </div>
    </aside>

    <div class="content-shell">
      <header class="topbar">
        <div class="topbar-left">
          <button class="menu-toggle" type="button" aria-label="打开菜单" @click="navOpen = true">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
          <div class="crumb">
            <span>VAL SENS LAB</span>
            <i>/</i>
            <b>{{ viewTitle }}</b>
          </div>
        </div>

        <div class="topbar-right">
          <template v-if="auth.isAuthenticated">
            <div class="user-chip" :title="`已登录：${auth.displayName}`">
              <span class="avatar">{{ auth.initial }}</span>
              <span class="user-name">{{ auth.displayName }}</span>
              <span class="user-badge">已登录</span>
            </div>
            <button class="btn ghost sm" type="button" @click="onLogout">退出</button>
          </template>
          <button v-else class="btn ghost sm login-entry" type="button" @click="showAuth = true">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h5v16h-5M10 8l4 4-4 4M4 12h10" /></svg>
            登录 / 注册
          </button>
        </div>
      </header>

      <main class="main-area">
        <HeroBanner
          v-if="view === 'setup'"
          @start="startTestFlow"
          @practice="setView('practice')"
        />

        <!-- 首次使用引导 -->
        <div v-if="!introDone" class="card intro-card">
          <div>
            <b>三步获得你的专属灵敏度</b>
            <div class="intro-steps">
              <span><b>1</b> 在「参数设置」确认你的鼠标 DPI 与准星</span>
              <span><b>2</b> 进入「灵敏度测试」完成 4 科练枪</span>
              <span><b>3</b> 一键领取并复制结果，游戏内直接应用</span>
            </div>
          </div>
          <div class="intro-actions">
            <button class="btn ghost sm" type="button" @click="introDone = true">知道了</button>
            <button class="btn sm" type="button" @click="startTestFlow">立即开始</button>
          </div>
        </div>

        <template v-if="view === 'setup'">
          <DpiSettings />
          <div class="card start-card">
            <p class="start-desc">调试好鼠标参数与准星后，选择你要进行的操作</p>
            <div class="start-actions">
              <button class="btn big ghost" type="button" @click="setView('practice')">进入自由练枪</button>
              <button class="btn big" type="button" @click="setView('test')">开始灵敏度测试</button>
            </div>
          </div>
        </template>

        <template v-else-if="view === 'practice'">
          <PracticeHub />
        </template>

        <template v-else-if="view === 'test'">
          <TestWizard @claim="view = 'result'" />
        </template>

        <template v-else-if="view === 'result'">
          <ResultPanel @goto-test="onGotoTest" />
        </template>

        <template v-else-if="view === 'rank'">
          <Leaderboard />
        </template>
      </main>
    </div>

    <AuthModal :open="showAuth" @close="showAuth = false" @success="onLoginSuccess" />

    <Transition name="toast">
      <div v-if="toast" class="toast" role="status">{{ toast }}</div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from "vue";
import DpiSettings from "./components/DpiSettings.vue";
import PracticeHub from "./components/PracticeHub.vue";
import TestWizard from "./components/TestWizard.vue";
import ResultPanel from "./components/ResultPanel.vue";
import HeroBanner from "./components/HeroBanner.vue";
import AuthModal from "./components/AuthModal.vue";
import Leaderboard from "./components/Leaderboard.vue";
import { useResultsStore } from "./stores/results.js";
import { useAuthStore } from "./stores/auth.js";
import { STORAGE_KEYS, safeGet, safeSet } from "./utils/storage.js";

const results = useResultsStore();
const auth = useAuthStore();

// 版本号单一来源 = package.json（vite define 注入，审查项 S3）
const appVersion = ref(
  typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "0.0.0"
);

// 记住上次所在视图（UX-4）
const VALID_VIEWS = ["setup", "practice", "test"];
const view = ref(
  VALID_VIEWS.includes(safeGet(STORAGE_KEYS.lastView))
    ? safeGet(STORAGE_KEYS.lastView)
    : "setup"
);
watch(view, (v) => safeSet(STORAGE_KEYS.lastView, v));

// 首启引导标记（UX-4）
const introDone = ref(safeGet(STORAGE_KEYS.introDone) === true);
watch(introDone, (v) => safeSet(STORAGE_KEYS.introDone, v));

// 界面状态
const navOpen = ref(false);
const showAuth = ref(false);
const toast = ref("");
let toastTimer = 0;

const VIEW_TITLES = {
  setup: "参数设置",
  practice: "自由练枪",
  test: "灵敏度测试",
  result: "结果报告",
  rank: "竞技排行榜",
};
const viewTitle = computed(() => VIEW_TITLES[view.value] || "控制台");

function notify(message) {
  toast.value = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.value = "";
  }, 2600);
}

function setView(next) {
  view.value = next;
  navOpen.value = false;
}

function startTestFlow() {
  introDone.value = true;
  view.value = "test";
}

function onLoginSuccess(user) {
  notify(`欢迎回来，${user?.displayName || "玩家"}`);
}

function onLogout() {
  auth.logout();
  notify("已退出登录");
}

/**
 * 从结果页重新练枪：清空旧进度，避免 TestWizard 因数据已满
 * 直接跳到完成页造成“需要二次确认”的别扭流程（审查项 C1）
 */
function onGotoTest() {
  results.reset();
  view.value = "test";
}

onMounted(() => {
  results.loadFromStorage();
  auth.restore();
  window.valSens
    ?.getAppInfo()
    .then((info) => {
      if (info?.version) appVersion.value = info.version;
    })
    .catch(() => {
      /* IPC 不可用时沿用构建版本号（审查项 E5） */
    });
});

onBeforeUnmount(() => clearTimeout(toastTimer));
</script>
