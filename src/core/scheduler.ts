/** One shared animation-frame loop for active consumers only. */
export type FrameListener = (deltaSeconds: number) => void;

type Subscription = { callback: FrameListener };
const listeners = new Set<Subscription>();
let frame: number | null = null;
let previousTime: number | null = null;

function schedule(): void {
  if (frame === null && listeners.size && typeof globalThis.requestAnimationFrame === 'function') {
    frame = globalThis.requestAnimationFrame(tick);
  }
}

function report(error: unknown): void {
  // Report asynchronous callback errors without preventing other consumers
  // from receiving their frame or accidentally leaving the loop wedged.
  if (typeof globalThis.reportError === 'function') globalThis.reportError(error);
  else
    globalThis.setTimeout(() => {
      throw error;
    }, 0);
}

function tick(time: number): void {
  frame = null;
  // Cap long pauses, such as a tab returning from the background.
  const dt = previousTime === null ? 0 : Math.max(0, Math.min(0.05, (time - previousTime) / 1000));
  previousTime = time;
  for (const sub of [...listeners]) {
    if (!listeners.has(sub)) continue;
    try {
      sub.callback(dt);
    } catch (error) {
      report(error);
    }
  }
  if (listeners.size) schedule();
  else previousTime = null;
}

/**
 * Subscribe to frame updates. Disposing the last subscriber cancels the
 * pending frame. No window access occurs until this function is called.
 */
export function onFrame(callback: FrameListener): () => void {
  if (typeof globalThis.requestAnimationFrame !== 'function') return () => {};
  const subscription: Subscription = { callback };
  listeners.add(subscription);
  schedule();
  return () => {
    if (!listeners.delete(subscription)) return;
    if (!listeners.size) {
      if (frame !== null && typeof globalThis.cancelAnimationFrame === 'function')
        globalThis.cancelAnimationFrame(frame);
      frame = null;
      previousTime = null;
    }
  };
}
