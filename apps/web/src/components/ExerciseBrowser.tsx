import type { UseQueryResult } from '@tanstack/react-query';
import type { ExerciseSummary } from '@universo/shared';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { ExerciseImage } from '@/components/ExerciseMedia';
import { QueryError } from '@/components/QueryError';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useCategories } from '@/lib/exercises';
import { entranceClass, entranceDelay } from '@/lib/utils';

const ALL = 'all';

/** Search by name + category filter of the exercise library. `category` '' means all. */
export function ExerciseFilters({
  search,
  onSearchChange,
  category,
  onCategoryChange,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  category: string;
  onCategoryChange: (slug: string) => void;
}) {
  const categories = useCategories();
  return (
    <>
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          placeholder="Buscar por nome"
          aria-label="Buscar exercício por nome"
          className="pl-10"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </div>

      <ToggleGroup
        type="single"
        variant="outline"
        spacing={2}
        aria-label="Filtrar por categoria"
        className="flex-wrap"
        value={category || ALL}
        onValueChange={(value) => onCategoryChange(value && value !== ALL ? value : '')}
      >
        {[{ slug: ALL, name: 'Todos' }, ...(categories.data ?? [])].map((c) => (
          <ToggleGroupItem
            key={c.slug}
            value={c.slug}
            className="rounded-full px-4 data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
          >
            {c.name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </>
  );
}

export const exerciseCardClass =
  'flex h-full w-full flex-col overflow-hidden rounded-xl border bg-card text-left transition-[color,border-color,scale] outline-none hover:border-ring active:scale-[0.97] focus-visible:ring-[3px] focus-visible:ring-ring/50';

/** Thumbnail and name; wrap it in a link or button with `exerciseCardClass`. */
export function ExerciseCardContent({ exercise }: { exercise: ExerciseSummary }) {
  return (
    <>
      <ExerciseImage
        photoKey={exercise.photoKey}
        variant="thumb"
        className="aspect-square w-full"
      />
      <p className="line-clamp-2 min-h-[3.25rem] p-2 text-sm leading-snug font-medium">
        {exercise.name}
      </p>
    </>
  );
}

/** Thumbnail grid with loading, error and empty states; `children` renders each card. */
export function ExerciseGrid({
  exercises,
  children,
}: {
  exercises: UseQueryResult<ExerciseSummary[]>;
  children: (exercise: ExerciseSummary) => React.ReactNode;
}) {
  // Cards rise in only when they replace the skeleton, not when shown from cache.
  const [animateIn] = useState(exercises.isPending);
  if (exercises.isError) {
    return <QueryError error={exercises.error} onRetry={() => exercises.refetch()} />;
  }
  if (exercises.data?.length === 0) {
    return <p className="py-8 text-center text-muted-foreground">Nenhum exercício encontrado.</p>;
  }
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
      {exercises.isPending
        ? Array.from({ length: 6 }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static loading placeholders
            <li key={i} className="aspect-[4/5] animate-pulse rounded-xl bg-muted" />
          ))
        : exercises.data.map((exercise, index) => (
            <li
              key={exercise.id}
              className={animateIn ? entranceClass : undefined}
              style={animateIn ? entranceDelay(index) : undefined}
            >
              {children(exercise)}
            </li>
          ))}
    </ul>
  );
}
