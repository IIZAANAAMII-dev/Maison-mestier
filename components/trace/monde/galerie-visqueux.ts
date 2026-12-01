// « L’horloge visqueuse » (spec « La galerie, un monde » §7.1): the ONE flow law of the ring's liquid turn.
//
// Input: the ring's angular speed ω (rad/s). Target: want = sign(ω) × ((|ω| − .25) / (3.2 − .25))^.7, clamped to
// [−1, 1], 0 under .25 rad/s (a reading scroll is a hint, a flick is full). Two equal one-pole lags in series (a
// critically damped follower: no overshoot, never a sign change after release): τ 70 ms rising, 110 ms falling, dt
// clamped to 64 ms. Exact zero: when want is 0 and both stages are under .002, both are set to 0 (only then may the
// world stop asking for frames: « crisp at rest » is checkable by pixels).
//
// (The spec names lib/motion/visqueux.ts; lib/motion is not this pass's to edit, so the law lives beside the ring that
// is its only user. Moving it is a rename.)

export type Viscous = {
  /** One step. `omega` the ring's angular speed (rad/s), `dt` seconds. Returns L in [−1, 1]. */
  step(omega: number, dt: number): number;
  /** Back to rest at once (a first frame, the entry, a jump). */
  reset(): void;
  /** The flow signal L. */
  readonly value: number;
  /** True when L is exactly 0 and nothing is still settling. */
  readonly still: boolean;
};

const W0 = 0.25, W1 = 3.2, POW = 0.7;
const TAU_UP = 0.07, TAU_DOWN = 0.11;

export function wantOf(omega: number) {
  const a = Math.abs(omega);
  if (!(a > W0)) return 0;
  return Math.sign(omega) * Math.min(1, ((a - W0) / (W1 - W0)) ** POW);
}

export function createViscous(): Viscous {
  let s1 = 0, s2 = 0, want = 0;
  const lag = (x: number, to: number, dt: number) => {
    const tau = Math.abs(to) > Math.abs(x) && Math.sign(to || 1) === Math.sign(x || to || 1) ? TAU_UP : TAU_DOWN;
    return x + (to - x) * (1 - Math.exp(-dt / tau));
  };
  return {
    step(omega, dt) {
      const d = Math.min(0.064, Math.max(0, dt));
      want = wantOf(omega);
      if (d <= 0) return s2;
      s1 = lag(s1, want, d);
      s2 = lag(s2, s1, d);
      if (want === 0 && Math.abs(s1) < 0.002 && Math.abs(s2) < 0.002) s1 = s2 = 0;
      return s2;
    },
    reset() { s1 = s2 = want = 0; },
    get value() { return s2; },
    get still() { return s1 === 0 && s2 === 0 && want === 0; },
  };
}
