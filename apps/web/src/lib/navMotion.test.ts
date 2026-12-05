import { afterEach, describe, expect, it, vi } from 'vitest';
import { navDirection, topBarHidden, trackNavDirection } from './navMotion';

const nav = (from: string, to: string, action: 'PUSH' | 'POP' | 'REPLACE' = 'PUSH') =>
  navDirection({ from, to, action, browserAnimated: false });

describe('navDirection', () => {
  it('pushes deeper pages forward and pops them back', () => {
    expect(nav('/alunos', '/alunos/1')).toBe('forward');
    expect(nav('/alunos/1', '/treinos/2')).toBe('forward');
    expect(nav('/treinos/2', '/exercicios/3')).toBe('forward');
    expect(nav('/alunos/1', '/alunos', 'POP')).toBe('back');
    expect(nav('/alunos', '/alunos/1', 'POP')).toBe('back');
  });

  it('treats a replace (save, delete, back from a deep link) as closing the page', () => {
    expect(nav('/alunos/novo', '/alunos/9', 'REPLACE')).toBe('back');
    expect(nav('/alunos/1/treinos/novo', '/treinos/9', 'REPLACE')).toBe('back');
    expect(nav('/alunos/1', '/alunos', 'REPLACE')).toBe('back');
    expect(nav('/treinos/2', '/alunos/1', 'REPLACE')).toBe('back');
  });

  it('fades when a bottom tab is tapped', () => {
    expect(nav('/alunos/1', '/exercicios')).toBe('fade');
    expect(nav('/exercicios/3', '/alunos')).toBe('fade');
  });

  it('opens class mode as a cover and closes it downwards', () => {
    expect(nav('/alunos/1', '/aula/2')).toBe('cover-up');
    expect(nav('/aula/2', '/alunos/1', 'POP')).toBe('cover-down');
    expect(nav('/aula/2', '/alunos/1', 'REPLACE')).toBe('cover-down');
  });

  it('marks same-page updates (tabs in the query string) as tab', () => {
    expect(nav('/alunos/1', '/alunos/1', 'REPLACE')).toBe('tab');
  });

  it('skips animation when the browser already animated the back swipe', () => {
    expect(
      navDirection({ from: '/alunos/1', to: '/alunos', action: 'POP', browserAnimated: true }),
    ).toBe('none');
  });
});

describe('trackNavDirection', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('ignores same-URL updates, so a running transition keeps its animation', () => {
    const root = { dataset: {} as Record<string, string> };
    vi.stubGlobal('document', { documentElement: root });
    vi.stubGlobal('window', { addEventListener: () => undefined });
    let notify: (state: unknown) => void = () => undefined;
    const at = (pathname: string, historyAction = 'PUSH', search = '') => ({
      location: { pathname, search },
      historyAction,
    });
    const router = {
      state: at('/exercicios/1'),
      subscribe: (listener: typeof notify) => {
        notify = listener;
      },
    } as unknown as Parameters<typeof trackNavDirection>[0];

    trackNavDirection(router);
    notify(at('/exercicios', 'POP'));
    expect(root.dataset.nav).toBe('back');
    // The list re-writes its (unchanged) filters into the URL on mount.
    notify(at('/exercicios', 'REPLACE'));
    expect(root.dataset.nav).toBe('back');
    notify(at('/exercicios', 'REPLACE', '?q=roll'));
    expect(root.dataset.nav).toBe('tab');
  });
});

describe('topBarHidden', () => {
  it('always shows the bar near the top', () => {
    expect(topBarHidden(200, 40)).toBe(false);
    expect(topBarHidden(0, 56)).toBe(false);
  });

  it('hides on scroll down and shows on scroll up', () => {
    expect(topBarHidden(100, 200)).toBe(true);
    expect(topBarHidden(300, 200)).toBe(false);
  });

  it('ignores tiny moves', () => {
    expect(topBarHidden(200, 205)).toBeUndefined();
    expect(topBarHidden(200, 195)).toBeUndefined();
  });
});
