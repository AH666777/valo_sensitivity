<template>
  <div>
    <!-- 练枪进度 -->
    <div class="card">
      <h3>
        练枪进度
        <span class="tag">线性引导</span>
      </h3>
      <div v-if="stepIndex > 0 && !allDone" class="wizard-resume">
        <span>检测到上次测试进度（已完成 {{ stepIndex }} / {{ steps.length }} 项），可继续测试、点击步骤卡重测单项，或清空重测</span>
        <button class="btn sm ghost" @click="restart">清空进度重测</button>
      </div>
      <div class="wizard-steps">
        <div
          v-for="(step, i) in steps"
          :key="step.type"
          class="wizard-step"
          :class="{ done: i < stepIndex, active: i === stepIndex && !allDone, locked: i > stepIndex, clickable: i < stepIndex }"
          :title="i < stepIndex ? '点击可重测该项' : ''"
          @click="onStepClick(i)"
        >
          <div class="step-head">
            <span class="step-index">{{ ordinals[i] }}</span>
            <span class="step-check" v-if="i < stepIndex">{{ allDone ? "已完成" : "已完·重测" }}</span>
          </div>
          <div class="step-name">{{ TEST_META[step.type].name }}</div>
          <div class="step-weight">权重 {{ weightOf(step.type) }}</div>
        </div>
      </div>
      <div class="wizard-bar">
        <div class="wizard-bar-fill" :style="{ width: progressPct + '%' }"></div>
      </div>
      <p class="wizard-tip">
        <template v-if="allDone">全部练枪科目已完成，可以领取专属灵敏度了；也可点击上方已完成步骤单独重测</template>
        <template v-else>当前第 {{ stepIndex + 1 }} / {{ steps.length }} 项 · {{ TEST_META[currentType].name }}</template>
      </p>
    </div>

    <!-- 当前练枪科目 -->
    <TestCanvas
      v-if="!allDone"
      :key="currentType + '-' + canvasSeq"
      :type="currentType"
      @finished="onFinished"
    />

    <!-- 全部完成 -->
    <div v-else class="card done-card">
      <div class="done-icon">已完</div>
      <div class="done-title">恭喜你已完成全部练枪测试</div>
      <div class="done-sub">四科数据已采集完毕，点击下方按钮领取你的专属无畏契约灵敏度</div>
      <div class="done-actions">
        <button class="btn" @click="claimSensitivity">领取您的专属无畏契约灵敏度</button>
        <button class="btn ghost" @click="restart">清空重新练枪</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from "vue";
import TestCanvas from "./TestCanvas.vue";
import { TEST_META } from "../core/algorithm.js";
import { useResultsStore } from "../stores/results.js";
import { useSettingsStore } from "../stores/settings.js";

const emit = defineEmits(["claim"]);

const results = useResultsStore();
const settings = useSettingsStore();

// 线性练枪科目队列（按权重排序）
const steps = [{ type: "aimlab" }, { type: "aim" }, { type: "stop" }, { type: "flick" }];
const ordinals = ["第一项", "第二项", "第三项", "第四项"];

// 定位到第一个缺少数据的科目（不假设已完成项必须连续，审查项 UX-1）
function firstMissingIndex() {
  const missing = steps.findIndex((s) => !results.stats[s.type]);
  return missing === -1 ? steps.length : missing;
}
const stepIndex = ref(firstMissingIndex());

// 重测/重启同一科目时强制重挂 TestCanvas，确保状态完全重置
const canvasSeq = ref(0);

const allDone = computed(() => stepIndex.value >= steps.length);
const currentType = computed(() => (allDone.value ? null : steps[stepIndex.value].type));
const progressPct = computed(() => Math.round((stepIndex.value / steps.length) * 100));

function weightOf(type) {
  return Math.round((TEST_META[type]?.weight ?? 0) * 100) + "%";
}

function onFinished() {
  // 重测某项后重新定位：若全部存在则进入完成页，否则继续第一个缺失科目
  stepIndex.value = firstMissingIndex();
  canvasSeq.value += 1;
}

/** 点击已完成步骤可回退重测（UX-1）；未完成/锁定步骤忽略 */
function onStepClick(i) {
  if (i >= stepIndex.value) return;
  stepIndex.value = i;
  canvasSeq.value += 1;
}

function claimSensitivity() {
  const r = results.generate(settings.dpi);
  settings.setLastSens(r.sens);
  emit("claim");
}

function restart() {
  results.reset();
  stepIndex.value = 0;
  canvasSeq.value += 1;
}
</script>
