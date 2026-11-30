import { type PhotoVariant, photoUrl, videoUrl } from '@universo/shared';
import { PersonStanding } from 'lucide-react';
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

/** Exercise video: loads nothing until played, showing its poster meanwhile. */
export function ExerciseVideo({
  videoKey,
  posterKey,
  className,
}: {
  videoKey: string;
  posterKey: string | null;
  className?: string;
}) {
  return (
    // biome-ignore lint/a11y/useMediaCaption: instructor-recorded demo videos, no speech
    <video
      controls
      playsInline
      preload="none"
      src={videoUrl(videoKey)}
      poster={posterKey ? photoUrl(posterKey, 'display') : undefined}
      className={cn('aspect-video w-full rounded-xl bg-muted object-contain', className)}
    />
  );
}
