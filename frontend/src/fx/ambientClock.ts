import type Phaser from 'phaser';

/** Pausa los temporizadores del ambiente mientras el reloj de la escena sigue para los avisos. */
export class AmbientClock {
  private readonly timers = new Set<Phaser.Time.TimerEvent>();
  paused = false;

  constructor(private clock: Phaser.Time.Clock) {}

  delayedCall(ms: number, callback: () => void) {
    const timer = this.clock.delayedCall(ms, () => {
      this.timers.delete(timer);
      callback();
    });
    timer.paused = this.paused;
    this.timers.add(timer);
    return timer;
  }

  setPaused(on: boolean) {
    if (this.paused === on) return;
    this.paused = on;
    for (const timer of this.timers) timer.paused = on;
  }
}
