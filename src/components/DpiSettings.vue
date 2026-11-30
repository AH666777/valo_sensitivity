<template>
  <div>
    <div class="card">
      <h3>基础参数 <span class="tag">动态 DPI 自定义</span></h3>
      <p style="color: var(--text-dim); font-size: 13px; margin-bottom: 14px">
        摒弃固定 1200 DPI 限制，支持 100-32000 全域区间，所有测试与灵敏度计算实时联动刷新。
      </p>

      <div class="field-row">
        <div class="field">
          <label>鼠标 DPI</label>
          <input
            type="number"
            :value="settings.dpi"
            min="100"
            max="32000"
            step="50"
            @change="onDpiChange"
          />
          <span class="hint">有效区间 100 ~ 32000</span>
        </div>

        <div class="field">
          <label>鼠标回报率（Hz）</label>
          <select v-model.number="pollingRateModel">
            <option :value="125">125 Hz</option>
            <option :value="500">500 Hz</option>
            <option :value="1000">1000 Hz</option>
            <option :value="2000">2000 Hz</option>
            <option :value="4000">4000 Hz</option>
            <option :value="8000">8000 Hz</option>
          </select>
        </div>

        <div class="field" style="justify-content: flex-end">
          <label class="switch">
            <input type="checkbox" :checked="settings.rawInput" @change="settings.toggleRawInput($event.target.checked)" />
            <span class="track"></span>
            原始输入
          </label>
        </div>

        <div class="field" style="justify-content: flex-end">
          <label class="switch">
            <input type="checkbox" :checked="settings.mouseAccel" @change="settings.toggleMouseAccel($event.target.checked)" />
            <span class="track"></span>
            系统鼠标加速
          </label>
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label>测试倒计时（秒）</label>
          <select v-model.number="countdownModel">
            <option :value="3">3 秒</option>
            <option :value="5">5 秒</option>
            <option :value="10">10 秒</option>
          </select>
        </div>
        <div class="field">
          <label>当前联动 EDPI 预览（DPI × 上次生成灵敏度）</label>
          <input type="text" :value="edpiPreviewText" disabled style="color: var(--accent)" />
        </div>
      </div>

      <!-- 准星设置 -->
      <h3 style="margin-top: 8px">准星设置 <span class="tag">无畏契约原版风格</span></h3>
      <div class="field-row">
        <div class="field">
          <label>准星颜色</label>
          <input
            type="color"
            :value="crosshair.color"
            @input="settings.setCrosshair({ color: $event.target.value })"
            style="width: 60px; height: 36px; padding: 2px"
          />
        </div>
        <div class="field">
          <label>粗细（px）</label>
          <input
            type="number" min="1" max="6" step="0.5"
            :value="crosshair.thickness"
            @change="settings.setCrosshair({ thickness: clampNum($event.target.value, 1, 6) })"
          />
        </div>
        <div class="field">
          <label>长度（px）</label>
          <input
            type="number" min="1" max="20" step="0.5"
            :value="crosshair.length"
            @change="settings.setCrosshair({ length: clampNum($event.target.value, 1, 20) })"
          />
        </div>
        <div class="field">
          <label>间距（px）</label>
          <input
            type="number" min="0" max="12" step="0.5"
            :value="crosshair.gap"
            @change="settings.setCrosshair({ gap: clampNum($event.target.value, 0, 12) })"
          />
        </div>
        <div class="field" style="justify-content: flex-end">
          <label class="switch">
            <input type="checkbox" :checked="crosshair.dot" @change="settings.setCrosshair({ dot: $event.target.checked })" />
            <span class="track"></span>
            中心点
          </label>
        </div>
        <div class="field" style="justify-content: flex-end">
          <label class="switch">
            <input type="checkbox" :checked="crosshair.outline" @change="settings.setCrosshair({ outline: $event.target.checked })" />
            <span class="track"></span>
            外轮廓
          </label>
        </div>
      </div>

      <!-- 预设保存 -->
      <div class="field-row" style="margin-top: 8px">
        <div class="field">
          <label>保存当前参数为预设</label>
          <div style="display: flex; gap: 8px">
            <input
              ref="presetInput"
              type="text"
              v-model="presetName"
              placeholder="预设名称，如：我的 800DPI 配置"
              style="flex: 1"
              @keyup.enter="onSavePreset"
            />
            <button class="btn sm" @click="onSavePreset">保存</button>
          </div>
        </div>
      </div>

      <div v-if="settings.presets.length" class="preset-list">
        <span
          v-for="p in settings.presets"
          :key="p.id"
          class="preset-chip"
          :title="`DPI ${p.dpi} · 回报率 ${p.pollingRate}Hz`"
          @click="settings.applyPreset(p.id)"
        >
          {{ p.name }}
          <span class="del" @click.stop="settings.deletePreset(p.id)">✕</span>
        </span>
      </div>
    </div>

    <div class="card">
      <h3>数值合规校验</h3>
      <p style="color: var(--text-dim); font-size: 13px; line-height: 1.8">
        本工具按无畏契约游戏内数值规则生成：
        游戏内灵敏度有效区间 <b style="color: var(--accent)">{{ SENS_MIN }} ~ {{ SENS_MAX }}</b>，
        DPI 支持区间 <b style="color: var(--text)">{{ DPI_MIN }} ~ {{ DPI_MAX }}</b>，
        生成数值保留两位小数，可直接复制粘贴应用，输入即生效。
      </p>
      <p style="color: var(--text-dim); font-size: 12px; line-height: 1.8; opacity: 0.75">
        合规区间参考无畏契约设置界面（核验日期 2026-08）。数值规则可能随游戏版本调整，
        生成结果仅供参考，请以游戏内实际设置界面为准。
      </p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from "vue";
import { useSettingsStore, DPI_MIN, DPI_MAX, SENS_MIN, SENS_MAX } from "../stores/settings.js";

const settings = useSettingsStore();
const presetName = ref("");

// 带保护的准星设置（避免 crosshair 意外为 undefined 时崩溃）
const crosshair = computed(() => settings.crosshair ?? {
  color: "#4ade80", thickness: 2, length: 6, gap: 2, dot: true, outline: true,
});
// v-model 绑定计算属性：保证 select 初次渲染即选中正确项（:value 在 select 上不可靠）
const pollingRateModel = computed({
  get: () => settings.pollingRate,
  set: (v) => settings.setPollingRate(v),
});
const countdownModel = computed({
  get: () => settings.countdownSec,
  set: (v) => settings.setCountdownSec(v),
});
const edpiPreviewText = computed(() => {
  const sens = settings.lastSens ?? 0.35;
  return `${Math.round(settings.dpi * sens)}（DPI ${settings.dpi} × ${sens.toFixed(2)}）`;
});

function clampNum(v, min, max) {
  return Math.min(max, Math.max(min, Number(v) || min));
}

function onDpiChange(e) {
  settings.updateDpi(e.target.value);
}

function onSavePreset() {
  if (!presetName.value.trim()) return;
  settings.savePreset(presetName.value);
  presetName.value = "";
}
</script>
