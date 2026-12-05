import { localIsoDate, type WorkoutSummary } from '@universo/shared';
import { CalendarDays, Play, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { QueryError } from '@/components/QueryError';
import { Button } from '@/components/ui/button';
import { cn, entranceClass, entranceDelay } from '@/lib/utils';
import { cardDateLabel, relativeDayLabel, useStudentWorkouts } from '@/lib/workouts';

function WorkoutCard({
  workout,
  current,
  today,
  enterAt,
}: {
  workout: WorkoutSummary;
  current: boolean;
  today: string;
  /** Position in the entrance cascade; undefined when shown from cache. */
  enterAt: number | undefined;
}) {
  const more = workout.exerciseCount - workout.exerciseNames.length;
  const dayMonth = `${workout.date.slice(8, 10)}/${workout.date.slice(5, 7)}`;
  return (
    <li
      className={cn(
        'flex flex-col gap-3 rounded-xl border bg-card p-3',
        current && 'border-ring',
        enterAt !== undefined && entranceClass,
      )}
      style={enterAt === undefined ? undefined : entranceDelay(enterAt)}
    >
      <div className="flex items-center gap-2">
        {/* Sibling of the play button, not its parent: links can't nest. */}
        <Link
          viewTransition
          to={`/treinos/${workout.id}`}
          className="-m-1 flex min-h-11 min-w-0 flex-1 flex-col gap-1 rounded-lg p-1 transition-colors outline-none hover:bg-accent focus-visible:bg-accent active:bg-accent"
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
          {workout.instructorName && (
            <span className="truncate text-sm text-muted-foreground">
              Instrutor: {workout.instructorName}
            </span>
          )}
          {current && workout.notes && (
            <span className="truncate text-sm text-muted-foreground italic">{workout.notes}</span>
          )}
        </Link>
        {!current && (
          <Button variant="outline" size="icon" className="shrink-0" asChild>
            <Link
              viewTransition
              to={`/aula/${workout.id}`}
              aria-label={`Iniciar aula de ${dayMonth}`}
            >
              <Play aria-hidden className="size-5" />
            </Link>
          </Button>
        )}
      </div>
      {current && (
        <Button size="lg" asChild>
          <Link viewTransition to={`/aula/${workout.id}`}>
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
  // Cards rise in only when they replace the skeleton, not when shown from cache.
  const [animateIn] = useState(workouts.isPending);

  const newWorkout = (
    <Button asChild variant="outline" className="w-full">
      <Link viewTransition to={`/alunos/${studentId}/treinos/novo`}>
        <Plus aria-hidden className="size-5" />
        Novo treino
      </Link>
    </Button>
  );

  if (workouts.isPending) {
    return <div className="h-40 animate-pulse rounded-xl bg-muted" />;
  }
  if (workouts.isError) {
    return <QueryError error={workouts.error} onRetry={() => workouts.refetch()} />;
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
          <WorkoutCard
            key={w.id}
            workout={w}
            current={index === 0}
            today={today}
            enterAt={animateIn ? index : undefined}
          />
        ))}
      </ul>
    </div>
  );
}
