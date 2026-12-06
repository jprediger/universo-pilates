import type { UseQueryResult } from '@tanstack/react-query';
import {
  APPARATUS,
  APPARATUS_LABELS,
  type Apparatus,
  type ExerciseSummary,
} from '@universo/shared';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useState } from 'react';
import { ExerciseImage, ExercisePreview } from '@/components/ExerciseMedia';
import { QueryError } from '@/components/QueryError';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useCategories } from '@/lib/exercises';
import { entranceClass, entranceDelay } from '@/lib/utils';

const ALL = 'all';

export const chipClass =
  'rounded-full px-4 data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground';

type Option = { value: string; name: string };
/** One filter: `value` '' means all. */
type Filter = {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
};

/** Single-choice chips with a leading "Todos" (value ''). */
function FilterChips({ label, value, options, onChange }: Filter) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      spacing={2}
      aria-label={`Filtrar por ${label.toLowerCase()}`}
      className="flex-wrap"
      value={value || ALL}
      onValueChange={(v) => onChange(v && v !== ALL ? v : '')}
    >
      {[{ value: ALL, name: 'Todos' }, ...options].map((o) => (
        <ToggleGroupItem key={o.value} value={o.value} className={chipClass}>
          {o.name}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** A button opening a sheet with every filter; active ones show as removable chips. */
function FilterSheet({ filters, search }: { filters: Filter[]; search: React.ReactNode }) {
  const active = filters.flatMap((f) => {
    const option = f.options.find((o) => o.value === f.value);
    return option ? [{ filter: f, option }] : [];
  });
  return (
    <>
      <div className="flex gap-2">
        <div className="flex-1">{search}</div>
        <Sheet>
          <SheetTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="relative size-11 shrink-0 border-input"
              aria-label={active.length ? `Filtros (${active.length} ativos)` : 'Filtros'}
            >
              <SlidersHorizontal aria-hidden className="size-5" />
              {active.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-primary text-xs text-primary-foreground">
                  {active.length}
                </span>
              )}
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="max-h-[90dvh] gap-0 rounded-t-2xl">
            <SheetHeader>
              <SheetTitle>Filtros</SheetTitle>
              <SheetDescription className="sr-only">Filtre os exercícios.</SheetDescription>
            </SheetHeader>
            <div className="flex flex-col gap-5 overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {filters.map((f) => (
                <fieldset key={f.label} className="flex flex-col gap-2">
                  <legend className="mb-2 text-sm font-medium">{f.label}</legend>
                  <FilterChips {...f} />
                </fieldset>
              ))}
              <SheetClose asChild>
                <Button type="button" size="lg">
                  Ver exercícios
                </Button>
              </SheetClose>
            </div>
          </SheetContent>
        </Sheet>
      </div>
      {active.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {active.map(({ filter, option }) => (
            <li key={filter.label}>
              <button
                type="button"
                aria-label={`Remover filtro ${option.name}`}
                className="inline-flex h-11 items-center gap-1 rounded-full bg-primary pr-3 pl-4 text-sm font-medium text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                onClick={() => filter.onChange('')}
              >
                {option.name}
                <X aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/**
 * Search by name + apparatus and category filters of the exercise library ('' means all).
 * The apparatus filter offers `apparatusOptions` and is hidden when there is only one.
 */
export function ExerciseFilters({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  apparatus,
  onApparatusChange,
  apparatusOptions = APPARATUS,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  category: string;
  onCategoryChange: (slug: string) => void;
  apparatus: string;
  onApparatusChange: (value: string) => void;
  apparatusOptions?: readonly Apparatus[];
}) {
  const categories = useCategories();
  const filters: Filter[] = [
    ...(apparatusOptions.length > 1
      ? [
          {
            label: 'Aparelho',
            value: apparatus,
            options: apparatusOptions.map((a) => ({ value: a, name: APPARATUS_LABELS[a] })),
            onChange: onApparatusChange,
          },
        ]
      : []),
    {
      label: 'Categoria',
      value: category,
      options: (categories.data ?? []).map((c) => ({ value: c.slug, name: c.name })),
      onChange: onCategoryChange,
    },
  ];
  const searchBox = (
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
  );
  return <FilterSheet filters={filters} search={searchBox} />;
}

export const exerciseCardClass =
  'flex h-full w-full flex-col overflow-hidden rounded-xl border bg-card text-left transition-[color,border-color,scale] outline-none hover:border-ring active:scale-[0.97] focus-visible:ring-[3px] focus-visible:ring-ring/50';

/** Thumbnail and name; wrap it in a link or button with `exerciseCardClass`. */
export function ExerciseCardContent({ exercise }: { exercise: ExerciseSummary }) {
  return (
    <>
      {!exercise.photoKey && exercise.videoKey ? (
        <ExercisePreview
          videoKey={exercise.videoKey}
          posterKey={exercise.posterKey}
          className="aspect-square w-full"
        />
      ) : (
        <ExerciseImage
          photoKey={exercise.photoKey}
          variant="thumb"
          className="aspect-square w-full"
        />
      )}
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
            <li key={i} className="aspect-[4/5] skeleton rounded-xl" />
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
