<template>
  <div>
    <!-- 科目选择 -->
    <div v-if="!current" class="card">
      <h3>自由练枪 <span class="tag tag-ok">训练模式</span></h3>
      <p class="hint" style="color: var(--text-dim); font-size: 13px; margin-bottom: 16px">
        任选科目自由练习，可无限次重复。本模式仅展示本轮表现，不会写入灵敏度测试数据。
      </p>
      <div class="practice-grid">
        <button
          v-for="(m, key) in PRACTICE_META"
          :key="key"
          class="practice-card"
          @click="current = key"
        >
          <div class="practice-name">{{ m.name }}</div>
          <div class="practice-desc">{{ m.desc }}</div>
        </button>
      </div>
    </div>

    <!-- 练习画布 -->
    <div v-else>
      <TestCanvas :key="current" :type="current" mode="practice" />
      <div class="card start-card">
        <p class="start-desc">练习结果仅作参考，不会影响灵敏度测试数据</p>
        <button class="btn ghost" @click="current = ''">返回科目选择</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from "vue";
import TestCanvas from "./TestCanvas.vue";
import { PRACTICE_META } from "../core/algorithm.js";

const current = ref("");
</script>
