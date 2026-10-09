// 独立倒计时引擎
// 基于 performance.now() 绝对时间戳计算剩余时间，与 UI 帧渲染解耦：
// 即使主线程繁忙（Canvas 大量绘制），剩余时间始终 = endTime - now，
// 从根本上杜绝「跳秒、卡住、暂停」问题。显示刷新由 rAF 驱动。
export class CountdownTimer {
  constructor(onTick, onDone) {
    this.onTick = onTick || (() => {});
    this.onDone = onDone || (() => {});
    this.remaining = 0;
    this.total = 0;
    this.running = false;
    this._raf = 0;
    this._endTime = 0;
  }

  start(seconds) {
    this.stop();
    const sec = Math.max(1, Math.min(60, Number(seconds) || 5));
    this.total = sec;
    this.remaining = sec;
    this.running = true;
    this._endTime = performance.now() + sec * 1000;
    this._loop();
  }

  stop() {
    this.running = false;
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = 0;
    }
  }

  _loop() {
    if (!this.running) return;
    const remainMs = this._endTime - performance.now();
    const remain = Math.max(0, remainMs / 1000);
    // 仅当整秒变化时通知（避免高频无谓刷新）
    if (Math.ceil(remain) !== Math.ceil(this.remaining)) {
      this.remaining = remain;
      this.onTick(Math.ceil(remain));
    }
    if (remainMs <= 0) {
      this.remaining = 0;
      this.running = false;
      this.onTick(0);
      this.onDone();
      return;
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  /** 供外部实时查询剩余时间（ms 精度） */
  getRemainingMs() {
    return Math.max(0, this._endTime - performance.now());
  }
}
