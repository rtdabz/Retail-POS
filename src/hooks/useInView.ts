import { useEffect, useRef, useState, type RefObject } from 'react';
import { useReducedMotion } from './useReducedMotion';

interface UseInViewOptions {
  threshold?: number;
  rootMargin?: string;
  once?: boolean;
}

/**
 * Observes whether an element has entered the viewport using IntersectionObserver.
 * Falls back to immediately visible when IntersectionObserver is unavailable
 * or when `prefers-reduced-motion: reduce` is enabled.
 */
export function useInView<T extends HTMLElement = HTMLDivElement>({
  threshold = 0.02,
  rootMargin = '0px 0px -20px 0px',
  once = true,
}: UseInViewOptions = {}): { ref: RefObject<T | null>; isInView: boolean } {
  const ref = useRef<T | null>(null);
  const reducedMotion = useReducedMotion();
  const [isInView, setIsInView] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return typeof IntersectionObserver === 'undefined';
  });

  useEffect(() => {
    if (reducedMotion) {
      setIsInView(true);
      return;
    }

    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setIsInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsInView(true);
            if (once) {
              observer.unobserve(entry.target);
            }
          } else if (!once) {
            setIsInView(false);
          }
        }
      },
      { threshold, rootMargin }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold, rootMargin, once, reducedMotion]);

  return { ref, isInView: reducedMotion || isInView };
}
