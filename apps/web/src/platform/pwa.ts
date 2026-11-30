import { registerSW } from 'virtual:pwa-register';

/**
 * Registers the service worker. `onUpdate` runs when a new version is waiting;
 * calling the function it receives activates that version and reloads the page.
 */
export function registerServiceWorker(onUpdate: (activate: () => void) => void): void {
  const updateSW = registerSW({
    onNeedRefresh: () => onUpdate(() => void updateSW(true)),
  });
}
