import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Workout } from '@universo/shared';
import { ChevronRight, Copy, Pencil, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { ExerciseImage } from '@/components/ExerciseMedia';
import { PageHeader } from '@/components/PageHeader';
import { QueryError } from '@/components/QueryError';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useStudent, useStudents } from '@/lib/students';
import { useDebounced } from '@/lib/utils';
import {
  deleteWorkout,
  duplicateWorkout,
  formatWorkoutDate,
  useWorkout,
  workoutsKey,
} from '@/lib/workouts';
import { tick } from '@/platform/haptics';

const studentTab = (studentId: string) => `/alunos/${studentId}?aba=treinos`;

/** Pick another student of the studio and copy the workout to them. */
function DuplicateWorkout({ workout }: { workout: Workout }) {
  const [search, setSearch] = useState('');
  const students = useStudents(useDebounced(search.trim()));
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const duplicate = useMutation({
    mutationFn: (student: { id: string; name: string }) => duplicateWorkout(workout.id, student.id),
    onSuccess: async (copy, student) => {
      queryClient.setQueryData([...workoutsKey, 'detail', copy.id], copy);
      await queryClient.invalidateQueries({ queryKey: [...workoutsKey, 'student'] });
      toast.success(`Treino duplicado para ${student.name}.`);
      navigate(`/treinos/${copy.id}`, { viewTransition: true });
    },
    onError: (error) => toast.error(error.message),
  });
  const others = students.data?.filter((s) => s.id !== workout.studentId);

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline">
          <Copy aria-hidden />
          Duplicar
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="h-[80dvh] gap-0 rounded-t-2xl">
        <SheetHeader>
          <SheetTitle>Duplicar para outro aluno</SheetTitle>
          <SheetDescription>
            O treino copiado vira o treino atual do aluno escolhido.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-4 overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="relative">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              placeholder="Buscar por nome"
              aria-label="Buscar aluno por nome"
              className="pl-10"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          {students.isError ? (
            <QueryError error={students.error} onRetry={() => students.refetch()} />
          ) : others?.length === 0 ? (
            <p className="py-6 text-center text-muted-foreground">Nenhum aluno encontrado.</p>
          ) : (
            <ul className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
              {students.isPending
                ? Array.from({ length: 3 }, (_, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: static loading placeholders
                    <li key={i} className="h-14 animate-pulse bg-muted" />
                  ))
                : others?.map((student) => (
                    <li key={student.id}>
                      <button
                        type="button"
                        disabled={duplicate.isPending}
                        onClick={() => duplicate.mutate(student)}
                        className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left font-medium transition-colors outline-none hover:bg-accent focus-visible:bg-accent active:bg-accent disabled:opacity-50"
                      >
                        <span className="flex-1 truncate">{student.name}</span>
                        <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
                      </button>
                    </li>
                  ))}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function DeleteWorkout({ workout }: { workout: Workout }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const remove = useMutation({
    mutationFn: () => deleteWorkout(workout.id),
    onSuccess: async () => {
      navigate(studentTab(workout.studentId), { replace: true, viewTransition: true });
      queryClient.removeQueries({ queryKey: [...workoutsKey, 'detail', workout.id] });
      await queryClient.invalidateQueries({ queryKey: [...workoutsKey, 'student'] });
      toast.success('Treino excluído.');
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" className="text-destructive">
          <Trash2 aria-hidden />
          Excluir treino
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir treino?</AlertDialogTitle>
          <AlertDialogDescription>
            O treino de {formatWorkoutDate(workout.date)} será excluído definitivamente. Esta ação
            não pode ser desfeita.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={remove.isPending}
            onClick={() => {
              tick();
              remove.mutate();
            }}
          >
            Excluir
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function WorkoutView({ workout }: { workout: Workout }) {
  const student = useStudent(workout.studentId);
  return (
    <article className="flex flex-col gap-5">
      <PageHeader
        title={`Treino de ${formatWorkoutDate(workout.date)}`}
        fallback={studentTab(workout.studentId)}
        action={
          <Button variant="ghost" size="icon" className="-mr-3" asChild>
            <Link viewTransition to={`/treinos/${workout.id}/editar`} aria-label="Editar treino">
              <Pencil aria-hidden className="size-5" />
            </Link>
          </Button>
        }
      />
      <p className="min-h-5 text-sm text-muted-foreground">
        {student.data?.name}
        {workout.instructorName && ` · Instrutor: ${workout.instructorName}`}
      </p>

      <section className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">Exercícios</h2>
        <ol className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
          {workout.exercises.map((e, index) => (
            // Position is the identity: the same exercise may appear twice.
            // biome-ignore lint/suspicious/noArrayIndexKey: list is replaced as a whole
            <li key={index}>
              <Link
                viewTransition
                to={`/exercicios/${e.exerciseId}`}
                className="flex min-h-16 items-center gap-3 px-3 py-2 transition-colors outline-none hover:bg-accent focus-visible:bg-accent active:bg-accent"
              >
                <span className="w-5 text-right text-sm text-muted-foreground">{index + 1}</span>
                <ExerciseImage
                  photoKey={e.photoKey}
                  variant="thumb"
                  className="size-12 shrink-0 rounded-md"
                />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="line-clamp-2 font-medium">{e.name}</span>
                  {e.archived && <span className="text-xs text-muted-foreground">Arquivado</span>}
                </div>
                <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">Observações</h2>
        {workout.notes ? (
          <p className="leading-relaxed whitespace-pre-line">{workout.notes}</p>
        ) : (
          <p className="text-muted-foreground">Nenhuma observação.</p>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" asChild>
          <Link viewTransition to={`/treinos/${workout.id}/editar`}>
            <Pencil aria-hidden />
            Editar
          </Link>
        </Button>
        <DuplicateWorkout workout={workout} />
      </div>
      <DeleteWorkout workout={workout} />
    </article>
  );
}

/** /treinos/:id */
export function WorkoutDetailPage() {
  const { id = '' } = useParams();
  const workout = useWorkout(id);
  if (workout.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader fallback="/alunos" />
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }
  if (workout.isError) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader fallback="/alunos" />
        <QueryError error={workout.error} onRetry={() => workout.refetch()} />
      </div>
    );
  }
  return <WorkoutView workout={workout.data} />;
}
