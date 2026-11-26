import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from './useReducedMotion';

export interface UseProgressAnimationOptions {
  /** Target percentage (0-100 visual fill; logical percentage may exceed 100 for counters). */
  targetPercent: number;
  /** Target numeric value for optional animated counter (defaults to targetPercent). */
  targetCounterValue?: number;
  /** Fill transition duration in ms (800-1200ms per SaaS analytics spec). */
  durationMs?: number;
  /** Delay after mount before starting entrance so skeleton exit transition completes first. */
  startDelayMs?: number;
  /** Set false to keep indicator at 0% until data is ready. */
  isReady?: boolean;
  /** Enable smooth counter interpolation alongside fill transition. */
  animateCounter?: boolean;
}

export interface UseProgressAnimationResult {
  /** Current visual fill percentage (0-100). Starts at 0 and animates smoothly. */
  fillPercent: number;
  /** Current animated counter value. */
  counterValue: number;
  /** Transition duration CSS string (0ms when reduced motion is active or before entrance starts). */
  transitionDuration: string;
  /** Whether the entrance transition has been triggered. */
  hasStarted: boolean;
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Independent progress bar entrance & update animation lifecycle:
 * 1. Starts at 0% on initial mount so final value never flashes prematurely.
 * 2. Waits `startDelayMs` (default 220ms) so skeleton exit completes before fill begins.
 * 3. Smoothly animates 0% -> target over `durationMs` (default 950ms ease-out).
 * 4. Keeps completed state stable across unrelated rerenders and background refetches.
 * 5. Smoothly interpolates when `targetPercent` changes after entrance completes.
 */
export function useProgressAnimation({
  targetPercent,
  targetCounterValue,
  durationMs = 950,
  startDelayMs = 220,
  isReady = true,
  animateCounter = false,
}: UseProgressAnimationOptions): UseProgressAnimationResult {
  const prefersReducedMotion = useReducedMotion();
  const clampedTarget = clampPercent(targetPercent);
  const resolvedCounterTarget = targetCounterValue ?? targetPercent;

  const hasEnteredRef = useRef(false);
  const prevCounterRef = useRef(0);

  const [fillPercent, setFillPercent] = useState<number>(() =>
    prefersReducedMotion && isReady ? clampedTarget : 0
  );
  const [counterValue, setCounterValue] = useState<number>(() =>
    prefersReducedMotion && isReady ? resolvedCounterTarget : 0
  );
  const [hasStarted, setHasStarted] = useState<boolean>(() =>
    prefersReducedMotion && isReady
  );

  // Trigger entrance once after skeleton exit completes, or update smoothly on value changes
  useEffect(() => {
    if (!isReady) return;

    if (prefersReducedMotion) {
      hasEnteredRef.current = true;
      prevCounterRef.current = resolvedCounterTarget;
      setHasStarted(true);
      setFillPercent(clampedTarget);
      setCounterValue(resolvedCounterTarget);
      return;
    }

    let delayTimer: number | undefined;
    let rafId: number | undefined;
    let counterRafId: number | undefined;

    const runCounter = (from: number, to: number) => {
      if (!animateCounter || from === to) {
        prevCounterRef.current = to;
        setCounterValue(to);
        return;
      }

      const startTime = performance.now();
      const step = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        const eased = easeOutCubic(progress);
        const current = from + (to - from) * eased;
        setCounterValue(current);

        if (progress < 1) {
          counterRafId = requestAnimationFrame(step);
        } else {
          prevCounterRef.current = to;
          setCounterValue(to);
        }
      };

      counterRafId = requestAnimationFrame(step);
    };

    if (!hasEnteredRef.current) {
      // Hold at 0% until skeleton exit finishes, then animate 0 -> target
      delayTimer = window.setTimeout(() => {
        rafId = requestAnimationFrame(() => {
          hasEnteredRef.current = true;
          setHasStarted(true);
          setFillPercent(clampedTarget);
          runCounter(0, resolvedCounterTarget);
        });
      }, startDelayMs);
    } else {
      // Subsequent data update: animate smoothly from current value to new value (never reset to 0)
      rafId = requestAnimationFrame(() => {
        setFillPercent(clampedTarget);
        runCounter(prevCounterRef.current, resolvedCounterTarget);
      });
    }

    return () => {
      if (delayTimer !== undefined) window.clearTimeout(delayTimer);
      if (rafId !== undefined) cancelAnimationFrame(rafId);
      if (counterRafId !== undefined) cancelAnimationFrame(counterRafId);
    };
  }, [
    isReady,
    clampedTarget,
    resolvedCounterTarget,
    durationMs,
    startDelayMs,
    animateCounter,
    prefersReducedMotion,
  ]);

  return {
    fillPercent,
    counterValue,
    transitionDuration: prefersReducedMotion || !hasStarted ? '0ms' : `${durationMs}ms`,
    hasStarted,
  };
}
