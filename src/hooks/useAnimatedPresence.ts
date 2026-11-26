import { useEffect, useState } from 'react';

interface UseAnimatedPresenceResult {
  shouldRender: boolean;
  isVisible: boolean;
}

/**
 * Coordinates mount/unmount with CSS enter and exit transitions.
 * Unmounts immediately when `prefers-reduced-motion: reduce` is enabled.
 */
export function useAnimatedPresence(
  open: boolean,
  durationMs = 180
): UseAnimatedPresenceResult {
  const [shouldRender, setShouldRender] = useState(open);
  const [isVisible, setIsVisible] = useState(open);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (open) {
      setShouldRender(true);
      if (prefersReduced) {
        setIsVisible(true);
        return;
      }
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setIsVisible(true);
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }

    setIsVisible(false);
    if (prefersReduced) {
      setShouldRender(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, durationMs);

    return () => window.clearTimeout(timer);
  }, [open, durationMs]);

  return { shouldRender, isVisible };
}
