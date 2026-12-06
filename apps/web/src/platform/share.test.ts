import { afterEach, describe, expect, it, vi } from 'vitest';
import { shareLink } from './share';

afterEach(() => {
  vi.unstubAllGlobals();
});

const url = 'https://app.test/convite/abc';

describe('shareLink', () => {
  it('uses the share sheet where supported', async () => {
    const share = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { share });
    expect(await shareLink(url, 'Convite')).toBe('shared');
    expect(share).toHaveBeenCalledWith({ text: 'Convite', url });
  });

  it('reports a dismissed share sheet without copying', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    const share = vi.fn(() => Promise.reject(new DOMException('', 'AbortError')));
    vi.stubGlobal('navigator', { share, clipboard: { writeText } });
    expect(await shareLink(url, 'Convite')).toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies the link where sharing is unsupported or fails', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    expect(await shareLink(url, 'Convite')).toBe('copied');
    const share = vi.fn(() => Promise.reject(new DOMException('', 'NotAllowedError')));
    vi.stubGlobal('navigator', { share, clipboard: { writeText } });
    expect(await shareLink(url, 'Convite')).toBe('copied');
    expect(writeText).toHaveBeenCalledTimes(2);
  });
});
