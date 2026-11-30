<template>
  <section class="hero">
    <!-- 纯装饰层：不参与交互，动画只使用 transform / opacity -->
    <div class="hero-grid" aria-hidden="true"></div>
    <div class="hero-glow hero-glow-a" aria-hidden="true"></div>
    <div class="hero-glow hero-glow-b" aria-hidden="true"></div>
    <div class="hero-scan" aria-hidden="true"></div>

    <div class="hero-inner">
      <div class="hero-copy">
        <div class="hero-eyebrow hero-in" style="--hero-delay: 0ms">
          <span class="hero-pulse"></span>
          VALORANT SENSITIVITY LAB · 2026
        </div>

        <h1 class="hero-title hero-in" style="--hero-delay: 80ms">
          打出来的手感，<br />
          <span class="hero-accent">算出来的灵敏度。</span>
        </h1>

        <p class="hero-sub hero-in" style="--hero-delay: 160ms">
          不靠问卷套公式。跑完 4 科仿真射击测试，用你的真实数据换算出专属 eDPI。
        </p>

        <div class="hero-actions hero-in" style="--hero-delay: 240ms">
          <button class="btn hero-cta" type="button" @click="$emit('start')">
            开始灵敏度测试 <span class="hero-arrow" aria-hidden="true">→</span>
          </button>
          <button class="btn ghost hero-secondary" type="button" @click="$emit('practice')">
            先去练枪
          </button>
        </div>

        <div class="hero-metrics hero-in" style="--hero-delay: 320ms">
          <div class="hero-metric"><b>4</b><span>科加权测试</span></div>
          <div class="hero-metric"><b>0</b><span>数据上传</span></div>
          <div class="hero-metric"><b>30</b><span>项单元测试</span></div>
        </div>
      </div>

      <!-- 右侧 HUD 装饰：CSS 绘制，不加载图片 -->
      <div class="hero-visual hero-in" style="--hero-delay: 200ms" aria-hidden="true">
        <div class="hero-ring hero-ring-outer"></div>
        <div class="hero-ring hero-ring-inner"></div>
        <div class="hero-crosshair">
          <i></i><i></i><i></i><i></i>
          <span></span>
        </div>
        <div class="hero-readout">
          <small>SENS / CALIBRATION</small>
          <b>300</b>
          <span>eDPI BASELINE</span>
        </div>
      </div>
    </div>

    <div class="hero-corner" aria-hidden="true">SYS · 01 / 04</div>
  </section>
</template>

<script setup>
defineEmits(["start", "practice"]);
</script>
