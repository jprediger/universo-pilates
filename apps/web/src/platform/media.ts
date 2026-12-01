/** Camera / file picking and client-side image processing (canvas). Swap for Capacitor later. */

/** Longest side of a photo sent to the API; the server derives its own sizes from it. */
export const UPLOAD_MAX_SIDE = 1600;

/** Scales `width × height` down (never up) so the longest side is at most `max`. */
export function fitWithin(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Opens the system picker. `capture` goes straight to the camera on phones.
 * Resolves `null` if the user cancels.
 */
export function pickFile(accept: string, capture?: 'environment'): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    if (capture) {
      input.capture = capture;
    }
    input.addEventListener('change', () => resolve(input.files?.[0] ?? null), { once: true });
    input.addEventListener('cancel', () => resolve(null), { once: true });
    input.click();
  });
}

function canvasBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, 0.85));
}

/** Draws `source` scaled to fit UPLOAD_MAX_SIDE and encodes it as webp (jpeg where unsupported). */
async function encode(source: CanvasImageSource, width: number, height: number): Promise<Blob> {
  const size = fitWithin(width, height, UPLOAD_MAX_SIDE);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  canvas.getContext('2d')?.drawImage(source, 0, 0, size.width, size.height);
  const webp = await canvasBlob(canvas, 'image/webp');
  // Older Safari silently falls back to PNG, which can exceed the size limit.
  const blob = webp?.type === 'image/webp' ? webp : await canvasBlob(canvas, 'image/jpeg');
  if (!blob) {
    throw new Error('Não foi possível processar a imagem.');
  }
  return blob;
}

/** Resizes a picked photo (any format the browser decodes, HEIC on iOS included) for upload. */
export async function resizePhoto(file: Blob): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Error('Não foi possível abrir a imagem.');
    });
    // <img> applies the EXIF orientation, so the drawn pixels are upright.
    return await encode(image, image.naturalWidth, image.naturalHeight);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Rejects instead of hanging when the browser never fires `event` (e.g. a codec it can't decode). */
function waitFor(video: HTMLVideoElement, event: string, timeoutMs = 15_000): Promise<void> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error('Não foi possível ler o vídeo.'));
    const timer = setTimeout(fail, timeoutMs);
    video.addEventListener(
      event,
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
    video.addEventListener('error', fail, { once: true });
  });
}

/** Captures a frame near the start of a video file as its poster image. */
export async function capturePoster(file: Blob): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    const loaded = waitFor(video, 'loadeddata');
    video.src = url;
    // iOS Safari buffers no frames for a detached <video> (so a seek never completes) until it
    // plays; muted inline playback needs no user gesture.
    await video.play().catch(() => undefined);
    await loaded;
    video.pause();
    const seeked = waitFor(video, 'seeked');
    // Skip a possibly black first frame; recordings may report an unknown (infinite) duration.
    video.currentTime = Number.isFinite(video.duration) ? Math.min(0.5, video.duration / 2) : 0.1;
    await seeked;
    return await encode(video, video.videoWidth, video.videoHeight);
  } finally {
    URL.revokeObjectURL(url);
  }
}
