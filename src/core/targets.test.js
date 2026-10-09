// 靶位生成逻辑单元测试（审查项 Q4），node:test 运行
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnTargets } from "./targets.js";
import {
  FLASH_LIFETIME,
  STOP_MIN_TRAVEL,
  TARGET_MIN_GAP,
  AIM_SPOT_COUNT,
} from "./config.js";

const BOUNDS = { w: 900, h: 520 };
const TYPES = ["aimlab", "aim", "stop", "micro", "flick"];

describe("spawnTargets 基本性质", () => {
  it("所有科目生成的靶都落在画布边界内", () => {
    for (const type of TYPES) {
      const list = spawnTargets(type, BOUNDS);
      assert.ok(list.length > 0, `${type} 应至少生成 1 个靶`);
      for (const t of list) {
        assert.ok(t.x - t.radius >= 0 && t.x + t.radius <= BOUNDS.w, `${type} x 越界`);
        assert.ok(t.y - t.radius >= 0 && t.y + t.radius <= BOUNDS.h, `${type} y 越界`);
      }
    }
  });

  it("未知科目返回空数组（不崩溃）", () => {
    assert.equal(spawnTargets("nope", BOUNDS).length, 0);
  });
});

describe("aim（瞄准）公平化：常驻点位，无过期消失不可命中问题", () => {
  it(`生成 ${AIM_SPOT_COUNT} 个静态靶且无限时消失属性`, () => {
    const list = spawnTargets("aim", BOUNDS);
    assert.equal(list.length, AIM_SPOT_COUNT);
    for (const t of list) {
      assert.equal(t.mode, "static");
      assert.equal(t.flashTimer, 0);
      assert.equal(t.alive, true);
    }
  });

  it("瞄准点位互相错开（避免重叠一次多计）", () => {
    const list = spawnTargets("aim", BOUNDS);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const d = Math.hypot(list[i].x - list[j].x, list[i].y - list[j].y);
        assert.ok(d >= TARGET_MIN_GAP * 0.5, `点位 ${i}/${j} 距离过近: ${d}`);
      }
    }
  });
});

describe("stop（急停）靶位质量", () => {
  it("起点互相错开", () => {
    const list = spawnTargets("stop", BOUNDS);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const d = Math.hypot(list[i].x - list[j].x, list[i].y - list[j].y);
        assert.ok(d >= TARGET_MIN_GAP * 0.5, `起点 ${i}/${j} 距离过近: ${d}`);
      }
    }
  });

  it("起点与终点行程不小于最小急停距离", () => {
    const list = spawnTargets("stop", BOUNDS);
    for (const t of list) {
      const d = Math.hypot(t._targetX - t.x, t._targetY - t.y);
      assert.ok(d >= STOP_MIN_TRAVEL, `急停行程不足: ${d}`);
    }
  });
});

describe("flick / micro", () => {
  it("flick 每次只出 1 个限时靶，存活窗口已放宽", () => {
    const list = spawnTargets("flick", BOUNDS);
    assert.equal(list.length, 1);
    assert.equal(list[0].flashTimer, FLASH_LIFETIME.flick);
    assert.ok(FLASH_LIFETIME.flick >= 2500, "存活窗口应 ≥ 2.5s（审查项 B2）");
  });

  it("micro 生成 3 个慢速漂移小靶", () => {
    const list = spawnTargets("micro", BOUNDS);
    assert.equal(list.length, 3);
    for (const t of list) {
      assert.equal(t.mode, "micro");
      assert.equal(t.radius, 10);
    }
  });
});
