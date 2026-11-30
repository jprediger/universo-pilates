import { localIsoDate, type WorkoutSummary } from '@universo/shared';
import { CalendarDays, Play, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { cardDateLabel, relativeDayLabel, useStudentWorkouts } from '@/lib/workouts';

function WorkoutCard({
  workout,
  current,
  today,
}: {
  workout: WorkoutSummary;
  current: boolean;
  today: string;
}) {
  const more = workout.exerciseCount - workout.exerciseNames.length;
  const dayMonth = `${workout.date.slice(8, 10)}/${workout.date.slice(5, 7)}`;
  return (
    <li
      className={`flex flex-col gap-3 rounded-xl border bg-card p-3 ${current ? 'border-ring' : ''}`}
    >
      <div className="flex items-center gap-2">
        {/* Sibling of the play button, not its parent: links can't nest. */}
        <Link
          to={`/treinos/${workout.id}`}
          className="-m-1 flex min-h-11 min-w-0 flex-1 flex-col gap-1 rounded-lg p-1 transition-colors outline-none hover:bg-accent focus-visible:bg-accent"
        >
          <span className="flex items-center gap-2">
            <CalendarDays aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <span className="font-medium">{cardDateLabel(workout.date, today)}</span>
            <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
              {relativeDayLabel(workout.date, today)}
            </span>
          </span>
          <span className="line-clamp-2 text-sm">
            {workout.exerciseNames.join(' · ')}
            {more > 0 && <span className="text-muted-foreground"> +{more}</span>}
          </span>
          {current && workout.notes && (
            <span className="truncate text-sm text-muted-foreground italic">{workout.notes}</span>
          )}
        </Link>
        {!current && (
          <Button variant="outline" size="icon" className="shrink-0" asChild>
            <Link to={`/aula/${workout.id}`} aria-label={`Iniciar aula de ${dayMonth}`}>
              <Play aria-hidden className="size-5" />
            </Link>
          </Button>
        )}
      </div>
      {current && (
        <Button size="lg" asChild>
          <Link to={`/aula/${workout.id}`}>
            <Play aria-hidden className="size-5" />
            Iniciar aula
          </Link>
        </Button>
      )}
    </li>
  );
}

/** "Treinos" tab of the student detail: "Novo treino" and every workout, latest class first. */
export function StudentWorkouts({ studentId }: { studentId: string }) {
  const workouts = useStudentWorkouts(studentId);

  const newWorkout = (
    <Button asChild variant="outline" className="w-full">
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

  if (workouts.data.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <p className="py-6 text-center text-muted-foreground">Nenhum treino criado ainda.</p>
        {newWorkout}
      </div>
    );
  }

  const today = localIsoDate();
  return (
    <div className="flex flex-col gap-4">
      {newWorkout}
      <ul className="flex flex-col gap-3">
        {workouts.data.map((w, index) => (
          <WorkoutCard key={w.id} workout={w} current={index === 0} today={today} />
        ))}
      </ul>
    </div>
  );
}
