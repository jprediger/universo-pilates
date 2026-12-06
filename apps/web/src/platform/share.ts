/** Sharing and clipboard. Swap for Capacitor Share / Clipboard later. */

/** Opens the phone's share sheet (Web Share API), or copies the URL where unsupported. */
export async function shareLink(
  url: string,
  text: string,
): Promise<'shared' | 'copied' | 'cancelled'> {
  if (navigator.share) {
    try {
      await navigator.share({ text, url });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return 'cancelled';
      }
      // Any other failure (not allowed, unsupported data): fall back to copying.
    }
  }
  await navigator.clipboard.writeText(url);
  return 'copied';
}

export function copyText(text: string): Promise<void> {
  return navigator.clipboard.writeText(text);
}
