import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Archive, Pencil } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { BackButton } from '@/components/BackButton';
import { ExerciseImage, ExerciseVideo } from '@/components/ExerciseMedia';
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
import { archiveExercise, exercisesKey, useExercise } from '@/lib/exercises';

export function ExerciseDetailPage() {
  const { id = '' } = useParams();
  const exercise = useExercise(id);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const archive = useMutation({
    mutationFn: () => archiveExercise(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: exercisesKey });
      toast.success('Exercício arquivado.');
      navigate('/exercicios', { replace: true });
    },
    onError: (error) => toast.error(error.message),
  });

  if (exercise.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <BackButton fallback="/exercicios" label="Exercícios" />
        <div className="aspect-[4/3] animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }
  if (exercise.isError) {
    return (
      <div className="flex flex-col gap-4">
        <BackButton fallback="/exercicios" label="Exercícios" />
        <p className="py-8 text-center text-muted-foreground">{exercise.error.message}</p>
      </div>
    );
  }

  const e = exercise.data;
  return (
    <article className="flex flex-col gap-4">
      <BackButton fallback="/exercicios" label="Exercícios" />

      <ExerciseImage
        photoKey={e.photoKey}
        variant="display"
        className="aspect-[4/3] w-full rounded-xl"
      />

      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">{e.name}</h1>
        {(e.categories.length > 0 || e.archived) && (
          <ul className="flex flex-wrap gap-2">
            {e.archived && (
              <li className="rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground">
                Arquivado
              </li>
            )}
            {e.categories.map((c) => (
              <li
                key={c.id}
                className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground"
              >
                {c.name}
              </li>
            ))}
          </ul>
        )}
      </header>

      {e.description && <p className="leading-relaxed whitespace-pre-line">{e.description}</p>}

      {e.videoKey && (
        <section className="flex flex-col gap-2">
          <h2 className="text-base font-semibold">Vídeo</h2>
          <ExerciseVideo videoKey={e.videoKey} posterKey={e.posterKey} />
        </section>
      )}

      {e.editable ? (
        <div className="mt-2 grid grid-cols-2 gap-3">
          <Button variant="outline" asChild>
            <Link to={`/exercicios/${e.id}/editar`}>
              <Pencil aria-hidden />
              Editar
            </Link>
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" className="text-destructive">
                <Archive aria-hidden />
                Arquivar
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Arquivar exercício?</AlertDialogTitle>
                <AlertDialogDescription>
                  “{e.name}” sai da biblioteca, mas continua aparecendo nos treinos que já o usam.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={archive.isPending}
                  onClick={() => archive.mutate()}
                >
                  Arquivar
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      ) : (
        !e.archived && (
          <p className="text-sm text-muted-foreground">
            Exercício da biblioteca padrão: não pode ser editado.
          </p>
        )
      )}
    </article>
  );
}
