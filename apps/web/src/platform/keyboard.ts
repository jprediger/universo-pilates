/**
 * Exposes the on-screen keyboard height as `--keyboard-inset` on `<html>`.
 * iOS Safari doesn't shrink the layout viewport for the keyboard, so `fixed bottom-0`
 * elements end up behind it; they use this variable to sit above it instead.
 */
export function trackKeyboardInset(): void {
  const viewport = window.visualViewport;
  if (!viewport) {
    return;
  }
  const update = () => {
    const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
    document.documentElement.style.setProperty('--keyboard-inset', `${Math.round(inset)}px`);
  };
  update();
  viewport.addEventListener('resize', update);
  viewport.addEventListener('scroll', update);
}
