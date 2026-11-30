import { ChevronRight, Play, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { exerciseCount, formatWorkoutDate, useStudentWorkouts } from '@/lib/workouts';

/** "Treinos" tab of the student detail: current workout, history and "Novo treino". */
export function StudentWorkouts({ studentId }: { studentId: string }) {
  const workouts = useStudentWorkouts(studentId);

  const newWorkout = (
    <Button asChild size="lg">
      <Link to={`/alunos/${studentId}/treinos/novo`}>
        <Plus aria-hidden className="size-5" />
        Novo treino
      </Link>
    </Button>
  );

  if (workouts.isPending) {
    return <div className="h-40 animate-pulse rounded-xl bg-muted" />;
  }
  if (workouts.isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <p className="text-muted-foreground">{workouts.error.message}</p>
        <Button variant="outline" onClick={() => workouts.refetch()}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  const [current, ...history] = workouts.data;
  if (!current) {
    return (
      <div className="flex flex-col gap-4">
        <p className="py-6 text-center text-muted-foreground">Nenhum treino criado ainda.</p>
        {newWorkout}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3 rounded-xl border border-primary/40 bg-card p-4">
        <Link
          to={`/treinos/${current.id}`}
          className="-m-2 flex items-center gap-3 rounded-lg p-2 outline-none hover:bg-accent focus-visible:bg-accent"
        >
          <div className="flex flex-1 flex-col">
            <h2 className="text-sm font-semibold text-primary">Treino atual</h2>
            <span className="font-medium">{formatWorkoutDate(current.createdAt)}</span>
            <span className="text-sm text-muted-foreground">
              {exerciseCount(current.exerciseCount)}
            </span>
          </div>
          <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
        </Link>
        {/* Class mode is deliverable 6; until then the button is shown but disabled. */}
        <Button size="lg" disabled aria-describedby="class-mode-hint">
          <Play aria-hidden className="size-5" />
          Iniciar aula
        </Button>
        <p id="class-mode-hint" className="text-center text-xs text-muted-foreground">
          O modo aula estará disponível em breve.
        </p>
      </section>

      {newWorkout}

      {history.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-base font-semibold">Histórico</h2>
          <ul className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
            {history.map((w) => (
              <li key={w.id}>
                <Link
                  to={`/treinos/${w.id}`}
                  className="flex min-h-14 items-center gap-3 px-4 py-2 transition-colors outline-none hover:bg-accent focus-visible:bg-accent"
                >
                  <span className="flex-1 font-medium">{formatWorkoutDate(w.createdAt)}</span>
                  <span className="text-sm text-muted-foreground">
                    {exerciseCount(w.exerciseCount)}
                  </span>
                  <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
