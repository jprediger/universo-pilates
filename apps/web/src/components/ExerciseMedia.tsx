import { type PhotoVariant, photoUrl, previewUrl, videoUrl } from '@universo/shared';
import { PersonStanding } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/** An exercise photo, or a neutral placeholder when it has none. Size it with `className`. */
export function ExerciseImage({
  photoKey,
  variant,
  className,
  loading = 'lazy',
}: {
  photoKey: string | null;
  variant: PhotoVariant;
  className?: string;
  loading?: 'lazy' | 'eager';
}) {
  if (!photoKey) {
    return (
      <div
        aria-hidden
        className={cn('flex items-center justify-center bg-muted text-muted-foreground', className)}
      >
        <PersonStanding className="size-1/3 max-h-20 max-w-20 stroke-1 opacity-60" />
      </div>
    );
  }
  return (
    <img
      src={photoUrl(photoKey, variant)}
      alt=""
      loading={loading}
      decoding="async"
      className={cn('bg-muted object-cover', className)}
    />
  );
}

/**
 * Exercise video: loads nothing until played, showing its poster meanwhile.
 * With `loop` it plays muted on repeat, like a GIF; a tap reveals the controls to seek.
 */
export function ExerciseVideo({
  videoKey,
  posterKey,
  loop = false,
  className,
}: {
  videoKey: string;
  posterKey: string | null;
  loop?: boolean;
  className?: string;
}) {
  const [controls, setControls] = useState(!loop);
  return (
    <video
      controls={controls}
      onClick={() => setControls(true)}
      autoPlay={loop}
      muted={loop}
      loop={loop}
      playsInline
      preload={loop ? 'auto' : 'none'}
      src={videoUrl(videoKey)}
      poster={posterKey ? photoUrl(posterKey, 'display') : undefined}
      className={cn('aspect-video w-full rounded-xl bg-muted object-contain', className)}
    />
  );
}

/**
 * The video's small looping preview for grids: plays muted only while on screen, never with
 * reduced motion. Until the API has made the preview (or if it failed) the poster stays.
 */
export function ExercisePreview({
  videoKey,
  posterKey,
  className,
}: {
  videoKey: string;
  posterKey: string | null;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          video.play().catch(() => {
            // Preview not made yet (404): keep the poster and stop asking until the next visit.
            if (video.error) {
              observer.disconnect();
            }
          });
        } else {
          video.pause();
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);
  return (
    <video
      ref={ref}
      aria-hidden
      muted
      loop
      playsInline
      preload="none"
      src={previewUrl(videoKey)}
      poster={posterKey ? photoUrl(posterKey, 'thumb') : undefined}
      className={cn('bg-muted object-cover', className)}
    />
  );
}
