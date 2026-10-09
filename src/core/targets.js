// 靶位系统：生成与运动逻辑
// 类型：
//  - aimlab: 动态移动靶（匀速/变速），模拟远距离跟枪、近距离扫射
//  - aim:    静态多点位（命中即消失，全部命中即完成）
//  - stop:   急停定位（靶位快速移动后急停）
//  - micro:  小幅微调（慢速小靶）
//  - flick:  大范围转视角（远端随机限时出现）
//
// 说明（审查项 B1）：aim 由“常驻+一次性闪现”改为“5 个常驻点位、命中即消失”：
//   - 不再存在“过期消失导致不可命中”的靶，命中率分母恒定 = 5，公平无歧义；
//   - 全部命中立即结束，超时 15s 兜底，避免“闪现过期提前结束、命中率上限被锁死”。
import {
  TARGET_RADIUS,
  FLASH_LIFETIME,
  MICRO_DRIFT_SPEED,
  STOP_MIN_TRAVEL,
  TARGET_MIN_GAP,
  STOP_TARGET_COUNT,
  MICRO_TARGET_COUNT,
  AIM_SPOT_COUNT,
} from "./config.js";

export class Target {
  constructor(x, y, radius, opts = {}) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.vx = opts.vx || 0;
    this.vy = opts.vy || 0;
    this.mode = opts.mode || "static"; // static | linear | accel | flash | stop | micro
    this.maxSpeed = opts.maxSpeed || 220;
    this.speed = opts.speed || 120;
    this.direction = opts.direction ?? (Math.random() * Math.PI * 2);
    this.flashTimer = opts.flashTimer || 0; // 限时靶存活时长(ms)
    this.alive = true;
    this.hit = false; // 是否已被命中（命中即消失类科目会同时置 alive=false）
    this.hitAt = 0;
    this.spawnAt = performance.now();
    this.bounds = opts.bounds || { w: 0, h: 0 };
    this._dirChangeTimer = 0;
    this._targetX = opts.targetX ?? null; // 用于 stop 模式
    this._targetY = opts.targetY ?? null;
    this._arrived = false; // stop 模式是否已到达目标点
  }

  update(dt) {
    if (!this.alive || this._arrived) return;

    // 限时靶：倒计时结束消失
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.alive = false;
        return;
      }
    }

    if (this.mode === "linear" || this.mode === "accel") {
      // 匀速 / 变速移动
      if (this.mode === "accel") {
        this._dirChangeTimer -= dt;
        if (this._dirChangeTimer <= 0) {
          this._dirChangeTimer = 900 + Math.random() * 1100;
          this.speed = 80 + Math.random() * 180; // 变速：改变速度大小
        }
      }
      const sp = this.mode === "accel" ? this.speed : this.maxSpeed * (0.45 + Math.random() * 0.2);
      this.x += Math.cos(this.direction) * sp * (dt / 1000);
      this.y += Math.sin(this.direction) * sp * (dt / 1000);
      applyWallBounce(this);
    } else if (this.mode === "stop" && this._targetX != null) {
      // 急停模式：快速飞到目标点后停止
      const dx = this._targetX - this.x;
      const dy = this._targetY - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 2) {
        const step = Math.min(dist, this.maxSpeed * 1.8 * (dt / 1000));
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
      } else {
        this.vx = 0;
        this.vy = 0;
        this._arrived = true; // 到点后跳过后续逐帧位移计算
      }
    } else if (this.mode === "micro") {
      // 慢速随机漂移，模拟爆头线微调
      this._dirChangeTimer -= dt;
      if (this._dirChangeTimer <= 0) {
        this._dirChangeTimer = 500 + Math.random() * 700;
        this.direction = Math.random() * Math.PI * 2;
      }
      this.x += Math.cos(this.direction) * MICRO_DRIFT_SPEED * (dt / 1000);
      this.y += Math.sin(this.direction) * MICRO_DRIFT_SPEED * (dt / 1000);
      applyWallBounce(this);
    }
  }
}

/** 边界反弹（水平/垂直反弹同一份逻辑，供动态靶复用，审查项 Q3） */
function applyWallBounce(t) {
  if (t.bounds.w) {
    if (t.x - t.radius < 0) {
      t.x = t.radius;
      t.direction = Math.PI - t.direction;
    } else if (t.x + t.radius > t.bounds.w) {
      t.x = t.bounds.w - t.radius;
      t.direction = Math.PI - t.direction;
    }
  }
  if (t.bounds.h) {
    if (t.y - t.radius < 0) {
      t.y = t.radius;
      t.direction = -t.direction;
    } else if (t.y + t.radius > t.bounds.h) {
      t.y = t.bounds.h - t.radius;
      t.direction = -t.direction;
    }
  }
}

function randPos(bounds, radius, margin = 60) {
  return {
    x: margin + Math.random() * Math.max(50, bounds.w - margin * 2 - radius * 2),
    y: margin + Math.random() * Math.max(50, bounds.h - margin * 2 - radius * 2),
  };
}

/** 生成一个与已有点位保持最小间距的随机点（有重试上限，防死循环） */
function spacedRandPos(bounds, radius, margin, minGap, others) {
  for (let i = 0; i < 30; i++) {
    const p = randPos(bounds, radius, margin);
    const ok = (others || []).every((o) => Math.hypot(p.x - o.x, p.y - o.y) >= minGap);
    if (ok) return p;
  }
  return randPos(bounds, radius, margin);
}

export function spawnTargets(type, bounds, count = 1) {
  const r = TARGET_RADIUS[type] || 20;
  const targets = [];
  const m = 80;

  if (type === "aimlab") {
    // 一个动态移动靶，随机方向
    const p = randPos(bounds, r, m);
    targets.push(new Target(p.x, p.y, r, {
      mode: Math.random() < 0.5 ? "linear" : "accel",
      bounds,
      maxSpeed: 150 + Math.random() * 60,
    }));
  } else if (type === "aim") {
    // 静态多点位：点位互相错开、命中即消失，全部命中即完成
    const spots = [];
    for (let i = 0; i < AIM_SPOT_COUNT; i++) {
      spots.push(spacedRandPos(bounds, r, m, TARGET_MIN_GAP, spots));
    }
    spots.forEach((s) => {
      targets.push(new Target(s.x, s.y, r, { mode: "static" }));
    });
  } else if (type === "stop") {
    // 急停靶：起点互相错开、终点与起点保持最小行程且终点互相错开
    const froms = [];
    const tos = [];
    for (let i = 0; i < STOP_TARGET_COUNT; i++) {
      froms.push(spacedRandPos(bounds, r, m, TARGET_MIN_GAP, froms));
    }
    for (let i = 0; i < STOP_TARGET_COUNT; i++) {
      const f = froms[i];
      let to = null;
      for (let j = 0; j < 30; j++) {
        const cand = spacedRandPos(bounds, r, m, TARGET_MIN_GAP, tos);
        if (Math.hypot(cand.x - f.x, cand.y - f.y) >= STOP_MIN_TRAVEL) {
          to = cand;
          break;
        }
      }
      to = to || spacedRandPos(bounds, r, m, TARGET_MIN_GAP, tos);
      tos.push(to);
      targets.push(new Target(f.x, f.y, r, {
        mode: "stop",
        bounds,
        maxSpeed: 420,
        targetX: to.x,
        targetY: to.y,
      }));
    }
  } else if (type === "micro") {
    for (let i = 0; i < MICRO_TARGET_COUNT; i++) {
      const p = spacedRandPos(bounds, r, m, TARGET_MIN_GAP, targets);
      targets.push(new Target(p.x, p.y, r, { mode: "micro", bounds }));
    }
  } else if (type === "flick") {
    // 大范围：每次只出现 1 个限时靶，远端随机
    const p = randPos(bounds, r, 60);
    targets.push(new Target(p.x, p.y, r, {
      mode: "flash",
      flashTimer: FLASH_LIFETIME.flick,
    }));
  }
  return targets;
}
