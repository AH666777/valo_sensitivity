-- 排行榜提交函数（RPC）
--
-- 为什么不直接在客户端 INSERT：
--   1. 需要在服务端强制「分数越界拒绝」与「同设备只保留最高分」，
--      这两项逻辑若放在客户端可被轻易绕过。
--   2. 需要一次性返回写入结果与当前名次，避免前端多次往返。
--
-- SECURITY DEFINER 的理由：
--   名次计算需要跨行统计（有多少人分数高于我），属于典型的跨用户只读聚合，
--   这是 SECURITY DEFINER 的正当用途。函数内部只做校验与聚合，不修改他人数据。
--
-- 权限：仅授予 anon / authenticated 的 EXECUTE，不授予 PUBLIC。
-- 详见 db/001_leaderboard_schema.sql 的表结构与 RLS 说明。

CREATE OR REPLACE FUNCTION public.submit_leaderboard_score(
  p_player_key text,
  p_nickname text,
  p_total_score integer,
  p_accuracy_score integer,
  p_reaction_score integer,
  p_stability_score integer,
  p_hit_rate integer,
  p_avg_error real,
  p_dpi integer,
  p_sens real,
  p_edpi integer
)
RETURNS TABLE (
  id bigint,
  player_key text,
  nickname text,
  total_score integer,
  accuracy_score integer,
  reaction_score integer,
  stability_score integer,
  hit_rate integer,
  avg_error real,
  dpi integer,
  sens real,
  edpi integer,
  rank integer,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_key text;
  v_name text;
  v_total integer;
  v_acc integer;
  v_react integer;
  v_stab integer;
  v_hit integer;
  v_err real;
  v_dpi integer;
  v_sens real;
  v_edpi integer;
  v_row public.leaderboard_entries%ROWTYPE;
  v_rank integer;
BEGIN
  v_key := left(coalesce(p_player_key, ''), 64);
  IF v_key = '' THEN
    RAISE EXCEPTION 'player_key required';
  END IF;
  v_name := left(coalesce(nullif(trim(p_nickname), ''), '匿名玩家'), 24);

  v_total := coalesce(p_total_score, 0);
  v_acc := coalesce(p_accuracy_score, 0);
  v_react := coalesce(p_reaction_score, 0);
  v_stab := coalesce(p_stability_score, 0);
  v_hit := coalesce(p_hit_rate, 0);
  v_err := coalesce(p_avg_error, 0);
  v_dpi := coalesce(p_dpi, 800);
  v_sens := coalesce(p_sens, 0);
  v_edpi := coalesce(p_edpi, 0);

  -- 越界直接拒绝，而不是钳制到边界。
  -- 理由：钳制会让「提交 9999」变成合法满分，比不校验更危险。
  IF v_total < 0 OR v_total > 100 THEN
    RAISE EXCEPTION 'total_score out of range: %', v_total;
  END IF;
  IF v_acc < 0 OR v_acc > 100 OR v_react < 0 OR v_react > 100
     OR v_stab < 0 OR v_stab > 100 THEN
    RAISE EXCEPTION 'dimension score out of range';
  END IF;
  IF v_hit < 0 OR v_hit > 100 THEN
    RAISE EXCEPTION 'hit_rate out of range';
  END IF;
  IF v_err < 0 OR v_err > 1000 THEN
    RAISE EXCEPTION 'avg_error out of range';
  END IF;
  IF v_dpi < 1 OR v_dpi > 32000 THEN
    RAISE EXCEPTION 'dpi out of range';
  END IF;
  IF v_sens < 0 OR v_sens > 10 THEN
    RAISE EXCEPTION 'sens out of range';
  END IF;
  IF v_edpi < 0 OR v_edpi > 32000 THEN
    RAISE EXCEPTION 'edpi out of range';
  END IF;

  INSERT INTO public.leaderboard_entries AS le (
    player_key, nickname, total_score, accuracy_score, reaction_score,
    stability_score, hit_rate, avg_error, dpi, sens, edpi, owner_id, owner_name
  )
  VALUES (
    v_key, v_name, v_total, v_acc, v_react,
    v_stab, v_hit, v_err, v_dpi, v_sens, v_edpi,
    auth.uid(), v_name
  )
  ON CONFLICT ON CONSTRAINT leaderboard_entries_player_key_uniq DO UPDATE SET
    nickname = CASE WHEN EXCLUDED.total_score > le.total_score THEN EXCLUDED.nickname ELSE le.nickname END,
    total_score = GREATEST(le.total_score, EXCLUDED.total_score),
    accuracy_score = CASE WHEN EXCLUDED.total_score > le.total_score THEN EXCLUDED.accuracy_score ELSE le.accuracy_score END,
    reaction_score = CASE WHEN EXCLUDED.total_score > le.total_score THEN EXCLUDED.reaction_score ELSE le.reaction_score END,
    stability_score = CASE WHEN EXCLUDED.total_score > le.total_score THEN EXCLUDED.stability_score ELSE le.stability_score END,
    hit_rate = CASE WHEN EXCLUDED.total_score > le.total_score THEN EXCLUDED.hit_rate ELSE le.hit_rate END,
    avg_error = CASE WHEN EXCLUDED.total_score > le.total_score THEN EXCLUDED.avg_error ELSE le.avg_error END,
    dpi = CASE WHEN EXCLUDED.total_score > le.total_score THEN EXCLUDED.dpi ELSE le.dpi END,
    sens = CASE WHEN EXCLUDED.total_score > le.total_score THEN EXCLUDED.sens ELSE le.sens END,
    edpi = CASE WHEN EXCLUDED.total_score > le.total_score THEN EXCLUDED.edpi ELSE le.edpi END,
    updated_at = CASE WHEN EXCLUDED.total_score > le.total_score THEN now() ELSE le.updated_at END
  RETURNING * INTO v_row;

  SELECT count(*) + 1 INTO v_rank
  FROM public.leaderboard_entries e
  WHERE e.total_score > v_row.total_score
     OR (e.total_score = v_row.total_score AND e.updated_at < v_row.updated_at);

  RETURN QUERY SELECT
    v_row.id, v_row.player_key, v_row.nickname, v_row.total_score,
    v_row.accuracy_score, v_row.reaction_score, v_row.stability_score,
    v_row.hit_rate, v_row.avg_error, v_row.dpi, v_row.sens, v_row.edpi,
    v_rank, v_row.updated_at;
END;
$fn$;

REVOKE ALL ON FUNCTION public.submit_leaderboard_score(text, text, integer, integer, integer, integer, integer, real, integer, real, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_leaderboard_score(text, text, integer, integer, integer, integer, integer, real, integer, real, integer) TO authenticated, anon;
