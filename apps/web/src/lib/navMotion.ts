import type { createBrowserRouter } from 'react-router';

export type NavDirection = 'forward' | 'back' | 'fade' | 'tab' | 'cover-up' | 'cover-down' | 'none';

const tabRoots = ['/alunos', '/exercicios'];
const isClass = (path: string) => path.startsWith('/aula/');

/** Which page animation a navigation gets; `index.css` styles each one through `html[data-nav]`. */
export function navDirection({
  from,
  to,
  action,
  browserAnimated,
}: {
  from: string;
  to: string;
  /** React Router's history action: PUSH, POP or REPLACE. */
  action: string;
  /** iOS Safari animates its own back swipe; animating again would play it twice. */
  browserAnimated: boolean;
}): NavDirection {
  if (browserAnimated) {
    return 'none';
  }
  if (from === to) {
    return 'tab';
  }
  if (isClass(to)) {
    return 'cover-up';
  }
  if (isClass(from)) {
    return 'cover-down';
  }
  if (action === 'PUSH') {
    return tabRoots.includes(to) ? 'fade' : 'forward';
  }
  // POP, or a REPLACE closing a page: save, delete, back from a deep link.
  return 'back';
}

/**
 * Keeps `<html data-nav>` in step with the router. Subscribed before the RouterProvider mounts,
 * so the attribute is set before React Router starts the view transition.
 */
export function trackNavDirection(router: ReturnType<typeof createBrowserRouter>) {
  let browserAnimated = false;
  window.addEventListener(
    'popstate',
    (event) => {
      browserAnimated = event.hasUAVisualTransition;
    },
    { capture: true },
  );
  let last = router.state.location;
  router.subscribe((state) => {
    // Fetchers and revalidations also notify; only a new location is a navigation.
    if (state.location === last) {
      return;
    }
    const from = last.pathname;
    const to = state.location.pathname;
    document.documentElement.dataset.nav = navDirection({
      from,
      to,
      action: state.historyAction,
      browserAnimated: state.historyAction === 'POP' && browserAnimated,
    });
    last = state.location;
    browserAnimated = false;
  });
}
