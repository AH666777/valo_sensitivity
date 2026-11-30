// 排行榜数据层：云端读写封装
//
// 设计要点：
// 1. 唯一标识用 playerKey（设备级 UUID，存在 localStorage），
//    而非账号 —— 保证游客也能上榜，登录与否不影响参与。
//    服务端以 player_key 唯一约束 + ON CONFLICT 只保留更高分实现防刷榜。
// 2. 所有云端调用都包了 try/catch 与超时，失败时降级为「本地榜单」，
//    保证网络异常不会中断用户流程（审查项 E1 精神延续）。
// 3. 不在 store 里做任何分数计算——分数由 src/core/score.js 负责，
//    保持「算法层」与「数据层」职责单一。
import { defineStore } from "pinia";
import cloud from "../cloud/client.js";
import { computeRankScore } from "../core/score.js";
import { STORAGE_KEYS, safeGet, safeSet, uid } from "../utils/storage.js";

const TABLE = "leaderboard_entries";
const TIMEOUT_MS = 8000;

/** 带超时的 Promise 包装：避免弱网下无限挂起 */
function withTimeout(promise, ms = TIMEOUT_MS) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("请求超时")), ms)
    ),
  ]);
}

/** 统一错误转中文提示，便于 UI 直接展示 */
function toMessage(err) {
  const code = err?.code || err?.status;
  if (code === "42P01") return "排行榜数据表不存在，请确认云服务已启用";
  if (code === "42501") return "没有写入排行榜的权限";
  if (code === "23505") return "该成绩已存在";
  if (code === "23514" || code === "23503") return "成绩数据格式不合法";
  // 服务端主动抛出的业务校验（如分数越界）：P0001 + 具体消息
  if (code === "P0001" && typeof err?.message === "string") {
    if (err.message.includes("out of range")) return "成绩数据校验未通过，请重新测试后再提交";
    if (err.message.includes("player_key")) return "提交标识无效，请刷新页面后重试";
  }
  if (err?.message === "请求超时") return "网络较慢，请稍后重试";
  return "网络异常，请稍后重试";
}

/** 取（或生成）本机设备标识 */
export function getPlayerKey() {
  let key = safeGet(STORAGE_KEYS.playerKey);
  if (typeof key !== "string" || !key) {
    key = uid();
    safeSet(STORAGE_KEYS.playerKey, key);
  }
  return key;
}

export const useLeaderboardStore = defineStore("leaderboard", {
  state: () => ({
    entries: [], // 榜单列表（已按分数降序）
    myEntry: null, // 我的记录
    myRank: null, // 我的名次
    loading: false,
    submitting: false,
    error: "",
    nickname: safeGet(STORAGE_KEYS.rankNickname) || "",
    online: false, // 云端是否可用（false = 本地降级模式）
    lastSubmittedAt: 0,
  }),

  getters: {
    /** 榜单是否为空（用于空态提示） */
    isEmpty: (s) => !s.loading && s.entries.length === 0,
    /** 前三名（用于榜单顶部金银铜特殊样式） */
    topThree: (s) => s.entries.slice(0, 3),
    /** 我是否在榜上 */
    ranked: (s) => s.myRank != null && s.myRank > 0,
  },

  actions: {
    setNickname(name) {
      this.nickname = String(name ?? "").trim().slice(0, 24);
      safeSet(STORAGE_KEYS.rankNickname, this.nickname);
    },

    /**
     * 拉取榜单 + 我的记录。
     * @param {number} limit 拉取条数
     */
    async fetch(limit = 50) {
      this.loading = true;
      this.error = "";
      try {
        const { data, error } = await withTimeout(
          cloud.database
            .from(TABLE)
            .select(
              "id, player_key, nickname, total_score, accuracy_score, reaction_score, stability_score, hit_rate, avg_error, dpi, sens, edpi, updated_at"
            )
            .order("total_score", { ascending: false })
            .order("updated_at", { ascending: true })
            .limit(limit)
        );

        if (error) throw error;

        this.entries = (data || []).map((row, i) => ({
          rank: i + 1,
          id: row.id,
          playerKey: row.player_key,
          nickname: row.nickname,
          totalScore: row.total_score,
          accuracy: row.accuracy_score,
          reaction: row.reaction_score,
          stability: row.stability_score,
          hitRate: row.hit_rate,
          avgError: row.avg_error,
          dpi: row.dpi,
          sens: row.sens,
          edpi: row.edpi,
          updatedAt: row.updated_at,
        }));
        this.online = true;

        // 定位我自己的记录（player_key 匹配）
        const me = this.entries.find(
          (e) => e.playerKey === getPlayerKey()
        );
        this.myEntry = me || null;
        this.myRank = me ? me.rank : null;

        // 我不在前 limit 条内时，用计数查询真实名次（避免只能看到前 50 名）
        if (!me) {
          this.myRank = await this.fetchMyRank();
        }
      } catch (err) {
        // 云端不可用：降级为本地榜（仅提示，不阻断功能）
        this.online = false;
        this.error = toMessage(err);
        this.loadLocalFallback();
      } finally {
        this.loading = false;
      }
    },

    /**
     * 查询我的真实名次：统计分数比我高的人数 + 1。
     * 榜单列表只取前 N 条，但名次需要反映全量排名，故单独计数。
     */
    async fetchMyRank() {
      try {
        const key = getPlayerKey();
        const { data: mine, error: mineErr } = await withTimeout(
          cloud.database
            .from(TABLE)
            .select("total_score, updated_at")
            .eq("player_key", key)
            .maybeSingle()
        );
        if (mineErr) throw mineErr;
        if (!mine) return null;

        const { count, error: countErr } = await withTimeout(
          cloud.database
            .from(TABLE)
            .select("id", { count: "exact", head: true })
            .gt("total_score", mine.total_score)
        );
        if (countErr) throw countErr;
        return (count ?? 0) + 1;
      } catch {
        // 排名查询失败不影响榜单主体展示，静默降级
        return null;
      }
    },

    /**
     * 提交成绩到云端。
     * @param {object} stats 各科测试统计
     * @param {object} result 灵敏度结果快照（可选）
     * @returns {{ok: boolean, message: string, rank?: number, improved?: boolean}}
     */
    async submit(stats, result = null) {
      const score = computeRankScore(stats, {
        dpi: result?.dpi ?? result?.resultDpi ?? 800,
        sens: result?.sens ?? 0,
        edpi: result?.edpi ?? 0,
      });

      // 至少完成 1 科才允许上榜，避免空提交刷榜
      if (score.completed === 0) {
        return { ok: false, message: "请至少完成一科测试后再上榜" };
      }

      const nickname = this.nickname.trim() || "匿名玩家";
      this.submitting = true;
      this.error = "";

      try {
        const { data, error } = await withTimeout(
          cloud.database.rpc("submit_leaderboard_score", {
            p_player_key: getPlayerKey(),
            p_nickname: nickname,
            p_total_score: score.total,
            p_accuracy_score: score.accuracy,
            p_reaction_score: score.reaction,
            p_stability_score: score.stability,
            p_hit_rate: score.hitRate,
            p_avg_error: score.avgError,
            p_dpi: score.dpi ?? 800,
            p_sens: score.sens ?? 0,
            p_edpi: score.edpi ?? 0,
          })
        );

        if (error) throw error;

        const row = Array.isArray(data) ? data[0] : data;
        if (!row) throw new Error("提交未返回结果");

        this.online = true;
        this.lastSubmittedAt = Date.now();
        this.myRank = row.rank ?? null;

        // 提交后立即刷新榜单，保证顺序与名次准确
        await this.fetch();

        const improved = row.total_score === score.total;
        return {
          ok: true,
          message: improved
            ? `上榜成功，当前第 ${row.rank} 名`
            : `已上榜，你的最高分是 ${row.total_score} 分（第 ${row.rank} 名）`,
          rank: row.rank,
          improved,
          score,
        };
      } catch (err) {
        this.online = false;
        const message = toMessage(err);
        this.error = message;
        return { ok: false, message, score };
      } finally {
        this.submitting = false;
      }
    },

    /**
     * 本地降级榜单：把本机历史成绩放进列表，
     * 保证网络异常时榜单视图仍有内容（明确标注来源）。
     */
    loadLocalFallback() {
      const local = safeGet("val-sens-local-rank-v1");
      if (!local || !Array.isArray(local) || local.length === 0) {
        this.entries = [];
        this.myEntry = null;
        this.myRank = null;
        return;
      }
      this.entries = local.map((r, i) => ({ ...r, rank: i + 1 }));
      const me = this.entries.find((e) => e.playerKey === getPlayerKey());
      this.myEntry = me || null;
      this.myRank = me ? me.rank : null;
    },

    /** 把本次成绩存入本地榜（云端失败时的兜底） */
    saveLocalEntry(score, nickname) {
      const list = safeGet("val-sens-local-rank-v1");
      const arr = Array.isArray(list) ? list : [];
      const key = getPlayerKey();
      const entry = {
        playerKey: key,
        nickname: nickname || "匿名玩家",
        totalScore: score.total,
        accuracy: score.accuracy,
    reaction: score.reaction,
        stability: score.stability,
        hitRate: score.hitRate,
        avgError: score.avgError,
        dpi: score.dpi ?? 800,
        sens: score.sens ?? 0,
        edpi: score.edpi ?? 0,
        updatedAt: Date.now(),
      };
      const filtered = arr.filter((r) => r.playerKey !== key);
      filtered.push(entry);
      filtered.sort((a, b) => b.totalScore - a.totalScore);
      safeSet("val-sens-local-rank-v1", filtered.slice(0, 50));
      this.loadLocalFallback();
    },
  },
});
