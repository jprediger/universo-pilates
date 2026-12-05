import type { ExerciseSummary } from '@universo/shared';
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams, useViewTransitionState } from 'react-router';
import {
  ExerciseCardContent,
  ExerciseFilters,
  ExerciseGrid,
  exerciseCardClass,
} from '@/components/ExerciseBrowser';
import { Button } from '@/components/ui/button';
import { useExercises } from '@/lib/exercises';
import { cn } from '@/lib/utils';

/** Card whose thumbnail grows into the detail photo (shared element, see ExerciseDetailPage). */
function ExerciseCard({ exercise }: { exercise: ExerciseSummary }) {
  const to = `/exercicios/${exercise.id}`;
  // Named only while this card's transition runs: view-transition names must be unique.
  const morphing = useViewTransitionState(to);
  return (
    <Link
      viewTransition
      to={to}
      className={cn(
        exerciseCardClass,
        morphing && '[&>:first-child]:[view-transition-name:exercise-photo]',
      )}
    >
      <ExerciseCardContent exercise={exercise} />
    </Link>
  );
}

export function ExercisesPage() {
  // Filters live in the URL, so coming back from an exercise keeps them.
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const category = params.get('categoria') ?? '';
  const apparatus = params.get('aparelho') ?? '';
  const [search, setSearch] = useState(q);
  const exercises = useExercises(q, category, apparatus ? [apparatus] : []);

  useEffect(() => {
    // Skipped when unchanged: a same-URL navigation on mount would cut into the back transition.
    if (search.trim() === q) {
      return;
    }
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
  }, [search, q, setParams]);

  function setFilter(name: 'categoria' | 'aparelho', value: string) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) {
          next.set(name, value);
        } else {
          next.delete(name);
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
        <Link viewTransition to="/exercicios/novo">
          <Plus aria-hidden className="size-5" />
          Novo exercício
        </Link>
      </Button>

      <ExerciseFilters
        search={search}
        onSearchChange={setSearch}
        category={category}
        onCategoryChange={(value) => setFilter('categoria', value)}
        apparatus={apparatus}
        onApparatusChange={(value) => setFilter('aparelho', value)}
      />

      <ExerciseGrid exercises={exercises}>
        {(exercise) => <ExerciseCard exercise={exercise} />}
      </ExerciseGrid>
    </section>
  );
}
