import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  type Student,
  type StudentData,
  type StudentInput,
  studentInputSchema,
} from '@universo/shared';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { PageHeader } from '@/components/PageHeader';
import { QueryError } from '@/components/QueryError';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { useInstructors } from '@/lib/instructors';
import { maskPhone, saveStudent, studentsKey, useStudent } from '@/lib/students';

const emptyStudent: StudentInput = {
  name: '',
  phone: '',
  birthDate: '',
  notes: '',
  healthNotes: '',
  responsibleInstructorId: '',
};

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} className="text-sm text-destructive">
      {message}
    </p>
  ) : null;
}

function StudentForm({ student }: { student?: Student }) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const instructors = useInstructors();
  const form = useForm<StudentInput, unknown, StudentData>({
    resolver: zodResolver(studentInputSchema),
    defaultValues: student
      ? {
          name: student.name,
          phone: maskPhone(student.phone ?? ''),
          birthDate: student.birthDate ?? '',
          notes: student.notes,
          healthNotes: student.healthNotes,
          responsibleInstructorId: student.responsibleInstructorId ?? '',
        }
      : emptyStudent,
  });

  const save = useMutation({
    mutationFn: (input: StudentData) => saveStudent(student?.id, input),
    onSuccess: async (saved) => {
      queryClient.setQueryData([...studentsKey, 'detail', saved.id], saved);
      await queryClient.invalidateQueries({ queryKey: [...studentsKey, 'list'] });
      toast.success(student ? 'Aluno atualizado.' : 'Aluno cadastrado.');
      // Editing came from the detail page: go back to it instead of stacking a second copy.
      if (student && location.key !== 'default') {
        navigate(-1);
      } else {
        navigate(`/alunos/${saved.id}`, { replace: true, viewTransition: true });
      }
    },
    onError: (error) => toast.error(error.message),
  });

  const { errors } = form.formState;
  const invalid = (field: keyof StudentInput) =>
    errors[field]
      ? { 'aria-invalid': true, 'aria-describedby': `${field}-error` }
      : { 'aria-invalid': undefined };
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={form.handleSubmit((input) => save.mutate(input))}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="name" className="gap-1">
          Nome
          <span aria-hidden="true" className="text-destructive">
            *
          </span>
        </Label>
        <Input
          id="name"
          autoComplete="off"
          aria-required="true"
          {...invalid('name')}
          {...form.register('name')}
        />
        <FieldError id="name-error" message={errors.name?.message} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="phone">
          Telefone <span className="font-normal text-muted-foreground">(com DDD)</span>
        </Label>
        <Input
          id="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="(51) 99999-9999"
          {...invalid('phone')}
          {...form.register('phone', {
            // Runs after react-hook-form stored the raw value: replace it (and the input) with the mask.
            onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
              form.setValue('phone', maskPhone(event.target.value), {
                shouldValidate: form.formState.isSubmitted,
              }),
          })}
        />
        <FieldError id="phone-error" message={errors.phone?.message} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="birthDate">Data de nascimento</Label>
        <Input
          id="birthDate"
          type="date"
          {...invalid('birthDate')}
          {...form.register('birthDate')}
        />
        <FieldError id="birthDate-error" message={errors.birthDate?.message} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="responsibleInstructorId">Instrutor responsável</Label>
        <NativeSelect
          id="responsibleInstructorId"
          {...invalid('responsibleInstructorId')}
          {...form.register('responsibleInstructorId')}
        >
          <option value="">Nenhum</option>
          {instructors.data?.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </NativeSelect>
        <FieldError
          id="responsibleInstructorId-error"
          message={errors.responsibleInstructorId?.message}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="notes">Observações</Label>
        <Textarea
          id="notes"
          className="min-h-24"
          placeholder="Horários, preferências, objetivos…"
          {...invalid('notes')}
          {...form.register('notes')}
        />
        <FieldError id="notes-error" message={errors.notes?.message} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="healthNotes">Saúde</Label>
        <Textarea
          id="healthNotes"
          className="min-h-24"
          placeholder="Lesões, dores, restrições, liberação médica…"
          {...invalid('healthNotes')}
          {...form.register('healthNotes')}
        />
        <FieldError id="healthNotes-error" message={errors.healthNotes?.message} />
      </div>

      <Button type="submit" size="lg" disabled={save.isPending}>
        {save.isPending ? 'Salvando…' : 'Salvar'}
      </Button>
    </form>
  );
}

function EditStudent({ id }: { id: string }) {
  const student = useStudent(id);
  if (student.isPending) {
    return <div className="h-64 animate-pulse rounded-xl bg-muted" />;
  }
  if (student.isError) {
    return <QueryError error={student.error} onRetry={() => student.refetch()} />;
  }
  return <StudentForm student={student.data} />;
}

/** /alunos/novo and /alunos/:id/editar. */
export function StudentFormPage() {
  const { id } = useParams();
  return (
    <section className="flex flex-col gap-4">
      <PageHeader
        title={id ? 'Editar aluno' : 'Novo aluno'}
        fallback={id ? `/alunos/${id}` : '/alunos'}
      />
      {id ? <EditStudent id={id} /> : <StudentForm />}
    </section>
  );
}
