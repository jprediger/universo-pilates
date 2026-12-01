/** Short haptic feedback (Vibration API). Swap for Capacitor Haptics later, which also covers iOS. */

/** A light tick confirming an action. No-op where unsupported (iOS Safari) or muted by the OS. */
export function tick() {
  navigator.vibrate?.(10);
}
