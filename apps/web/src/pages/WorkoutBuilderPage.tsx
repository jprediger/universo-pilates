import {
  type Announcements,
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  APPARATUS,
  APPARATUS_LABELS,
  type Apparatus,
  localIsoDate,
  type WorkoutData,
  workoutInputSchema,
} from '@universo/shared';
import { Check, GripVertical, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import {
  chipClass,
  ExerciseCardContent,
  ExerciseFilters,
  ExerciseGrid,
  exerciseCardClass,
} from '@/components/ExerciseBrowser';
import { ExerciseImage } from '@/components/ExerciseMedia';
import { PageHeader } from '@/components/PageHeader';
import { QueryError } from '@/components/QueryError';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useMe } from '@/lib/auth';
import { useExercises } from '@/lib/exercises';
import { useInstructors } from '@/lib/instructors';
import { useStudent } from '@/lib/students';
import { cn, useDebounced } from '@/lib/utils';
import {
  type BuilderItem,
  type BuilderState,
  builderFrom,
  copyLatest,
  moveItem,
  saveWorkout,
  toBuilderItem,
  useStudentWorkouts,
  useWorkout,
  workoutsKey,
} from '@/lib/workouts';
import { tick } from '@/platform/haptics';

function SortableExercise({
  item,
  index,
  onRemove,
}: {
  item: BuilderItem;
  index: number;
  onRemove: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.key });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`flex items-center gap-2 bg-card py-2 pr-1 ${isDragging ? 'relative z-10 shadow-lg' : ''}`}
    >
      {/* Only the handle starts a drag (touch-none), so the rest of the page still scrolls. */}
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Mover ${item.name}`}
        className="grid size-11 shrink-0 cursor-grab touch-none place-items-center rounded-md text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing"
      >
        <GripVertical aria-hidden className="size-5" />
      </button>
      <ExerciseImage
        photoKey={item.photoKey}
        variant="thumb"
        className="size-12 shrink-0 rounded-md"
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="line-clamp-2 text-sm font-medium">
          <span className="text-muted-foreground">{index + 1}. </span>
          {item.name}
        </span>
        {item.archived && <span className="text-xs text-muted-foreground">Arquivado</span>}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-11 shrink-0 text-muted-foreground"
        aria-label={`Remover ${item.name}`}
        onClick={onRemove}
      >
        <X aria-hidden className="size-5" />
      </Button>
    </li>
  );
}

/** "Adicionar exercício": the library (active exercises only) in a bottom sheet. */
function ExercisePicker({
  workoutApparatus,
  addedIds,
  onPick,
  onUnpick,
}: {
  /** The class's apparatus: the picker only lists exercises on them (all when empty). */
  workoutApparatus: Apparatus[];
  addedIds: ReadonlySet<string>;
  onPick: (item: BuilderItem) => void;
  onUnpick: (exerciseId: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [chosen, setChosen] = useState('');
  const options = workoutApparatus.length > 0 ? workoutApparatus : APPARATUS;
  // A choice dropped from the class's apparatus no longer filters.
  const apparatus = (options as readonly string[]).includes(chosen) ? chosen : '';
  const exercises = useExercises(
    useDebounced(search.trim()),
    category,
    apparatus ? [apparatus] : workoutApparatus,
  );
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button type="button" variant="outline" size="lg">
          <Plus aria-hidden className="size-5" />
          Adicionar exercício
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="h-[90dvh] gap-0 rounded-t-2xl">
        <SheetHeader>
          <SheetTitle>Adicionar exercício</SheetTitle>
          <SheetDescription>
            Toque para adicionar ao fim do treino ou remover dele.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-4 overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <ExerciseFilters
            search={search}
            onSearchChange={setSearch}
            category={category}
            onCategoryChange={setCategory}
            apparatus={apparatus}
            onApparatusChange={setChosen}
            apparatusOptions={options}
          />
          <ExerciseGrid exercises={exercises}>
            {(exercise) => {
              const added = addedIds.has(exercise.id);
              return (
                <button
                  type="button"
                  className={cn(
                    exerciseCardClass,
                    'relative',
                    added && 'border-primary ring-1 ring-primary hover:border-primary',
                  )}
                  aria-pressed={added}
                  onClick={() => {
                    if (added) {
                      onUnpick(exercise.id);
                      toast.success(`${exercise.name} removido.`, { duration: 1500 });
                      return;
                    }
                    onPick(
                      toBuilderItem({
                        exerciseId: exercise.id,
                        name: exercise.name,
                        photoKey: exercise.photoKey,
                        archived: false,
                      }),
                    );
                    toast.success(`${exercise.name} adicionado.`, { duration: 1500 });
                  }}
                >
                  <ExerciseCardContent exercise={exercise} />
                  {added && (
                    <span className="absolute top-2 right-2 grid size-7 place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-card">
                      <Check aria-hidden className="size-4 stroke-3" />
                    </span>
                  )}
                </button>
              );
            }}
          </ExerciseGrid>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function WorkoutBuilder({
  initial,
  target,
}: {
  initial: BuilderState;
  target: { workoutId: string } | { studentId: string };
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [items, setItems] = useState(initial.items);
  const [notes, setNotes] = useState(initial.notes);
  const [date, setDate] = useState(initial.date);
  const [apparatus, setApparatus] = useState(initial.apparatus);
  const me = useMe();
  const instructors = useInstructors();
  // The logged-in instructor is loaded before any page renders (RequireAuth).
  const [instructorId, setInstructorId] = useState(initial.instructorId ?? me.data?.id ?? '');
  const [error, setError] = useState<string>();
  const [dateError, setDateError] = useState<string>();
  const [instructorError, setInstructorError] = useState<string>();
  const sensors = useSensors(
    useSensor(MouseSensor),
    useSensor(TouchSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const save = useMutation({
    mutationFn: (input: WorkoutData) => saveWorkout(target, input),
    onSuccess: async (saved) => {
      queryClient.setQueryData([...workoutsKey, 'detail', saved.id], saved);
      await queryClient.invalidateQueries({ queryKey: [...workoutsKey, 'student'] });
      toast.success('workoutId' in target ? 'Treino atualizado.' : 'Treino criado.');
      if ('workoutId' in target && location.key !== 'default') {
        navigate(-1);
      } else {
        navigate(`/treinos/${saved.id}`, { replace: true, viewTransition: true });
      }
    },
    onError: (e) => toast.error(e.message),
  });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = workoutInputSchema.safeParse({
      date,
      instructorId,
      notes,
      apparatus,
      exerciseIds: items.map((i) => i.exerciseId),
    });
    if (!parsed.success) {
      const { issues } = parsed.error;
      setDateError(issues.find((i) => i.path[0] === 'date')?.message);
      setInstructorError(issues.find((i) => i.path[0] === 'instructorId')?.message);
      setError(issues.find((i) => i.path[0] === 'exerciseIds')?.message);
      return;
    }
    save.mutate(parsed.data);
  }

  // pt-BR replacements for dnd-kit's English screen-reader texts.
  const nameOf = (id: UniqueIdentifier) => items.find((i) => i.key === id)?.name;
  const positionOf = (id: UniqueIdentifier) =>
    `${items.findIndex((i) => i.key === id) + 1} de ${items.length}`;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `${nameOf(active.id)} pego na posição ${positionOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} sobre a posição ${positionOf(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `${nameOf(active.id)} movido para a posição ${positionOf(over.id)}.`
        : `${nameOf(active.id)} solto.`,
    onDragCancel: ({ active }) =>
      `Movimento cancelado. ${nameOf(active.id)} voltou à posição ${positionOf(active.id)}.`,
  };
  const screenReaderInstructions = {
    draggable:
      'Para reordenar, pressione espaço ou Enter, use as setas para mover e espaço ou Enter para soltar. Esc cancela.',
  };

  function onDragEnd({ active, over }: DragEndEvent) {
    if (over) {
      if (over.id !== active.id) {
        tick();
      }
      setItems((current) => moveItem(current, String(active.id), String(over.id)));
    }
  }

  return (
    <form noValidate className="flex flex-col gap-5" onSubmit={submit}>
      <div className="flex flex-col gap-2">
        <Label htmlFor="date">Data da aula</Label>
        <Input
          id="date"
          type="date"
          required
          value={date}
          aria-invalid={dateError ? true : undefined}
          aria-describedby={dateError ? 'date-error' : undefined}
          onChange={(event) => {
            setDate(event.target.value);
            setDateError(undefined);
          }}
        />
        {dateError && (
          <p id="date-error" className="text-sm text-destructive">
            {dateError}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="instructorId">Instrutor da aula</Label>
        <NativeSelect
          id="instructorId"
          value={instructorId}
          aria-invalid={instructorError ? true : undefined}
          aria-describedby={instructorError ? 'instructorId-error' : undefined}
          onChange={(event) => {
            setInstructorId(event.target.value);
            setInstructorError(undefined);
          }}
        >
          {/* The current value shows even before the list loads (or if it was removed). */}
          {!instructors.data?.some((i) => i.id === instructorId) && (
            <option value={instructorId}>
              {instructorId === me.data?.id ? me.data.name : 'Selecione'}
            </option>
          )}
          {instructors.data?.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </NativeSelect>
        {instructorError && (
          <p id="instructorId-error" className="text-sm text-destructive">
            {instructorError}
          </p>
        )}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Aparelhos da aula</legend>
        <ToggleGroup
          type="multiple"
          variant="outline"
          spacing={2}
          className="flex-wrap"
          aria-describedby="apparatus-hint"
          value={apparatus}
          // Kept in the UI order, whatever order they were tapped in.
          onValueChange={(value) => setApparatus(APPARATUS.filter((a) => value.includes(a)))}
        >
          {APPARATUS.map((a) => (
            <ToggleGroupItem key={a} value={a} className={chipClass}>
              {APPARATUS_LABELS[a]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <p id="apparatus-hint" className="text-sm text-muted-foreground">
          Filtra os exercícios ao adicionar. Nenhum marcado mostra todos.
        </p>
      </fieldset>

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">Exercícios</h2>
        {items.length === 0 ? (
          <p className="rounded-xl border border-dashed py-6 text-center text-sm text-muted-foreground">
            Nenhum exercício ainda.
          </p>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={onDragEnd}
            accessibility={{ screenReaderInstructions, announcements }}
          >
            <SortableContext items={items.map((i) => i.key)} strategy={verticalListSortingStrategy}>
              <ul className="flex flex-col divide-y rounded-xl border bg-card px-1">
                {items.map((item, index) => (
                  <SortableExercise
                    key={item.key}
                    item={item}
                    index={index}
                    onRemove={() => setItems((current) => current.filter((i) => i !== item))}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        )}
        <ExercisePicker
          workoutApparatus={apparatus}
          addedIds={new Set(items.map((i) => i.exerciseId))}
          onPick={(item) => {
            setItems((current) => [...current, item]);
            setError(undefined);
          }}
          onUnpick={(exerciseId) =>
            setItems((current) => current.filter((i) => i.exerciseId !== exerciseId))
          }
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </section>

      <div className="flex flex-col gap-2">
        <Label htmlFor="notes">Observações do treino</Label>
        <Textarea
          id="notes"
          className="min-h-24"
          placeholder="Foco da aula, adaptações, lembretes…"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </div>

      <Button type="submit" size="lg" disabled={save.isPending}>
        {save.isPending ? 'Salvando…' : 'Salvar'}
      </Button>
    </form>
  );
}

const loading = <div className="h-64 skeleton rounded-xl" />;

/** New workout: notes and apparatus from the student's latest one, no exercises. */
function NewWorkout({ studentId }: { studentId: string }) {
  const student = useStudent(studentId);
  const workouts = useStudentWorkouts(studentId);
  const latest = useWorkout(workouts.data?.[0]?.id);
  let body: React.ReactNode;
  if (workouts.isPending || (workouts.data?.[0] && latest.isPending)) {
    body = loading;
  } else if (workouts.isError) {
    body = <QueryError error={workouts.error} onRetry={() => workouts.refetch()} />;
  } else if (latest.isError) {
    body = <QueryError error={latest.error} onRetry={() => latest.refetch()} />;
  } else {
    body = (
      <WorkoutBuilder initial={copyLatest(latest.data, localIsoDate())} target={{ studentId }} />
    );
  }
  return (
    <>
      <PageHeader title="Novo treino" fallback={`/alunos/${studentId}?aba=treinos`} />
      <p className="min-h-5 text-sm text-muted-foreground">{student.data?.name}</p>
      {body}
    </>
  );
}

function EditWorkout({ workoutId }: { workoutId: string }) {
  const workout = useWorkout(workoutId);
  return (
    <>
      <PageHeader title="Editar treino" fallback={`/treinos/${workoutId}`} />
      {workout.isPending ? (
        loading
      ) : workout.isError ? (
        <QueryError error={workout.error} onRetry={() => workout.refetch()} />
      ) : (
        <WorkoutBuilder initial={builderFrom(workout.data)} target={{ workoutId }} />
      )}
    </>
  );
}

/** /alunos/:id/treinos/novo (`mode="new"`, id is the student) and /treinos/:id/editar. */
export function WorkoutBuilderPage({ mode }: { mode: 'new' | 'edit' }) {
  const { id = '' } = useParams();
  return (
    <section className="flex flex-col gap-4">
      {mode === 'new' ? <NewWorkout studentId={id} /> : <EditWorkout workoutId={id} />}
    </section>
  );
}
