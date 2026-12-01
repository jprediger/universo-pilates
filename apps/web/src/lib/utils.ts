import { type ClassValue, clsx } from 'clsx';
import { useEffect, useState } from 'react';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Fade-and-rise for items that replace a loading skeleton (pair with `entranceDelay`). */
export const entranceClass =
  'motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 fill-mode-both duration-300';

/** Staggers the entrance down a list; capped, so long lists don't keep the user waiting. */
export function entranceDelay(index: number) {
  return { animationDelay: `${Math.min(index, 10) * 30}ms` };
}

/** `value`, updated only after it stops changing for `ms` (search-as-you-type). */
export function useDebounced<T>(value: T, ms = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}
