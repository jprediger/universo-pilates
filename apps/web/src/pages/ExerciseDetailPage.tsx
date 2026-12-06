import { useMutation, useQueryClient } from '@tanstack/react-query';
import { APPARATUS_LABELS } from '@universo/shared';
import { Archive, Pencil } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useViewTransitionState } from 'react-router';
import { toast } from 'sonner';
import { ActionsMenu } from '@/components/ActionsMenu';
import { ExerciseImage, ExerciseVideo } from '@/components/ExerciseMedia';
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
} from '@/components/ui/alert-dialog';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { archiveExercise, exercisesKey, useExercise } from '@/lib/exercises';
import { cn } from '@/lib/utils';
import { tick } from '@/platform/haptics';

export function ExerciseDetailPage() {
  const { id = '' } = useParams();
  const exercise = useExercise(id);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  // Coming from (or going back to) the library grid: the tapped thumbnail morphs into the photo.
  const [archiving, setArchiving] = useState(false);
  const morphing = useViewTransitionState('/exercicios');
  const photoClass = cn(
    'aspect-[4/3] w-full rounded-xl',
    morphing && '[view-transition-name:exercise-photo]',
  );
  const archive = useMutation({
    mutationFn: () => archiveExercise(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: exercisesKey });
      toast.success('Exercício arquivado.');
      navigate('/exercicios', { replace: true, viewTransition: true });
    },
    onError: (error) => toast.error(error.message),
  });

  if (exercise.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader fallback="/exercicios" />
        <div className={cn(photoClass, 'skeleton')} />
      </div>
    );
  }
  if (exercise.isError) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader fallback="/exercicios" />
        <QueryError error={exercise.error} onRetry={() => exercise.refetch()} />
      </div>
    );
  }

  const e = exercise.data;
  return (
    <article className="flex flex-col gap-4">
      <PageHeader
        title={e.name}
        fallback="/exercicios"
        action={
          !e.archived && (
            <ActionsMenu>
              <DropdownMenuItem asChild>
                <Link viewTransition to={`/exercicios/${e.id}/editar`}>
                  <Pencil aria-hidden />
                  Editar
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onSelect={() => setArchiving(true)}>
                <Archive aria-hidden />
                Arquivar
              </DropdownMenuItem>
            </ActionsMenu>
          )
        }
      />

      {!e.photoKey && e.videoKey ? (
        <ExerciseVideo videoKey={e.videoKey} posterKey={e.posterKey} loop className={photoClass} />
      ) : (
        <ExerciseImage photoKey={e.photoKey} variant="display" className={photoClass} />
      )}

      <ul className="flex flex-wrap gap-2">
        {e.archived && (
          <li className="rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground">
            Arquivado
          </li>
        )}
        <li className="rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground">
          {APPARATUS_LABELS[e.apparatus]}
        </li>
        {e.categories.map((c) => (
          <li
            key={c.id}
            className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground"
          >
            {c.name}
          </li>
        ))}
      </ul>

      {e.description && <p className="leading-relaxed whitespace-pre-line">{e.description}</p>}

      {e.photoKey && e.videoKey && (
        <section className="flex flex-col gap-2">
          <h2 className="text-base font-semibold">Vídeo</h2>
          <ExerciseVideo videoKey={e.videoKey} posterKey={e.posterKey} />
        </section>
      )}

      <AlertDialog open={archiving} onOpenChange={setArchiving}>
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
              onClick={() => {
                tick();
                archive.mutate();
              }}
            >
              Arquivar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </article>
  );
}
