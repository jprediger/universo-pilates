import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Student } from '@universo/shared';
import { MessageCircle, Pencil, Phone, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { ActionsMenu } from '@/components/ActionsMenu';
import { PageHeader } from '@/components/PageHeader';
import { QueryError } from '@/components/QueryError';
import { StudentWorkouts } from '@/components/StudentWorkouts';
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
import { Button } from '@/components/ui/button';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useInstructors } from '@/lib/instructors';
import {
  ageOn,
  deleteStudent,
  formatBirthDate,
  formatPhone,
  studentsKey,
  telLink,
  useStudent,
  whatsappLink,
} from '@/lib/students';
import { tick } from '@/platform/haptics';

const TABS = ['dados', 'observacoes', 'treinos'] as const;

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function age(birthDate: string) {
  const years = ageOn(birthDate, new Date());
  return years === 1 ? '1 ano' : `${years} anos`;
}

const empty = <span className="text-muted-foreground">Não informado</span>;

function DeleteStudent({
  student,
  ...dialog
}: {
  student: Student;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const remove = useMutation({
    mutationFn: () => deleteStudent(student.id),
    onSuccess: async () => {
      navigate('/alunos', { replace: true, viewTransition: true });
      queryClient.removeQueries({ queryKey: [...studentsKey, 'detail', student.id] });
      await queryClient.invalidateQueries({ queryKey: studentsKey });
      toast.success('Aluno excluído.');
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <AlertDialog {...dialog}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir aluno?</AlertDialogTitle>
          <AlertDialogDescription>
            “{student.name}” e todos os seus treinos serão excluídos definitivamente. Esta ação não
            pode ser desfeita.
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

export function StudentDetailPage() {
  const { id = '' } = useParams();
  const student = useStudent(id);
  const instructors = useInstructors();
  // The open tab lives in the URL, so coming back to the student keeps it.
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t === params.get('aba')) ?? 'dados';
  const [deleting, setDeleting] = useState(false);

  if (student.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader fallback="/alunos" />
        <div className="h-48 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }
  if (student.isError) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader fallback="/alunos" />
        <QueryError error={student.error} onRetry={() => student.refetch()} />
      </div>
    );
  }

  const s = student.data;
  const responsible = instructors.data?.find((i) => i.id === s.responsibleInstructorId)?.name;
  return (
    <article className="flex flex-col gap-4">
      <PageHeader
        title={s.name}
        fallback="/alunos"
        action={
          <ActionsMenu>
            <DropdownMenuItem asChild>
              <Link viewTransition to={`/alunos/${s.id}/editar`}>
                <Pencil aria-hidden />
                Editar
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
              <Trash2 aria-hidden />
              Excluir aluno
            </DropdownMenuItem>
          </ActionsMenu>
        }
      />

      <Tabs
        value={tab}
        onValueChange={(value) =>
          setParams(value === 'dados' ? {} : { aba: value }, {
            replace: true,
            viewTransition: true,
          })
        }
      >
        <TabsList className="w-full">
          <TabsTrigger value="dados">Dados</TabsTrigger>
          <TabsTrigger value="observacoes">Observações</TabsTrigger>
          <TabsTrigger value="treinos">Treinos</TabsTrigger>
        </TabsList>

        <TabsContent value="dados" className="flex flex-col gap-6 pt-2">
          <dl className="flex flex-col gap-4">
            <Field label="Telefone">
              {s.phone ? (
                <div className="flex flex-col gap-3">
                  <span>{formatPhone(s.phone)}</span>
                  <div className="grid grid-cols-2 gap-3">
                    <Button variant="outline" asChild>
                      <a href={telLink(s.phone)}>
                        <Phone aria-hidden />
                        Ligar
                      </a>
                    </Button>
                    <Button variant="outline" asChild>
                      <a href={whatsappLink(s.phone)} target="_blank" rel="noopener noreferrer">
                        <MessageCircle aria-hidden />
                        WhatsApp
                      </a>
                    </Button>
                  </div>
                </div>
              ) : (
                empty
              )}
            </Field>
            <Field label="Data de nascimento">
              {s.birthDate ? `${formatBirthDate(s.birthDate)} (${age(s.birthDate)})` : empty}
            </Field>
            <Field label="Instrutor responsável">{responsible ?? empty}</Field>
          </dl>
        </TabsContent>

        <TabsContent value="observacoes" className="pt-2">
          <dl className="flex flex-col gap-4">
            <Field label="Observações">
              {s.notes ? <p className="leading-relaxed whitespace-pre-line">{s.notes}</p> : empty}
            </Field>
            <Field label="Saúde">
              {s.healthNotes ? (
                <p className="leading-relaxed whitespace-pre-line">{s.healthNotes}</p>
              ) : (
                empty
              )}
            </Field>
          </dl>
        </TabsContent>

        <TabsContent value="treinos" className="pt-2">
          <StudentWorkouts studentId={s.id} />
        </TabsContent>
      </Tabs>
      <DeleteStudent student={s} open={deleting} onOpenChange={setDeleting} />
    </article>
  );
}
