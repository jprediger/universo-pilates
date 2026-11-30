import { afterEach, describe, expect, it, vi } from 'vitest';
import { keepScreenOn } from './wakeLock';

/** Minimal `document` stand-in: visibility state plus event listeners. */
function fakeDocument() {
  const target = new EventTarget();
  return Object.assign(target, { visibilityState: 'visible' as DocumentVisibilityState });
}

function fakeWakeLock() {
  const sentinels: { release: ReturnType<typeof vi.fn> }[] = [];
  const request = vi.fn(async () => {
    const sentinel = { release: vi.fn(async () => undefined) };
    sentinels.push(sentinel);
    return sentinel;
  });
  return { request, sentinels };
}

const flush = () => new Promise((resolve) => setTimeout(resolve));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('keepScreenOn', () => {
  it('does nothing where the Wake Lock API is unsupported', () => {
    vi.stubGlobal('navigator', {});
    vi.stubGlobal('document', fakeDocument());
    const release = keepScreenOn();
    expect(() => release()).not.toThrow();
  });

  it('requests a screen lock and releases it on cleanup', async () => {
    const wakeLock = fakeWakeLock();
    vi.stubGlobal('navigator', { wakeLock });
    vi.stubGlobal('document', fakeDocument());
    const release = keepScreenOn();
    await flush();
    expect(wakeLock.request).toHaveBeenCalledWith('screen');
    release();
    expect(wakeLock.sentinels[0]?.release).toHaveBeenCalled();
  });

  it('swallows a rejected request', async () => {
    const request = vi.fn(() => Promise.reject(new Error('NotAllowedError')));
    vi.stubGlobal('navigator', { wakeLock: { request } });
    vi.stubGlobal('document', fakeDocument());
    const release = keepScreenOn();
    await flush();
    expect(request).toHaveBeenCalled();
    expect(() => release()).not.toThrow();
  });

  it('requests again when the page becomes visible, and stops after cleanup', async () => {
    const wakeLock = fakeWakeLock();
    const doc = fakeDocument();
    vi.stubGlobal('navigator', { wakeLock });
    vi.stubGlobal('document', doc);
    const release = keepScreenOn();
    await flush();

    // The browser drops the lock when the page is hidden.
    doc.visibilityState = 'hidden';
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(wakeLock.request).toHaveBeenCalledTimes(1);

    doc.visibilityState = 'visible';
    doc.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(wakeLock.request).toHaveBeenCalledTimes(2);

    release();
    expect(wakeLock.sentinels[1]?.release).toHaveBeenCalled();
    doc.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(wakeLock.request).toHaveBeenCalledTimes(2);
  });

  it('releases a lock granted after cleanup', async () => {
    const wakeLock = fakeWakeLock();
    vi.stubGlobal('navigator', { wakeLock });
    vi.stubGlobal('document', fakeDocument());
    const release = keepScreenOn();
    release();
    await flush();
    expect(wakeLock.sentinels[0]?.release).toHaveBeenCalled();
  });
});
