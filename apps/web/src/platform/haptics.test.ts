import { afterEach, describe, expect, it, vi } from 'vitest';
import { tick } from './haptics';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('tick', () => {
  it('vibrates briefly where supported', () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal('navigator', { vibrate });
    tick();
    expect(vibrate).toHaveBeenCalledWith(10);
  });

  it('does nothing where unsupported (iOS Safari)', () => {
    vi.stubGlobal('navigator', {});
    expect(() => tick()).not.toThrow();
  });
});
