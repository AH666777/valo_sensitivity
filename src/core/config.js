// 试验参数单一数据源
// 各科目时长 / 靶径 / 限时靶存活窗口 / 运动参数统一在此维护，
// 组件与靶位系统共享，避免魔法常量散落（审查项 Q2）。

/** 各测试运行时长（ms） */
export const TEST_DURATION = {
  aimlab: 12000,
  aim: 15000,
  stop: 10000,
  micro: 10000,
  flick: 12000,
};

/** 各科目靶半径（px，逻辑坐标） */
export const TARGET_RADIUS = {
  aimlab: 20,
  aim: 22,
  stop: 20,
  micro: 10,
  flick: 20,
};

/**
 * 限时靶存活窗口（ms）。
 * flick 大范围转视角：窗口过短会系统性拉低命中率并误导校正逻辑（审查项 B2），
 * 放宽到 2.8s 平衡“发现+转身+瞄准”的时间需求。
 */
export const FLASH_LIFETIME = {
  flick: 2800,
};

/** 微调靶漂移速度（px/s，逻辑坐标） */
export const MICRO_DRIFT_SPEED = 45;

/** 急停靶：起点与终点的最小行程距离（px），保证“急停”动作真实可感 */
export const STOP_MIN_TRAVEL = 160;

/** 目标最小间距（px），避免重叠导致一次触碰多计 */
export const TARGET_MIN_GAP = 48;

/** 急停靶数量 */
export const STOP_TARGET_COUNT = 4;

/** 微调靶数量 */
export const MICRO_TARGET_COUNT = 3;

/** 瞄准测试静态点位数量 */
export const AIM_SPOT_COUNT = 5;
