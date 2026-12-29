import { stepSpring } from '../core/index.js';

/** Internal geometry contract shared by selections and layout handoffs. */
export interface SurfaceBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type SurfacePhase = 'rest' | 'expand' | 'travel' | 'contract';
type SpringPoint = { value: number; velocity: number };

export interface SurfaceTravel {
  centerX: SpringPoint;
  centerY: SpringPoint;
  width: SpringPoint;
  height: SpringPoint;
  swell: SpringPoint;
  target: SurfaceBox;
  distance: number;
  sizeDistance: number;
  elapsed: number;
  phase: SurfacePhase;
}

export interface SurfaceFrame extends SurfaceBox {
  baseX: number;
  baseY: number;
  baseWidth: number;
  baseHeight: number;
  swell: number;
  phase: SurfacePhase;
  velocityX: number;
  velocityY: number;
}

const point = (value: number): SpringPoint => ({ value, velocity: 0 });
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
function smooth(value: number): number {
  const n = clamp(value, 0, 1);
  return n * n * (3 - 2 * n);
}

/** Initialize at rest. All coordinates use the same caller-defined space. */
export function createSurfaceTravel(target: SurfaceBox): SurfaceTravel {
  return {
    centerX: point(target.x + target.width / 2),
    centerY: point(target.y + target.height / 2),
    width: point(target.width),
    height: point(target.height),
    swell: point(0),
    target: { ...target },
    distance: 0,
    sizeDistance: 0,
    elapsed: 0,
    phase: 'rest',
  };
}

/** Retarget without dropping in-flight velocities. Immediate mode snaps. */
export function retargetSurfaceTravel(
  state: SurfaceTravel,
  target: SurfaceBox,
  immediate = false,
): SurfaceTravel {
  if (immediate) return createSurfaceTravel(target);
  if (
    (Object.keys(target) as (keyof SurfaceBox)[]).every(
      (key) => Math.abs(target[key] - state.target[key]) <= 0.01,
    )
  ) {
    return state;
  }
  const centerX = target.x + target.width / 2;
  const centerY = target.y + target.height / 2;
  return {
    ...state,
    target: { ...target },
    distance: Math.hypot(centerX - state.centerX.value, centerY - state.centerY.value),
    sizeDistance: Math.max(
      Math.abs(target.width - state.width.value),
      Math.abs(target.height - state.height.value),
    ),
    elapsed: 0,
    phase: state.phase === 'rest' ? 'expand' : state.phase === 'contract' ? 'travel' : state.phase,
  };
}

/** A pure spring step. Callers provide a bounded delta in seconds. */
export function stepSurfaceTravel(
  state: SurfaceTravel,
  delta: number,
  settings: { stiffness: number; damping: number },
): SurfaceTravel {
  if (state.phase === 'rest') return state;
  const { stiffness, damping } = settings;
  const position = { stiffness, damping, precision: 0.2 };
  const shape = { stiffness: stiffness * 5, damping, precision: 0.005 };
  const elapsed = state.elapsed + delta;
  if (state.phase === 'expand') {
    const swell = stepSpring(state.swell, 1, delta, shape);
    const startTravel = swell.value >= 0.6 || elapsed * Math.sqrt(stiffness / 320) >= 0.12;
    return { ...state, swell, elapsed: startTravel ? 0 : elapsed, phase: startTravel ? 'travel' : 'expand' };
  }

  const centerX = stepSpring(state.centerX, state.target.x + state.target.width / 2, delta, position);
  const centerY = stepSpring(state.centerY, state.target.y + state.target.height / 2, delta, position);
  const width = stepSpring(state.width, state.target.width, delta, position);
  const height = stepSpring(state.height, state.target.height, delta, position);
  if (state.phase === 'travel') {
    const swell = stepSpring(state.swell, 1, delta, shape);
    const nearCenter =
      Math.hypot(
        state.target.x + state.target.width / 2 - centerX.value,
        state.target.y + state.target.height / 2 - centerY.value,
      ) <= Math.max(1.5, state.distance * 0.1);
    const nearSize =
      Math.max(Math.abs(state.target.width - width.value), Math.abs(state.target.height - height.value)) <=
      Math.max(1.5, state.sizeDistance * 0.1);
    return {
      ...state,
      centerX,
      centerY,
      width,
      height,
      swell,
      elapsed,
      phase: nearCenter && nearSize ? 'contract' : 'travel',
    };
  }

  const swell = stepSpring(state.swell, 0, delta, { ...shape, stiffness: stiffness * 2.5 });
  const resting = centerX.settled && centerY.settled && width.settled && height.settled && swell.settled;
  return { ...state, centerX, centerY, width, height, swell, elapsed, phase: resting ? 'rest' : 'contract' };
}

/** One cohesive envelope with a modest leading stretch while moving. */
export function surfaceFrame(state: SurfaceTravel, strength = 1): SurfaceFrame {
  const amount = clamp(strength, 0, 1);
  const swell = clamp(state.swell.value, 0, 1) * amount;
  const baseWidth = Math.max(1, state.width.value);
  const baseHeight = Math.max(1, state.height.value);
  const stretchX =
    baseWidth * 0.02 * amount * smooth(Math.abs(state.centerX.velocity) / Math.max(1, baseWidth * 10));
  const stretchY =
    baseHeight * 0.02 * amount * smooth(Math.abs(state.centerY.velocity) / Math.max(1, baseHeight * 10));
  const width = baseWidth * (1 + 0.1 * swell) + stretchX;
  const height = baseHeight * (1 + 0.14 * swell) + stretchY;
  const baseX = state.centerX.value - baseWidth / 2;
  const baseY = state.centerY.value - baseHeight / 2;
  return {
    x: state.centerX.value + (Math.sign(state.centerX.velocity) * stretchX) / 2 - width / 2,
    y: state.centerY.value + (Math.sign(state.centerY.velocity) * stretchY) / 2 - height / 2,
    width,
    height,
    baseX,
    baseY,
    baseWidth,
    baseHeight,
    swell,
    phase: state.phase,
    velocityX: state.centerX.velocity,
    velocityY: state.centerY.velocity,
  };
}
