import { onFrame } from './scheduler.js';

/** Shared defaults for animation and the liquid geometry. */
export const materialDefaults = Object.freeze({
  stiffness: 320,
  damping: 0.76,
  attraction: 0.65,
  radius: 16,
  fusionBlur: 4,
  superellipse: 3,
});

export interface SpringOptions {
  /** Stiffness in s^-2. Must be positive. */
  stiffness?: number;
  /** Damping ratio. 1 is critically damped. */
  damping?: number;
  /** Distance at which a spring is considered settled. */
  precision?: number;
}

export interface SpringState {
  value: number;
  velocity: number;
}

export interface SpringStep extends SpringState {
  settled: boolean;
}

interface ResolvedSpringOptions {
  stiffness: number;
  damping: number;
  precision: number;
}

function resolved(options: SpringOptions = {}): ResolvedSpringOptions {
  return {
    stiffness:
      Number.isFinite(options.stiffness) && options.stiffness! > 0
        ? options.stiffness!
        : materialDefaults.stiffness,
    damping:
      Number.isFinite(options.damping) && options.damping! >= 0 ? options.damping! : materialDefaults.damping,
    precision: Number.isFinite(options.precision) && options.precision! > 0 ? options.precision! : 0.001,
  };
}

/**
 * Advance a damped spring by a time step in seconds. The closed-form solution
 * supports underdamped, critically damped, and overdamped motion. The function
 * is pure, so a caller can integrate and test it without a browser.
 */
export function stepSpring(
  state: SpringState,
  target: number,
  deltaSeconds: number,
  options: SpringOptions = {},
): SpringStep {
  if (![state.value, state.velocity, target, deltaSeconds].every(Number.isFinite) || deltaSeconds < 0) {
    throw new RangeError('Spring values and a nonnegative time step must be finite');
  }
  const { stiffness, damping, precision } = resolved(options);
  const omega = Math.sqrt(stiffness);
  const displacement = state.value - target;
  let nextDisplacement = displacement;
  let velocity = state.velocity;
  const t = deltaSeconds;

  if (t > 0) {
    if (damping < 1 - 1e-6) {
      const dampedOmega = omega * Math.sqrt(1 - damping * damping);
      const decay = Math.exp(-damping * omega * t);
      const cosine = Math.cos(dampedOmega * t);
      const sineOverOmega = Math.sin(dampedOmega * t) / dampedOmega;
      nextDisplacement =
        decay * (displacement * cosine + (state.velocity + damping * omega * displacement) * sineOverOmega);
      velocity =
        decay *
        (state.velocity * cosine -
          (damping * omega * state.velocity + stiffness * displacement) * sineOverOmega);
    } else if (damping > 1 + 1e-6) {
      const root = Math.sqrt(damping * damping - 1);
      // This form avoids loss of significance when damping is large.
      const slow = -omega / (damping + root);
      const fast = -omega * (damping + root);
      const slowWeight = (state.velocity - fast * displacement) / (slow - fast);
      const fastWeight = displacement - slowWeight;
      const slowTerm = slowWeight * Math.exp(slow * t);
      const fastTerm = fastWeight * Math.exp(fast * t);
      nextDisplacement = slowTerm + fastTerm;
      velocity = slow * slowTerm + fast * fastTerm;
    } else {
      const decay = Math.exp(-omega * t);
      const coefficient = state.velocity + omega * displacement;
      nextDisplacement = decay * (displacement + coefficient * t);
      velocity = decay * (state.velocity - omega * coefficient * t);
    }
  }
  const value = target + nextDisplacement;
  const settled = Math.abs(value - target) <= precision && Math.abs(velocity) <= precision * 10;
  return settled ? { value: target, velocity: 0, settled: true } : { value, velocity, settled: false };
}

export interface SpringSetOptions {
  /** Skip interpolation and notify listeners with the new target immediately. */
  immediate?: boolean;
  /** Delay the new movement in milliseconds. Replaced when retargeted. */
  delay?: number;
}

export interface SpringController {
  readonly value: number;
  readonly velocity: number;
  readonly target: number;
  set(target: number, options?: SpringSetOptions): void;
  configure(options: SpringOptions): void;
  subscribe(listener: (value: number) => void): () => void;
  destroy(): void;
}

/** Create an interruptible spring backed by the shared, demand-driven loop. */
export function createSpring(initial: number, options: SpringOptions = {}): SpringController {
  if (!Number.isFinite(initial)) throw new RangeError('Initial spring value must be finite');
  validateInteractiveDamping(options);
  let value = initial;
  let velocity = 0;
  let target = initial;
  let config = resolved(options);
  let remainingDelay = 0;
  let stopFrame: (() => void) | null = null;
  let destroyed = false;
  const subscribers = new Set<{ callback: (value: number) => void }>();

  function stop(): void {
    const dispose = stopFrame;
    stopFrame = null;
    dispose?.();
  }
  function emit(): void {
    const snapshot = value;
    for (const sub of [...subscribers]) if (subscribers.has(sub)) sub.callback(snapshot);
  }
  function tick(dt: number): void {
    if (destroyed) return;
    if (remainingDelay > 0) {
      remainingDelay -= dt;
      if (remainingDelay > 0) return;
      dt = -remainingDelay;
      remainingDelay = 0;
    }
    const activeTarget = target;
    const next = stepSpring({ value, velocity }, activeTarget, dt, config);
    const changed = next.value !== value;
    value = next.value;
    velocity = next.velocity;
    if (changed) emit();
    // A subscriber may have retargeted the spring during notification.
    if (next.settled && target === activeTarget) stop();
  }
  function set(nextTarget: number, setOptions: SpringSetOptions = {}): void {
    if (destroyed) return;
    if (!Number.isFinite(nextTarget)) throw new RangeError('Spring target must be finite');
    if (setOptions.immediate) {
      const changed = value !== nextTarget;
      target = value = nextTarget;
      velocity = 0;
      remainingDelay = 0;
      stop();
      if (changed) emit();
      return;
    }
    if (target === nextTarget) return;
    target = nextTarget;
    remainingDelay = Number.isFinite(setOptions.delay) ? Math.max(0, setOptions.delay!) / 1000 : 0;
    if (!stopFrame) stopFrame = onFrame(tick);
  }
  return {
    get value() {
      return value;
    },
    get velocity() {
      return velocity;
    },
    get target() {
      return target;
    },
    set,
    configure(nextOptions) {
      if (!destroyed) {
        validateInteractiveDamping(nextOptions);
        config = resolved({ ...config, ...nextOptions });
      }
    },
    subscribe(callback) {
      if (destroyed) return () => {};
      const sub = { callback };
      subscribers.add(sub);
      return () => {
        subscribers.delete(sub);
      };
    },
    destroy() {
      destroyed = true;
      stop();
      subscribers.clear();
    },
  };
}

function validateInteractiveDamping(options: SpringOptions): void {
  if (options.damping !== undefined && (!Number.isFinite(options.damping) || options.damping <= 0)) {
    throw new RangeError('An interactive spring requires positive damping');
  }
}
