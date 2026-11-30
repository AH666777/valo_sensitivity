<template>
  <div class="rank-view">
    <!-- 我的成绩卡片 -->
    <div class="card rank-mine">
      <div class="rank-mine-head">
        <div>
          <h3>我的竞技分</h3>
          <p class="hint">
            完成测试后可提交成绩上榜，系统只保留你的最高分
          </p>
        </div>
        <div v-if="board.ranked" class="rank-mine-badge">
          <span class="rank-no">#{{ board.myRank }}</span>
          <span class="rank-tier-text" :style="{ color: myTier.color }">{{ myTier.label }}</span>
        </div>
      </div>

      <div v-if="score" class="rank-dims">
        <div class="rank-dim">
          <div class="label">综合分</div>
          <div class="value big">{{ score.total }}</div>
          <div class="sub">满分 100</div>
        </div>
        <div class="rank-dim">
          <div class="label">准度</div>
          <div class="value">{{ score.accuracy }}</div>
          <div class="sub">权重 50%</div>
        </div>
        <div class="rank-dim">
          <div class="label">反应</div>
          <div class="value">{{ score.reaction }}</div>
          <div class="sub">权重 30%</div>
        </div>
        <div class="rank-dim">
          <div class="label">稳定</div>
          <div class="value">{{ score.stability }}</div>
          <div class="sub">权重 20%</div>
        </div>
      </div>
      <div v-else class="rank-empty-hint">
        还没有成绩，完成任意一科测试后即可上榜
      </div>

      <div class="rank-submit">
        <div class="field rank-nick-field">
          <label for="rank-nickname">榜单昵称</label>
          <input
            id="rank-nickname"
            type="text"
            :value="board.nickname"
            maxlength="24"
            placeholder="输入你的昵称（可留空）"
            @input="board.setNickname($event.target.value)"
          />
        </div>
        <button
          class="btn"
          type="button"
          :disabled="board.submitting || !hasStats"
          @click="onSubmit"
        >
          {{ board.submitting ? "提交中…" : "提交成绩上榜" }}
        </button>
        <button class="btn ghost" type="button" :disabled="board.loading" @click="refresh">
          刷新榜单
        </button>
      </div>

      <p v-if="!hasStats" class="hint rank-tip">
        提示：先完成「灵敏度测试」，系统会自动计算综合分、准度、反应与稳定四项得分。
      </p>
    </div>

    <!-- 榜单 -->
    <div class="card rank-list-card">
      <div class="rank-list-head">
        <h3>
          全站排行榜
          <span class="tag" :class="{ 'tag-ok': board.online }">
            {{ board.online ? "云端实时" : "本地模式" }}
          </span>
        </h3>
        <span class="hint">{{ board.entries.length }} 位玩家上榜</span>
      </div>

      <p v-if="board.error" class="rank-error">
        {{ board.error }}
        <span class="rank-error-sub">当前展示本地记录，恢复网络后可重新提交</span>
      </p>

      <div v-if="board.loading" class="rank-loading">正在加载榜单…</div>

      <div v-else-if="board.isEmpty" class="rank-empty">
        <div class="rank-empty-icon">🏆</div>
        <b>榜单还是空的</b>
        <p>成为第一个上榜的玩家</p>
      </div>

      <ul v-else class="rank-list">
        <li
          v-for="e in board.entries"
          :key="e.id ?? e.playerKey"
          class="rank-row"
          :class="{ mine: e.playerKey === myKey, podium: e.rank <= 3 }"
        >
          <span class="rank-pos" :class="`pos-${e.rank}`">
            {{ e.rank <= 3 ? ["🥇", "🥈", "🥉"][e.rank - 1] : e.rank }}
          </span>
          <div class="rank-name">
            <b>{{ e.nickname }}</b>
            <span class="rank-sub">
              <template v-if="e.dpi">DPI {{ e.dpi }}</template>
              <template v-if="e.sens"> · 灵敏度 {{ Number(e.sens).toFixed(2) }}</template>
              <template v-if="e.edpi"> · eDPI {{ e.edpi }}</template>
            </span>
          </div>
          <div class="rank-dims-inline">
            <span title="准度">准 {{ e.accuracy }}</span>
            <span title="反应">反 {{ e.reaction }}</span>
            <span title="稳定">稳 {{ e.stability }}</span>
          </div>
          <span class="rank-score" :style="{ color: tierOf(e.totalScore).color }">
            {{ e.totalScore }}
          </span>
        </li>
      </ul>

      <p class="hint rank-foot">
        分数由「准度 50% + 反应 30% + 稳定 20%」加权得出。
        准度取各科命中率加权平均；反应综合命中速度与落点精度；稳定衡量过冲与动作抖动。
      </p>
    </div>

    <div v-if="toast" class="toast">{{ toast }}</div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from "vue";
import { useLeaderboardStore, getPlayerKey } from "../stores/leaderboard.js";
import { useResultsStore } from "../stores/results.js";
import { computeRankScore, rankTier } from "../core/score.js";

const board = useLeaderboardStore();
const results = useResultsStore();

const toast = ref("");
let toastTimer = 0;

const myKey = getPlayerKey();

// 本地即时计算的分数（未提交也能看到）
const score = computed(() => {
  if (!results.stats || Object.keys(results.stats).length === 0) return null;
  return computeRankScore(results.stats, {
    dpi: results.resultDpi ?? 800,
    sens: results.generated?.sens ?? 0,
    edpi: results.generated?.edpi ?? 0,
  });
});

const hasStats = computed(() => (score.value?.completed ?? 0) > 0);
const myTier = computed(() =>
  rankTier(score.value?.total ?? board.myEntry?.totalScore ?? 0)
);

function tierOf(total) {
  return rankTier(total ?? 0);
}

function notify(msg) {
  toast.value = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.value = ""), 2600);
}

async function onSubmit() {
  const res = await board.submit(results.stats, {
    dpi: results.resultDpi ?? 800,
    sens: results.generated?.sens ?? 0,
    edpi: results.generated?.edpi ?? 0,
  });
  notify(res.message);
  // 云端失败时落到本地榜，保证用户至少能看到自己的成绩
  if (!res.ok && res.score) {
    board.saveLocalEntry(res.score, board.nickname);
  }
}

async function refresh() {
  await board.fetch();
}

onMounted(() => {
  board.fetch();
});
</script>
