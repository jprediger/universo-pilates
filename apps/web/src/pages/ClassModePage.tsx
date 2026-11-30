import type { Workout } from '@universo/shared';
import { NotebookText, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { ExerciseImage, ExerciseVideo } from '@/components/ExerciseMedia';
import { Button } from '@/components/ui/button';
import {
  Carousel,
  type CarouselApi,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useWorkout } from '@/lib/workouts';
import { keepScreenOn } from '@/platform/wakeLock';

const screen =
  'flex h-dvh flex-col bg-background pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]';

function ExitButton({ to }: { to: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Sair da aula"
      // Pop the class off the history, so the student's back button doesn't reopen it.
      onClick={() => (location.key === 'default' ? navigate(to, { replace: true }) : navigate(-1))}
    >
      <X aria-hidden className="size-6" />
    </Button>
  );
}

function NotesButton({ notes }: { notes: string }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Observações do treino">
          <NotebookText aria-hidden className="size-6" />
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="max-h-[80dvh] gap-0 rounded-t-2xl">
        <SheetHeader>
          <SheetTitle>Observações do treino</SheetTitle>
          <SheetDescription className="sr-only">
            Anotações do instrutor para esta aula.
          </SheetDescription>
        </SheetHeader>
        <p className="overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))] leading-relaxed whitespace-pre-line">
          {notes}
        </p>
      </SheetContent>
    </Sheet>
  );
}

function ClassView({ workout }: { workout: Workout }) {
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);
  const total = workout.exercises.length;

  useEffect(() => {
    if (!api) {
      return;
    }
    const onSelect = () => {
      setCurrent(api.selectedScrollSnap());
      // A video swiped away would keep playing (and talking) off-screen.
      for (const video of api.rootNode().querySelectorAll('video')) {
        video.pause();
      }
    };
    onSelect();
    api.on('select', onSelect);
    return () => {
      api.off('select', onSelect);
    };
  }, [api]);

  return (
    <main className={screen}>
      <header className="flex items-center gap-2 px-2 py-1">
        <ExitButton to={`/alunos/${workout.studentId}?aba=treinos`} />
        <p aria-live="polite" className="flex-1 text-center font-medium tabular-nums">
          <span className="sr-only">Exercício </span>
          {Math.min(current + 1, total)} / {total}
        </p>
        {workout.notes ? (
          <NotesButton notes={workout.notes} />
        ) : (
          <span aria-hidden className="size-11" />
        )}
      </header>

      <Carousel setApi={setApi} className="min-h-0 flex-1" aria-label="Exercícios do treino">
        <CarouselContent className="ml-0 h-full">
          {workout.exercises.map((e, index) => (
            // Position is the identity: the same exercise may appear twice.
            // biome-ignore lint/suspicious/noArrayIndexKey: list never changes during class
            <CarouselItem key={index} className="flex h-full flex-col overflow-y-auto pl-0">
              {/* Fixed aspect, so slides never change size while swiping. */}
              <div className="aspect-[4/3] max-h-[55dvh] w-full shrink-0 bg-muted">
                {e.videoKey ? (
                  <ExerciseVideo
                    videoKey={e.videoKey}
                    posterKey={e.posterKey}
                    className="aspect-auto size-full rounded-none"
                  />
                ) : (
                  <ExerciseImage
                    photoKey={e.photoKey}
                    variant="display"
                    // Loads the current and next slides (and keeps earlier ones) up front.
                    loading={index <= current + 1 ? 'eager' : 'lazy'}
                    className="size-full object-contain"
                  />
                )}
              </div>
              <div className="flex flex-col gap-3 p-4">
                <h1 className="text-2xl font-semibold">{e.name}</h1>
                {e.description && (
                  <p className="leading-relaxed whitespace-pre-line">{e.description}</p>
                )}
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious className="top-[37.5%] left-2 hidden size-11 md:inline-flex" />
        <CarouselNext className="top-[37.5%] right-2 hidden size-11 md:inline-flex" />
      </Carousel>
    </main>
  );
}

/** /aula/:workoutId: full-screen workout, one exercise per slide. */
export function ClassModePage() {
  const { workoutId = '' } = useParams();
  const workout = useWorkout(workoutId);

  useEffect(() => keepScreenOn(), []);

  if (workout.isPending) {
    return (
      <main className={screen}>
        <div className="h-13" />
        <div className="aspect-[4/3] w-full animate-pulse bg-muted" />
        <div className="m-4 h-8 w-2/3 animate-pulse rounded-md bg-muted" />
      </main>
    );
  }
  if (workout.isError) {
    return (
      <main className={screen}>
        <header className="px-2 py-1">
          <ExitButton to="/alunos" />
        </header>
        <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
          <p className="text-muted-foreground">{workout.error.message}</p>
          <Button variant="outline" onClick={() => workout.refetch()}>
            Tentar novamente
          </Button>
        </div>
      </main>
    );
  }
  return <ClassView workout={workout.data} />;
}
