<template>
  <div class="card test-card">
    <h3>
      {{ meta.name }}
      <span class="tag" :class="{ 'tag-ok': isPractice }">{{ isPractice ? "训练模式" : "权重 " + weightText }}</span>
    </h3>
    <p class="hint" style="margin-bottom: 12px; color: var(--text-dim); font-size: 13px">
      {{ meta.desc }}
    </p>

    <div class="test-canvas-wrap">
      <canvas
        ref="canvasEl"
        class="test-canvas"
        @mousemove="onMouseMove"
        @mouseleave="onMouseLeave"
      ></canvas>

      <!-- 倒计时覆盖层（独立计时，不阻塞渲染） -->
      <div v-if="phase === 'countdown'" class="countdown-overlay">
        <div class="countdown-num">{{ countdownNum }}</div>
        <div class="countdown-tip">准备开始 · 请将鼠标置于画布内</div>
      </div>

      <div v-if="phase === 'idle'" class="countdown-overlay">
        <div class="countdown-tip" style="font-size: 16px">点击下方「开始{{ isPractice ? "练习" : "测试" }}」</div>
      </div>

      <div v-if="phase === 'finished'" class="countdown-overlay">
        <div style="font-size: 26px; font-weight: 700; color: var(--text)">{{ isPractice ? "练习完成" : "测试完成" }}</div>
        <div class="summary-bar">
          <span>命中率 <b>{{ stat.hitRate ?? 0 }}%</b></span>
          <span>平均偏移 <b>{{ (stat.avgError ?? 0).toFixed(1) }}px</b></span>
          <span>用时 <b>{{ ((stat.duration ?? 0) / 1000).toFixed(1) }}s</b></span>
        </div>
        <button class="btn sm" @click="startTest">{{ isPractice ? "再练一次" : "再测一次" }}</button>
      </div>
    </div>

    <div class="test-controls">
      <button v-if="phase !== 'running'" class="btn" @click="startTest" :disabled="phase === 'countdown'">
        {{ phase === "finished" ? (isPractice ? "再练一次" : "再测一次") : (isPractice ? "开始练习" : "开始测试") }}
      </button>
      <button v-if="phase === 'running'" class="btn ghost" @click="abortTest">停止</button>
      <span class="live-stat" v-if="phase === 'running'">
        命中率 <b>{{ live.hitRate }}%</b>
      </span>
      <span class="live-stat" v-if="phase === 'running' && type !== 'aimlab'">
        已命中 <b>{{ live.hit }}</b> / {{ live.total }}
      </span>
      <span class="live-stat">倒计时 <b>{{ settings.countdownSec }}s</b></span>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount } from "vue";
import { CountdownTimer } from "../core/timer.js";
import { drawCrosshair } from "../core/crosshair.js";
import { spawnTargets } from "../core/targets.js";
import { TEST_DURATION } from "../core/config.js";
import { TEST_META, PRACTICE_META } from "../core/algorithm.js";
import { useSettingsStore } from "../stores/settings.js";
import { useResultsStore } from "../stores/results.js";

const props = defineProps({
  type: { type: String, required: true }, // aimlab | aim | stop | micro | flick
  mode: { type: String, default: "test" }, // test(灵敏度测试) | practice(自由练枪)
});
const emit = defineEmits(["finished"]);

// 自由练枪模式：不写入测试数据，不触发向导推进
const isPractice = computed(() => props.mode === "practice");

const settings = useSettingsStore();
const results = useResultsStore();

const meta = computed(() =>
  isPractice.value ? PRACTICE_META[props.type] : TEST_META[props.type]
);
const weightText = computed(() =>
  Math.round((TEST_META[props.type]?.weight ?? 0) * 100) + "%"
);

const canvasEl = ref(null);
let ctx = null;
let raf = 0;
let lastTime = 0;

const phase = ref("idle"); // idle | countdown | running | finished
const countdownNum = ref(5);

let targets = [];
let mouseX = -100;
let mouseY = -100;
let mouseIn = false;

// 命中粒子（UX-2 命中反馈）
let particles = [];

// 采集数据
const stat = reactive({ hitRate: 0, avgError: 0, overshoot: 0, samples: 0, duration: 0 });
const hitCount = ref(0);
const totalSpawned = ref(0);

let frameAcc = {
  hitFrames: 0,
  missFrames: 0,
  overshootFrames: 0,
  offsetSum: 0,
  offsetN: 0,
  firstHitMs: 0,
  reactionSum: 0,
  reactionN: 0,
};
let prevMouse = null;
let prevTarget = null;
let runStart = 0;

// 实时命中率展示（250ms 节流刷新，避免每帧触发 Vue 渲染）
const live = reactive({ hitRate: 0, hit: 0, total: 0 });
let lastLiveUpdate = 0;

function refreshLive(now) {
  if (now - lastLiveUpdate < 250) return;
  lastLiveUpdate = now;
  if (props.type === "aimlab") {
    const total = frameAcc.hitFrames + frameAcc.missFrames;
    live.hitRate = total > 0 ? Math.round((frameAcc.hitFrames / total) * 100) : 0;
    live.hit = 0;
    live.total = 0;
  } else {
    live.hit = hitCount.value;
    live.total = totalSpawned.value;
    live.hitRate = totalSpawned.value > 0 ? Math.round((hitCount.value / totalSpawned.value) * 100) : 0;
  }
}

const timer = new CountdownTimer(
  (n) => { countdownNum.value = n; },
  () => { beginRun(); }
);

function startTest() {
  resetRun();
  phase.value = "countdown";
  countdownNum.value = settings.countdownSec;
  timer.start(settings.countdownSec);
}

function abortTest() {
  timer.stop();
  phase.value = "idle";
  cancelAnimationFrame(raf);
}

function resetRun() {
  targets = [];
  particles = [];
  hitCount.value = 0;
  totalSpawned.value = 0;
  frameAcc = { hitFrames: 0, missFrames: 0, overshootFrames: 0, offsetSum: 0, offsetN: 0, firstHitMs: 0, reactionSum: 0, reactionN: 0 };
  prevMouse = null;
  prevTarget = null;
  Object.assign(stat, { hitRate: 0, avgError: 0, overshoot: 0, samples: 0, duration: 0 });
  Object.assign(live, { hitRate: 0, hit: 0, total: 0 });
  lastLiveUpdate = 0;
}

function beginRun() {
  phase.value = "running";
  runStart = performance.now();
  const { w, h } = getSize();
  targets = spawnTargets(props.type, { w, h });
  totalSpawned.value = targets.filter((t) => t.alive).length;
  lastTime = performance.now();
  raf = requestAnimationFrame(loop);
}

function getSize() {
  // 统一使用 CSS 像素作为逻辑坐标（与鼠标事件坐标一致）
  const rect = canvasEl.value.getBoundingClientRect();
  return { w: rect.width, h: rect.height };
}

function onMouseMove(e) {
  const rect = canvasEl.value.getBoundingClientRect();
  mouseX = e.clientX - rect.left;
  mouseY = e.clientY - rect.top;
  mouseIn = true;
}

function onMouseLeave() {
  mouseIn = false;
}

function loop(now) {
  if (phase.value !== "running") return;
  // 帧间隔钳制（审查项 B4）：后台切回/卡顿后 dt 可能极大，防止靶位瞬移
  let dt = now - lastTime;
  lastTime = now;
  if (dt > 100) dt = 100;
  if (dt < 0) dt = 0;

  // 更新靶位
  const { w, h } = getSize();
  targets.forEach((t) => t.update(dt));

  // flick 模式：无存活靶时持续刷新（限时靶过期即补）
  if (props.type === "flick") {
    const alive = targets.filter((t) => t.alive);
    if (alive.length === 0) {
      const spawned = spawnTargets("flick", { w, h });
      targets = targets.filter((t) => !t.alive).concat(spawned);
      totalSpawned.value += 1;
    }
  }

  // 命中检测（触碰即触发，无需点击）
  if (props.type === "aimlab") {
    collectAimlab(now);
  } else if (mouseIn) {
    collectPoint();
  }

  refreshLive(now);
  draw(now);

  // 结束判定：超时兜底；或全部目标被命中/消失
  const elapsed = now - runStart;
  const done = elapsed >= TEST_DURATION[props.type] || targets.every((t) => !t.alive);
  if (done) {
    finishRun();
    return;
  }
  raf = requestAnimationFrame(loop);
}

// AimLab 跟枪：逐帧命中判定 + 过冲检测
function collectAimlab() {
  const t = targets.find((x) => x.alive);
  if (!t) return;
  // 鼠标在画布外也计为 miss（审查项 B3）：规避“移出画布暂停失分”的作弊窗口
  if (!mouseIn) {
    frameAcc.missFrames += 1;
    prevMouse = null;
    prevTarget = null;
    return;
  }
  const d = Math.hypot(mouseX - t.x, mouseY - t.y);
  const hitR = t.radius + settings.crosshair.thickness + 2;
  if (d <= hitR) {
    frameAcc.hitFrames += 1;
    frameAcc.offsetSum += d;
    frameAcc.offsetN += 1;
  } else {
    frameAcc.missFrames += 1;
  }

  // 过冲检测：鼠标位移方向与靶位位移方向相背且鼠标速度明显更快
  if (prevMouse && prevTarget) {
    const mx = mouseX - prevMouse.x, my = mouseY - prevMouse.y;
    const tx = t.x - prevTarget.x, ty = t.y - prevTarget.y;
    const mSpeed = Math.hypot(mx, my);
    const dot = mx * tx + my * ty;
    if (mSpeed > 0 && dot < 0 && mSpeed > Math.hypot(tx, ty) * 1.2) {
      frameAcc.overshootFrames += 1;
    }
  }
  prevMouse = { x: mouseX, y: mouseY };
  prevTarget = { x: t.x, y: t.y };
}

// 定点/急停/微调/转视角：命中即消失，统计偏移并触发命中反馈
function collectPoint() {
  for (const t of targets) {
    if (!t.alive || t.hit) continue;
    const d = Math.hypot(mouseX - t.x, mouseY - t.y);
    const hitR = t.radius + settings.crosshair.thickness + 2;
    if (d <= hitR) {
      t.hit = true;
      t.hitAt = performance.now();
      t.alive = false;
      hitCount.value += 1;
      frameAcc.offsetSum += d;
      frameAcc.offsetN += 1;
      // 反应时间采集：靶位出现 → 首次命中 的间隔（转视角/定点/急停有明确 spawnAt）
      if (t.spawnAt > 0) {
        const rt = t.hitAt - t.spawnAt;
        // 首击时间：从测试开始到第一次命中
        if (frameAcc.firstHitMs === 0) frameAcc.firstHitMs = rt;
        frameAcc.reactionSum += rt;
        frameAcc.reactionN += 1;
      }
      burst(t.x, t.y);
    }
  }
}

// 背景网格：离屏预渲染一次，draw 直接贴图（审查项 B5 + PERF-1）
let bgCanvas = null;
let bgW = 0;
let bgH = 0;
let bgDpr = 1;

function ensureBackground(w, h, dpr) {
  if (bgCanvas && bgW === w && bgH === h && bgDpr === dpr) return;
  bgCanvas = document.createElement("canvas");
  bgCanvas.width = Math.max(1, Math.round(w * dpr));
  bgCanvas.height = Math.max(1, Math.round(h * dpr));
  const bctx = bgCanvas.getContext("2d");
  bctx.scale(dpr, dpr); // 以逻辑坐标绘制
  bctx.strokeStyle = "rgba(255,255,255,0.04)";
  bctx.lineWidth = 1;
  for (let x = 0; x <= w; x += 40) {
    bctx.beginPath(); bctx.moveTo(x, 0); bctx.lineTo(x, h); bctx.stroke();
  }
  for (let y = 0; y <= h; y += 40) {
    bctx.beginPath(); bctx.moveTo(0, y); bctx.lineTo(w, y); bctx.stroke();
  }
  bgW = w;
  bgH = h;
  bgDpr = dpr;
}

function burst(x, y) {
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 0.8 + Math.random() * 2.4;
    particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      born: performance.now(),
      life: 300 + Math.random() * 300,
      size: 2 + Math.random() * 2.5,
    });
  }
  if (particles.length > 400) particles.splice(0, particles.length - 400);
}

function draw(now) {
  const { w, h } = getSize();
  const dpr = window.devicePixelRatio || 1;
  ensureBackground(w, h, dpr);
  // 逻辑坐标清屏 + 贴背景（与原“物理尺寸网格”相比：高 DPI 下网格密度正确、无越界绘制）
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(bgCanvas, 0, 0, w, h);

  // 靶位
  for (const t of targets) {
    if (!t.alive) continue;
    const flash = t.flashTimer > 0 && t.flashTimer < 400;
    ctx.save();
    if (flash) ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(now / 80));
    // 外环
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.radius + 6, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,70,85,0.5)";
    ctx.lineWidth = 2;
    ctx.stroke();
    // 主体
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#ff4655";
    ctx.fill();
    // 靶心
    ctx.beginPath();
    ctx.arc(t.x, t.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = "#0f1923";
    ctx.fill();
    ctx.restore();
  }

  // 命中粒子
  particles = particles.filter((p) => now - p.born < p.life);
  for (const p of particles) {
    const age = now - p.born;
    const ratio = age / p.life;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - ratio);
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.arc(p.x + p.vx * ratio * 60, p.y + p.vy * ratio * 60, p.size * (1 - ratio * 0.6), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 准星（仅画布内）
  if (mouseIn) {
    drawCrosshair(ctx, mouseX, mouseY, settings.crosshair);
  }
}

function finishRun() {
  cancelAnimationFrame(raf);
  const duration = performance.now() - runStart;
  const hitFrames = frameAcc.hitFrames;
  const missFrames = frameAcc.missFrames;

  let hitRate;
  if (props.type === "aimlab") {
    const total = hitFrames + missFrames;
    hitRate = total > 0 ? (hitFrames / total) * 100 : 0;
  } else {
    const spawnN = totalSpawned.value || targets.length || 1;
    hitRate = (hitCount.value / spawnN) * 100;
  }

  const totalFrames = hitFrames + missFrames;
  const overshoot = totalFrames > 0 ? frameAcc.overshootFrames / totalFrames : 0;
  const avgError = frameAcc.offsetN > 0 ? frameAcc.offsetSum / frameAcc.offsetN : 0;

  Object.assign(stat, {
    hitRate: Math.round(hitRate),
    avgError,
    overshoot,
    samples: frameAcc.offsetN,
    duration,
  });

  // 自由练枪模式：仅展示本轮表现，不写入测试数据、不推进向导
  if (isPractice.value) {
    phase.value = "finished";
    return;
  }

  // 微调测试并入急停统计（样本加权合并，审查项 B9）
  if (props.type === "micro") {
    results.submitMicro({
      hitRate: Math.round(hitRate),
      avgError,
      samples: frameAcc.offsetN,
      duration,
      firstHitMs: frameAcc.firstHitMs,
    });
  } else {
    results.submitTest(props.type, {
      hitRate: Math.round(hitRate),
      avgError,
      overshoot: props.type === "aimlab" ? overshoot : 0,
      samples: frameAcc.offsetN,
      duration,
      firstHitMs: frameAcc.firstHitMs,
      avgReactionMs: frameAcc.reactionSum > 0 ? frameAcc.reactionSum / frameAcc.reactionN : 0,
    });
  }

  phase.value = "finished";
  emit("finished", props.type);
}

// 画布尺寸自适应
let resizeObserver = null;
function setupCanvas() {
  const c = canvasEl.value;
  const rect = c.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  c.width = rect.width * dpr;
  c.height = rect.height * dpr;
  ctx = c.getContext("2d");
  // 先重置变换再应用 DPR 缩放，避免重复叠加
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.scale(dpr, dpr);
}

onMounted(() => {
  setupCanvas();
  resizeObserver = new ResizeObserver(() => setupCanvas());
  resizeObserver.observe(canvasEl.value);
});

onBeforeUnmount(() => {
  timer.stop();
  cancelAnimationFrame(raf);
  resizeObserver?.disconnect();
});
</script>
