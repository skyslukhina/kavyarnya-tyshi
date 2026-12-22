class FocusTimer {
  constructor({ onTick, onComplete, onDistracted }) {
    this.durationSeconds = 25 * 60;
    this.remainingSeconds = 25 * 60;
    this.isRunning = false;
    this.isPaused = false;

    this.endTime = null;
    this.intervalId = null;
    this.wakeLock = null;
    this.tabLeftAt = null;

    this.onTick = onTick;
    this.onComplete = onComplete;
    this.onDistracted = onDistracted;

    document.addEventListener('visibilitychange', () => this.handleVisibility());
  }

  get progressRatio() {
    if (this.durationSeconds <= 0) return 0;
    const elapsed = Math.max(0, this.durationSeconds - this.remainingSeconds);
    return Math.min(1, elapsed / this.durationSeconds);
  }

  setDuration(seconds) {
    if (this.isRunning || this.isPaused) return;
    this.durationSeconds = Math.max(10, Math.min(180 * 60, Math.round(seconds)));
    this.remainingSeconds = this.durationSeconds;
    this.emitTick();
  }

  start() {
    if (this.isRunning) return;
    this.endTime = Date.now() + this.remainingSeconds * 1000;
    this.isRunning = true;
    this.isPaused = false;
    this.requestWakeLock();

    this.intervalId = window.setInterval(() => {
      const left = Math.max(0, (this.endTime - Date.now()) / 1000);
      if (left <= 0.05) {
        this.finish();
      } else {
        this.remainingSeconds = left;
        this.emitTick();
      }
    }, 250);

    this.emitTick();
  }

  pause() {
    if (!this.isRunning) return;
    window.clearInterval(this.intervalId);
    this.intervalId = null;
    if (this.endTime) {
      this.remainingSeconds = Math.max(0, (this.endTime - Date.now()) / 1000);
      this.endTime = null;
    }
    this.isRunning = false;
    this.isPaused = true;
    this.tabLeftAt = null;
    this.releaseWakeLock();
    this.emitTick();
  }

  reset() {
    window.clearInterval(this.intervalId);
    this.intervalId = null;
    this.endTime = null;
    this.isRunning = false;
    this.isPaused = false;
    this.tabLeftAt = null;
    this.remainingSeconds = this.durationSeconds;
    this.releaseWakeLock();
    this.emitTick();
  }

  finish() {
    window.clearInterval(this.intervalId);
    this.intervalId = null;
    this.endTime = null;
    this.isRunning = false;
    this.isPaused = false;
    this.tabLeftAt = null;
    this.remainingSeconds = this.durationSeconds;
    this.releaseWakeLock();
    this.emitTick();
    this.onComplete();
  }

  emitTick() {
    this.onTick({
      remaining: this.remainingSeconds,
      duration: this.durationSeconds,
      progress: this.progressRatio,
      isRunning: this.isRunning,
      isPaused: this.isPaused,
    });
  }

  handleVisibility() {
    if (!this.isRunning) {
      this.tabLeftAt = null;
      return;
    }
    if (document.hidden) {
      this.tabLeftAt = Date.now();
    } else if (this.tabLeftAt !== null) {
      const awaySec = Math.round((Date.now() - this.tabLeftAt) / 1000);
      this.tabLeftAt = null;
      if (awaySec >= 15 && this.onDistracted) {
        this.onDistracted(awaySec);
      }
    }
  }

  requestWakeLock() {
    if (!navigator.wakeLock) return;
    navigator.wakeLock
      .request('screen')
      .then((lock) => {
        this.wakeLock = lock;
      })
      .catch(() => {});
  }

  releaseWakeLock() {
    if (this.wakeLock) {
      this.wakeLock.release().catch(() => {});
      this.wakeLock = null;
    }
  }
}
