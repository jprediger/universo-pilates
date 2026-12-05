import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  APPARATUS,
  APPARATUS_LABELS,
  type Exercise,
  type ExerciseData,
  type ExerciseInput,
  exerciseInputSchema,
  MAX_VIDEO_BYTES,
  VIDEO_MIME_TYPES,
} from '@universo/shared';
import { Camera, ImagePlus, Trash2, Video } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useLocation, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { chipClass } from '@/components/ExerciseBrowser';
import { ExerciseImage, ExerciseVideo } from '@/components/ExerciseMedia';
import { PageHeader } from '@/components/PageHeader';
import { QueryError } from '@/components/QueryError';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  exercisesKey,
  saveExercise,
  uploadPhoto,
  uploadVideo,
  useCategories,
  useExercise,
} from '@/lib/exercises';
import { capturePoster, pickFile, resizePhoto } from '@/platform/media';

// No apparatus preselected: the instructor must pick one.
const emptyExercise: Partial<ExerciseInput> = {
  name: '',
  description: '',
  categoryIds: [],
  photoKey: null,
  videoKey: null,
  posterKey: null,
};

type Upload = { label: string; progress: number };

function ExerciseForm({ exercise }: { exercise?: Exercise }) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const categories = useCategories();
  const [upload, setUpload] = useState<Upload | null>(null);
  const form = useForm<ExerciseInput, unknown, ExerciseData>({
    resolver: zodResolver(exerciseInputSchema),
    defaultValues: exercise
      ? {
          name: exercise.name,
          description: exercise.description,
          apparatus: exercise.apparatus,
          categoryIds: exercise.categories.map((c) => c.id),
          photoKey: exercise.photoKey,
          videoKey: exercise.videoKey,
          posterKey: exercise.posterKey,
        }
      : emptyExercise,
  });
  const photoKey = form.watch('photoKey');
  const videoKey = form.watch('videoKey');
  const posterKey = form.watch('posterKey');

  const save = useMutation({
    mutationFn: (input: ExerciseData) => saveExercise(exercise?.id, input),
    onSuccess: async (saved) => {
      queryClient.setQueryData([...exercisesKey, 'detail', saved.id], saved);
      await queryClient.invalidateQueries({ queryKey: [...exercisesKey, 'list'] });
      toast.success(exercise ? 'Exercício atualizado.' : 'Exercício criado.');
      // Editing came from the detail page: go back to it instead of stacking a second copy.
      if (exercise && location.key !== 'default') {
        navigate(-1);
      } else {
        navigate(`/exercicios/${saved.id}`, { replace: true, viewTransition: true });
      }
    },
    onError: (error) => toast.error(error.message),
  });

  async function runUpload(
    label: string,
    task: (onProgress: (p: number) => void) => Promise<void>,
  ) {
    setUpload({ label, progress: 0 });
    try {
      await task((progress) => setUpload({ label, progress }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Falha no envio.');
    } finally {
      setUpload(null);
    }
  }

  async function addPhoto(capture?: 'environment') {
    const file = await pickFile('image/*', capture);
    if (!file) {
      return;
    }
    await runUpload('Enviando foto', async (onProgress) => {
      const { photoKey } = await uploadPhoto(await resizePhoto(file), onProgress);
      form.setValue('photoKey', photoKey, { shouldDirty: true });
    });
  }

  async function addVideo() {
    const file = await pickFile(VIDEO_MIME_TYPES.join(','));
    if (!file) {
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      toast.error('O vídeo deve ter no máximo 50 MB.');
      return;
    }
    if (file.type && !(VIDEO_MIME_TYPES as readonly string[]).includes(file.type)) {
      toast.error('Envie um vídeo MP4, MOV ou WebM.');
      return;
    }
    await runUpload('Enviando vídeo', async (onProgress) => {
      // iOS backs a picked video with a temp file that can vanish once the detached <input> is
      // collected, stalling the upload at 0%; an in-memory copy stays readable.
      const video = new Blob([await file.arrayBuffer()], { type: file.type });
      const keys = await uploadVideo(video, await capturePoster(video), onProgress);
      form.setValue('videoKey', keys.videoKey, { shouldDirty: true });
      form.setValue('posterKey', keys.posterKey, { shouldDirty: true });
    });
  }

  function removeVideo() {
    form.setValue('videoKey', null, { shouldDirty: true });
    form.setValue('posterKey', null, { shouldDirty: true });
  }

  const { errors } = form.formState;
  const busy = upload !== null || save.isPending;
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={form.handleSubmit((input) => save.mutate(input))}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="name">Nome</Label>
        <Input
          id="name"
          autoComplete="off"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? 'name-error' : undefined}
          {...form.register('name')}
        />
        {errors.name && (
          <p id="name-error" className="text-sm text-destructive">
            {errors.name.message}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="description">Descrição</Label>
        <Textarea
          id="description"
          className="min-h-32"
          placeholder="Posição inicial, movimento, respiração…"
          aria-invalid={errors.description ? true : undefined}
          {...form.register('description')}
        />
        {errors.description && (
          <p className="text-sm text-destructive">{errors.description.message}</p>
        )}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Aparelho</legend>
        <Controller
          control={form.control}
          name="apparatus"
          render={({ field }) => (
            <ToggleGroup
              type="single"
              variant="outline"
              spacing={2}
              className="flex-wrap"
              value={field.value ?? ''}
              aria-invalid={errors.apparatus ? true : undefined}
              aria-describedby={errors.apparatus ? 'apparatus-error' : undefined}
              // Ignores the deselect (''): an exercise always has one apparatus.
              onValueChange={(value) => value && field.onChange(value)}
            >
              {APPARATUS.map((a) => (
                <ToggleGroupItem key={a} value={a} className={chipClass}>
                  {APPARATUS_LABELS[a]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          )}
        />
        {errors.apparatus && (
          <p id="apparatus-error" className="text-sm text-destructive">
            {errors.apparatus.message}
          </p>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Categorias</legend>
        <Controller
          control={form.control}
          name="categoryIds"
          render={({ field }) => (
            <ToggleGroup
              type="multiple"
              variant="outline"
              spacing={2}
              className="flex-wrap"
              value={field.value}
              onValueChange={field.onChange}
            >
              {categories.data?.map((c) => (
                <ToggleGroupItem key={c.id} value={c.id} className={chipClass}>
                  {c.name}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          )}
        />
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-medium">Foto</legend>
        {photoKey && (
          <ExerciseImage
            photoKey={photoKey}
            variant="display"
            className="aspect-[4/3] w-full rounded-xl"
          />
        )}
        <div className="grid grid-cols-2 gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => addPhoto('environment')}
          >
            <Camera aria-hidden />
            Câmera
          </Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => addPhoto()}>
            <ImagePlus aria-hidden />
            Galeria
          </Button>
          {photoKey && (
            <Button
              type="button"
              variant="ghost"
              className="col-span-2 text-destructive"
              disabled={busy}
              onClick={() => form.setValue('photoKey', null, { shouldDirty: true })}
            >
              <Trash2 aria-hidden />
              Remover foto
            </Button>
          )}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-medium">
          Vídeo <span className="font-normal text-muted-foreground">(opcional, até 50 MB)</span>
        </legend>
        {videoKey && <ExerciseVideo videoKey={videoKey} posterKey={posterKey} />}
        {videoKey ? (
          <Button
            type="button"
            variant="ghost"
            className="text-destructive"
            disabled={busy}
            onClick={removeVideo}
          >
            <Trash2 aria-hidden />
            Remover vídeo
          </Button>
        ) : (
          <Button type="button" variant="outline" disabled={busy} onClick={addVideo}>
            <Video aria-hidden />
            Adicionar vídeo
          </Button>
        )}
      </fieldset>

      {upload && (
        <div className="flex flex-col gap-2" role="status">
          <p className="text-sm text-muted-foreground">
            {upload.label}… {Math.round(upload.progress * 100)}%
          </p>
          <Progress value={upload.progress * 100} aria-label={upload.label} />
        </div>
      )}

      <Button type="submit" size="lg" disabled={busy}>
        {save.isPending ? 'Salvando…' : 'Salvar'}
      </Button>
    </form>
  );
}

function EditExercise({ id }: { id: string }) {
  const exercise = useExercise(id);
  if (exercise.isPending) {
    return <div className="h-64 animate-pulse rounded-xl bg-muted" />;
  }
  if (exercise.isError) {
    return <QueryError error={exercise.error} onRetry={() => exercise.refetch()} />;
  }
  if (exercise.data.archived) {
    return (
      <p className="py-8 text-center text-muted-foreground">Este exercício não pode ser editado.</p>
    );
  }
  return <ExerciseForm exercise={exercise.data} />;
}

/** /exercicios/novo and /exercicios/:id/editar. */
export function ExerciseFormPage() {
  const { id } = useParams();
  return (
    <section className="flex flex-col gap-4">
      <PageHeader
        title={id ? 'Editar exercício' : 'Novo exercício'}
        fallback={id ? `/exercicios/${id}` : '/exercicios'}
      />
      {id ? <EditExercise id={id} /> : <ExerciseForm />}
    </section>
  );
}
