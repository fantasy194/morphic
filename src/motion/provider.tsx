'use client';

import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { createSpring, materialDefaults, type SpringController } from '../core/index.js';

export interface MotionSettings {
  stiffness: number;
  /** Damping ratio, where 1 is critically damped. */
  damping: number;
  /** Attraction strength on the interval [0, 1]. */
  attraction: number;
  /** Concave fillet radius in the SVG's coordinate units. */
  radius: number;
  /** Local joint softness, 0–10. Zero also disables motion blur on rolling digits. */
  fusionBlur: number;
  /** Lamé exponent of rectangular control corners. 2 is round, 5 is squarer. */
  superellipse: number;
  reducedMotion: boolean;
}

export interface MotionProviderProps extends Partial<MotionSettings> {
  children: ReactNode;
}

const initialSettings: MotionSettings = { ...materialDefaults, reducedMotion: false };
const MotionContext = createContext<MotionSettings>(initialSettings);

/** Provide shared material settings without adding a DOM element. */
export function MotionProvider({
  children,
  stiffness,
  damping,
  attraction,
  radius,
  fusionBlur,
  superellipse,
  reducedMotion,
}: MotionProviderProps) {
  const parent = useContext(MotionContext);
  const settings = useMemo<MotionSettings>(() => {
    if (damping !== undefined && (!Number.isFinite(damping) || damping <= 0)) {
      throw new RangeError('MotionProvider requires positive damping');
    }
    return {
      stiffness: Number.isFinite(stiffness) && stiffness! > 0 ? stiffness! : parent.stiffness,
      damping: Number.isFinite(damping) && damping! > 0 ? damping! : parent.damping,
      attraction: Number.isFinite(attraction) ? Math.max(0, Math.min(1, attraction!)) : parent.attraction,
      radius: Number.isFinite(radius) && radius! > 0 ? radius! : parent.radius,
      fusionBlur: Number.isFinite(fusionBlur) ? Math.max(0, Math.min(10, fusionBlur!)) : parent.fusionBlur,
      superellipse: Number.isFinite(superellipse)
        ? Math.max(2, Math.min(5, superellipse!))
        : parent.superellipse,
      // A nested provider cannot accidentally re-enable motion that an outer
      // provider has explicitly disabled.
      reducedMotion: parent.reducedMotion || reducedMotion === true,
    };
  }, [parent, stiffness, damping, attraction, radius, fusionBlur, superellipse, reducedMotion]);
  return <MotionContext.Provider value={settings}>{children}</MotionContext.Provider>;
}

const reducedQuery = '(prefers-reduced-motion: reduce)';
function getMediaQuery(): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
  return window.matchMedia(reducedQuery);
}
const preferenceSubscribers = new Set<() => void>();
let observedMedia: MediaQueryList | null = null;
let motionPreference: boolean | undefined;
function notifyPreference(event: MediaQueryListEvent): void {
  // Publish one consistent snapshot to all controls. Re-reading a live
  // MediaQueryList from every animated render can race the change event.
  motionPreference = event.matches;
  for (const subscriber of [...preferenceSubscribers]) {
    if (preferenceSubscribers.has(subscriber)) subscriber();
  }
}
function subscribeToPreference(onChange: () => void): () => void {
  if (!observedMedia) {
    observedMedia = getMediaQuery();
    if (observedMedia && typeof observedMedia.addEventListener === 'function') {
      motionPreference = observedMedia.matches;
      observedMedia.addEventListener('change', notifyPreference);
    } else if (observedMedia && typeof observedMedia.addListener === 'function') {
      motionPreference = observedMedia.matches;
      observedMedia.addListener(notifyPreference);
    }
  }
  preferenceSubscribers.add(onChange);
  return () => {
    preferenceSubscribers.delete(onChange);
    if (preferenceSubscribers.size || !observedMedia) return;
    if (typeof observedMedia.removeEventListener === 'function')
      observedMedia.removeEventListener('change', notifyPreference);
    else if (typeof observedMedia.removeListener === 'function')
      observedMedia.removeListener(notifyPreference);
    observedMedia = null;
    motionPreference = undefined;
  };
}
function getPreference(): boolean {
  return motionPreference ?? (observedMedia ?? getMediaQuery())?.matches ?? false;
}
// A conservative server snapshot avoids introducing motion before hydration.
function getServerPreference(): boolean {
  return true;
}

/** Shared settings with the live operating-system motion preference applied. */
export function useMotion(): MotionSettings {
  const settings = useContext(MotionContext);
  const systemReduced = useSyncExternalStore(subscribeToPreference, getPreference, getServerPreference);
  return useMemo(
    () => ({ ...settings, reducedMotion: settings.reducedMotion || systemReduced }),
    [settings, systemReduced],
  );
}

export interface UseSpringOptions {
  stiffness?: number;
  damping?: number;
  precision?: number;
  /** Render this initial value and animate to the target on mount. */
  from?: number;
  /** Jump to the target and cancel any pending animation. */
  immediate?: boolean;
  /** Start a changed target from rest at the current position. Defaults to preserving momentum. */
  resetVelocity?: boolean;
  /** Delay before moving, in milliseconds. */
  delay?: number;
}

const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

function useSpringDriver(
  target: number,
  onUpdate: (value: number) => void,
  options: UseSpringOptions,
  settings: MotionSettings,
): void {
  const first = settings.reducedMotion || options.immediate ? target : (options.from ?? target);
  const current = useRef(first);
  const callback = useRef(onUpdate);
  const driver = useRef<SpringController | null>(null);

  useClientLayoutEffect(() => {
    callback.current = onUpdate;
  }, [onUpdate]);
  useClientLayoutEffect(() => {
    const spring = createSpring(current.current);
    driver.current = spring;
    const unsubscribe = spring.subscribe((value) => {
      current.current = value;
      callback.current(value);
    });
    // The direct-effect variant needs its initial value on mount as well.
    callback.current(spring.value);
    return () => {
      driver.current = null;
      unsubscribe();
      spring.destroy();
    };
  }, []);

  useClientLayoutEffect(() => {
    const spring = driver.current;
    if (!spring) return;
    spring.configure({
      stiffness: options.stiffness ?? settings.stiffness,
      damping: options.damping ?? settings.damping,
      precision: options.precision,
    });
    // Reconfiguring an in-flight spring alone must not interrupt its motion.
    if (options.resetVelocity && spring.target !== target) spring.set(spring.value, { immediate: true });
    spring.set(target, { immediate: settings.reducedMotion || options.immediate, delay: options.delay });
  }, [
    target,
    options.stiffness,
    options.damping,
    options.precision,
    options.immediate,
    options.resetVelocity,
    options.delay,
    settings.stiffness,
    settings.damping,
    settings.reducedMotion,
  ]);
}

/** Animate a number and rerender the caller as it changes. */
export function useSpring(target: number, options: UseSpringOptions = {}): number {
  const settings = useMotion();
  const [value, setValue] = useState(() =>
    settings.reducedMotion || options.immediate ? target : (options.from ?? target),
  );
  useSpringDriver(target, setValue, options, settings);
  // The semantic target takes effect in the render that requests reduced
  // motion, before the layout-effect cleanup of any outstanding frame.
  return settings.reducedMotion || options.immediate ? target : value;
}

/** Animate a number without causing a React render for every animation frame. */
export function useSpringEffect(
  target: number,
  onUpdate: (value: number) => void,
  options: UseSpringOptions = {},
): void {
  const settings = useMotion();
  useSpringDriver(target, onUpdate, options, settings);
}
