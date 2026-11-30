import { Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ExerciseImage } from '@/components/ExerciseMedia';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useCategories, useExercises } from '@/lib/exercises';

const ALL = 'all';

export function ExercisesPage() {
  // Filters live in the URL, so coming back from an exercise keeps them.
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const category = params.get('categoria') ?? '';
  const [search, setSearch] = useState(q);
  const categories = useCategories();
  const exercises = useExercises(q, category);

  useEffect(() => {
    const timer = setTimeout(() => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          const value = search.trim();
          if (value) {
            next.set('q', value);
          } else {
            next.delete('q');
          }
          return next;
        },
        { replace: true },
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [search, setParams]);

  function selectCategory(value: string) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value && value !== ALL) {
          next.set('categoria', value);
        } else {
          next.delete('categoria');
        }
        return next;
      },
      { replace: true },
    );
  }

  return (
    // Bottom padding keeps the last row clear of the floating button.
    <section className="flex flex-col gap-4 pb-20">
      <h1 className="text-xl font-semibold">Exercícios</h1>

      <Button
        asChild
        size="lg"
        className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[calc(5rem+env(safe-area-inset-bottom))] z-10 h-12 rounded-2xl px-5 shadow-lg"
      >
        <Link to="/exercicios/novo">
          <Plus aria-hidden className="size-5" />
          Novo exercício
        </Link>
      </Button>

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
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      <ToggleGroup
        type="single"
        variant="outline"
        spacing={2}
        aria-label="Filtrar por categoria"
        className="flex-wrap"
        value={category || ALL}
        onValueChange={selectCategory}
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

      {exercises.isError ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <p className="text-muted-foreground">{exercises.error.message}</p>
          <Button variant="outline" onClick={() => exercises.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : exercises.data?.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">Nenhum exercício encontrado.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {exercises.isPending
            ? Array.from({ length: 6 }, (_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: static loading placeholders
                <li key={i} className="aspect-[4/5] animate-pulse rounded-xl bg-muted" />
              ))
            : exercises.data.map((exercise) => (
                <li key={exercise.id}>
                  <Link
                    to={`/exercicios/${exercise.id}`}
                    className="flex h-full flex-col overflow-hidden rounded-xl border bg-card transition-colors outline-none hover:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <ExerciseImage
                      photoKey={exercise.photoKey}
                      variant="thumb"
                      className="aspect-square w-full"
                    />
                    <p className="line-clamp-2 min-h-[3.25rem] p-2 text-sm leading-snug font-medium">
                      {exercise.name}
                    </p>
                  </Link>
                </li>
              ))}
        </ul>
      )}
    </section>
  );
}
