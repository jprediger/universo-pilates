import { describe, expect, it } from 'vitest';
import { navDirection } from './navMotion';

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
