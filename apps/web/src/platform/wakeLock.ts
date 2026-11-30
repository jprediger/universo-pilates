/** Keeps the screen awake (Wake Lock API). Swap for a Capacitor plugin later. */

/**
 * Asks the browser to keep the screen on until the returned cleanup is called.
 * Silently does nothing where unsupported or refused (e.g. battery saver).
 */
export function keepScreenOn(): () => void {
  const wakeLock = navigator.wakeLock;
  if (!wakeLock) {
    return () => undefined;
  }
  let active = true;
  let sentinel: WakeLockSentinel | undefined;

  const request = () => {
    wakeLock.request('screen').then(
      (lock) => {
        if (active) {
          sentinel = lock;
        } else {
          lock.release().catch(() => undefined);
        }
      },
      () => undefined,
    );
  };
  // The browser releases the lock whenever the page is hidden.
  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      request();
    }
  };

  request();
  document.addEventListener('visibilitychange', onVisibilityChange);
  return () => {
    active = false;
    document.removeEventListener('visibilitychange', onVisibilityChange);
    sentinel?.release().catch(() => undefined);
  };
}
