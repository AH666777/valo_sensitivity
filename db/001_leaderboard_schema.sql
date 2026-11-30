-- 排行榜数据库结构（PostgreSQL）
--
-- 用途：为「无畏契约专属灵敏度智能生成器」的竞技排行榜提供存储。
-- 环境：WorkBuddy Cloud Service（托管 PostgreSQL）
--
-- ⚠️ 重要说明
-- 本项目是纯前端应用，数据库表由应用所属的云环境托管，
-- 仓库内的本文件仅作为**结构记录与人工重建参考**。
-- 正常使用无需执行本文件 —— 表已存在于线上环境。
--
-- 若需在自有环境重建，请按顺序执行 db/001_leaderboard_schema.sql 与
-- db/002_leaderboard_rpc.sql，再通过应用内的「提交成绩」验证链路。
--
-- 安全边界：
--   - leaderboard_read_all : 榜单对所有访客公开可读（这是排行榜的设计前提）
--   - leaderboard_insert_own: 仅允许写入 owner_id 与当前会话一致的记录
--   - 写入走 submit_leaderboard_score RPC（SECURITY DEFINER），
--     由服务端完成分数越界校验与「同设备只保留最高分」的防刷处理

-- ============================================================
-- 表结构
-- ============================================================
CREATE TABLE IF NOT EXISTS leaderboard_entries (
  id              BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- 设备级唯一标识（前端生成 UUID 存 localStorage）
  -- 配合唯一约束实现「同一设备只保留最高分」，防止刷榜
  player_key      TEXT        NOT NULL,
  nickname        TEXT        NOT NULL,
  total_score     INTEGER     NOT NULL DEFAULT 0,
  accuracy_score  INTEGER     NOT NULL DEFAULT 0,
  reaction_score  INTEGER     NOT NULL DEFAULT 0,
  stability_score INTEGER     NOT NULL DEFAULT 0,
  hit_rate        INTEGER     NOT NULL DEFAULT 0,
  avg_error       REAL        NOT NULL DEFAULT 0,
  -- 玩家配置快照，便于横向对比手感差异
  dpi             INTEGER     NOT NULL DEFAULT 800,
  sens            REAL        NOT NULL DEFAULT 0,
  edpi            INTEGER     NOT NULL DEFAULT 0,
  owner_id        TEXT        DEFAULT auth.uid(),
  owner_name      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT leaderboard_entries_player_key_uniq UNIQUE (player_key),
  CONSTRAINT leaderboard_entries_total_score_range CHECK (total_score BETWEEN 0 AND 100),
  CONSTRAINT leaderboard_entries_accuracy_range CHECK (accuracy_score BETWEEN 0 AND 100),
  CONSTRAINT leaderboard_entries_reaction_range CHECK (reaction_score BETWEEN 0 AND 100),
  CONSTRAINT leaderboard_entries_stability_range CHECK (stability_score BETWEEN 0 AND 100)
);

COMMENT ON TABLE leaderboard_entries IS '竞技排行榜：玩家测试得分记录，player_key 为设备级唯一标识';

-- 排行榜排序查询：按总分降序取前 N 名
CREATE INDEX IF NOT EXISTS idx_leaderboard_rank
  ON leaderboard_entries (total_score DESC, updated_at DESC);

-- ============================================================
-- 行级安全（RLS）
-- ============================================================
ALTER TABLE leaderboard_entries ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON TABLE public.leaderboard_entries TO authenticated, anon;

-- 榜单公开可读
DROP POLICY IF EXISTS leaderboard_read_all ON leaderboard_entries;
CREATE POLICY leaderboard_read_all ON leaderboard_entries
  FOR SELECT TO authenticated, anon USING (true);

-- 写入需与当前会话身份一致（owner_id 由 DEFAULT auth.uid() 自动填充）
DROP POLICY IF EXISTS leaderboard_insert_own ON leaderboard_entries;
CREATE POLICY leaderboard_insert_own ON leaderboard_entries
  FOR INSERT TO authenticated, anon WITH CHECK (owner_id IS NULL OR owner_id = auth.uid());
