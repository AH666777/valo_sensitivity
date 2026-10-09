<template>
  <div>
    <div v-if="generated" class="card">
      <h3>你的专属灵敏度 <span class="tag">无畏契约合规数值</span></h3>
      <div class="result-grid">
        <div class="result-item">
          <div class="label">主灵敏度</div>
          <div class="value">{{ generated.sens.toFixed(2) }}</div>
          <div class="sub">EDPI {{ generated.edpi }}（DPI {{ displayDpi }}）</div>
        </div>
        <div class="result-item">
          <div class="label">开镜灵敏度倍率</div>
          <div class="value">{{ generated.adsMult.toFixed(2) }}</div>
          <div class="sub">开镜灵敏度 {{ generated.adsSens.toFixed(2) }}</div>
        </div>
        <div class="result-item">
          <div class="label">狙击镜灵敏度</div>
          <div class="value">{{ generated.sniperSens.toFixed(2) }}</div>
          <div class="sub">综合得分 {{ generated.score }} 分</div>
        </div>
      </div>

      <!-- DPI 不一致提示 + 一键重算（审查项 B8） -->
      <div v-if="dpiMismatch" class="result-notice">
        <span>当前结果基于 DPI {{ results.resultDpi }} 生成；当前设置已改为 DPI {{ settings.dpi }}。</span>
        <button class="btn sm" @click="recalc">按当前 DPI 重新计算</button>
      </div>

      <!-- 科目得分明细（UX-3） -->
      <div v-if="scoreBars.length" class="score-bars">
        <div class="score-bar-row" v-for="bar in scoreBars" :key="bar.key">
          <span class="score-bar-name">{{ bar.name }} · 权重 {{ bar.weightPct }}</span>
          <div class="score-bar-track">
            <div class="score-bar-fill" :style="{ width: bar.hitRate + '%' }"></div>
          </div>
          <span class="score-bar-val">{{ bar.hitRate }}%</span>
        </div>
      </div>

      <div class="copy-bar">
        <button class="btn sm" @click="copy('主灵敏度 ' + generated.sens.toFixed(2))">复制主灵敏度</button>
        <button class="btn sm ghost" @click="copy('开镜灵敏度倍率 ' + generated.adsMult.toFixed(2))">复制开镜倍率</button>
        <button class="btn sm ghost" @click="copy('狙击灵敏度 ' + generated.sniperSens.toFixed(2))">复制狙击灵敏度</button>
        <button class="btn sm ghost" @click="copyAll">复制全部数值</button>
      </div>

      <div class="advice-box">{{ generated.advice }}</div>

      <div class="done-actions" style="margin-top: 16px; justify-content: flex-start">
        <button class="btn ghost" @click="emit('goto-test')">重新练枪</button>
      </div>
    </div>

    <div v-else class="card">
      <h3>尚未生成灵敏度</h3>
      <p style="color: var(--text-dim); margin-bottom: 12px">
        请先完成全部练枪测试，完成后即可领取你的专属无畏契约灵敏度。
      </p>
      <button class="btn" @click="emit('goto-test')">开始练枪</button>
    </div>

    <div v-if="toast" class="toast">{{ toast }}</div>
  </div>
</template>

<script setup>
import { ref, computed } from "vue";
import { useResultsStore } from "../stores/results.js";
import { useSettingsStore } from "../stores/settings.js";
import { TEST_META } from "../core/algorithm.js";

const emit = defineEmits(["goto-test"]);

const results = useResultsStore();
const settings = useSettingsStore();
const toast = ref("");

const generated = computed(() => results.generated);

// 展示生成时使用的 DPI 快照，避免与当前设置混淆（审查项 B8）
const displayDpi = computed(() => results.resultDpi ?? settings.dpi);
const dpiMismatch = computed(
  () => results.resultDpi != null && settings.dpi !== results.resultDpi
);

// 各科命中率明细（UX-3）
const scoreBars = computed(() => {
  const bars = [];
  for (const [key, meta] of Object.entries(TEST_META)) {
    const st = results.stats?.[key];
    if (st && typeof st.hitRate === "number") {
      bars.push({
        key,
        name: meta.name,
        weightPct: Math.round(meta.weight * 100) + "%",
        hitRate: st.hitRate,
      });
    }
  }
  return bars;
});

function recalc() {
  const r = results.generate(settings.dpi);
  settings.setLastSens(r.sens);
  showToast("已按当前 DPI " + settings.dpi + " 重新计算");
}

/** 桌面版优先走主进程剪贴板（file:// 下可靠），Web 版降级 navigator.clipboard（审查项 B7） */
async function writeClipboard(text) {
  if (window.valSens?.copyText) {
    try {
      const ok = await window.valSens.copyText(text);
      if (ok) return true;
    } catch {
      /* 继续降级 */
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

async function copy(text) {
  const ok = await writeClipboard(text);
  showToast(ok ? "已复制：" + text : "复制失败，请手动复制");
}

function copyAll() {
  if (!generated.value) return;
  const r = generated.value;
  const text = `无畏契约灵敏度配置（无畏契约灵敏度智能生成器）\n主灵敏度: ${r.sens.toFixed(2)}\n开镜灵敏度倍率: ${r.adsMult.toFixed(2)}\n开镜灵敏度: ${r.adsSens.toFixed(2)}\n狙击镜灵敏度: ${r.sniperSens.toFixed(2)}\nEDPI: ${r.edpi}`;
  copy(text);
}

let toastTimer = 0;
function showToast(msg) {
  toast.value = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.value = ""), 2200);
}
</script>
