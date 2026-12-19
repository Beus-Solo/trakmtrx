import { useEffect, useRef, useState } from 'react';

// Counts from the number currently on screen to `target`, so a total that changes — an item added,
// a bill ticked off, or the card switching between tabs — visibly ticks to its new value rather than
// snapping. The first render shows the target as-is, and with "reduce motion" on it never animates.
export const useAnimatedNumber = (target: number, duration = 550) => {
  const [value, setValue] = useState(target);
  const shown = useRef(target);
  const frame = useRef(0);

  useEffect(() => {
    if (shown.current === target) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      shown.current = target;
      setValue(target);
      return;
    }
    const from = shown.current;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      shown.current = from + (target - from) * eased;
      setValue(shown.current);
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [target, duration]);

  return value;
};
