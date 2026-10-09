<template>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="logo">无畏契约<span>SENS</span></div>
      <div class="logo-sub">自由练枪 · 专属灵敏度生成器</div>
      <button
        class="nav-item"
        :class="{ active: view === 'practice' }"
        @click="view = 'practice'"
      >
        自由练枪
      </button>
      <button
        class="nav-item"
        :class="{ active: view === 'setup' }"
        @click="view = 'setup'"
      >
        参数设置
      </button>
      <button
        class="nav-item"
        :class="{ active: view === 'test' }"
        @click="view = 'test'"
      >
        灵敏度测试
      </button>
      <div style="flex: 1"></div>
      <div style="padding: 0 20px 8px; font-size: 11px; color: var(--text-dim)">
        v{{ appVersion }} · 训练 / 测试双模式
      </div>
    </aside>

    <main class="main-area">
      <!-- 首次使用引导（UX-4） -->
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
          <button class="btn ghost sm" @click="introDone = true">知道了</button>
          <button class="btn sm" @click="startTestFlow">立即开始</button>
        </div>
      </div>

      <template v-if="view === 'setup'">
        <DpiSettings />
        <div class="card start-card">
          <p class="start-desc">调试好鼠标参数与准星后，选择你要进行的操作</p>
          <div class="start-actions">
            <button class="btn big ghost" @click="view = 'practice'">进入自由练枪</button>
            <button class="btn big" @click="view = 'test'">开始灵敏度测试</button>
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
    </main>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from "vue";
import DpiSettings from "./components/DpiSettings.vue";
import PracticeHub from "./components/PracticeHub.vue";
import TestWizard from "./components/TestWizard.vue";
import ResultPanel from "./components/ResultPanel.vue";
import { useResultsStore } from "./stores/results.js";
import { STORAGE_KEYS, safeGet, safeSet } from "./utils/storage.js";

const results = useResultsStore();

// 版本号单一来源 = package.json（vite define 注入，审查项 S3）
const appVersion = ref(
  typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "0.0.0"
);

// 记住上次所在视图（UX-4）
const VALID_VIEWS = ["setup", "practice", "test"];
const view = ref(VALID_VIEWS.includes(safeGet(STORAGE_KEYS.lastView)) ? safeGet(STORAGE_KEYS.lastView) : "setup");
watch(view, (v) => safeSet(STORAGE_KEYS.lastView, v));

// 首启引导标记（UX-4）
const introDone = ref(safeGet(STORAGE_KEYS.introDone) === true);
watch(introDone, (v) => safeSet(STORAGE_KEYS.introDone, v));

onMounted(() => {
  results.loadFromStorage();
  window.valSens
    ?.getAppInfo()
    .then((info) => {
      if (info?.version) appVersion.value = info.version;
    })
    .catch(() => {
      /* IPC 不可用时沿用构建版本号（审查项 E5） */
    });
});

function startTestFlow() {
  introDone.value = true;
  view.value = "test";
}

/**
 * 从结果页重新练枪：清空旧进度，避免 TestWizard 因数据已满
 * 直接跳到完成页造成“需要二次确认”的别扭流程（审查项 C1）
 */
function onGotoTest() {
  results.reset();
  view.value = "test";
}
</script>
