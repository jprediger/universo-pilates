import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type InviteInput, inviteInputSchema, type TeamMember } from '@universo/shared';
import { Copy, KeyRound, Link2, Share2, Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate } from 'react-router';
import { toast } from 'sonner';
import { ActionsMenu } from '@/components/ActionsMenu';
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
import { Button } from '@/components/ui/button';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { useMe } from '@/lib/auth';
import {
  instructorsKey,
  inviteInstructor,
  linkUrl,
  newInstructorLink,
  removeInstructor,
  useTeam,
} from '@/lib/instructors';
import { entranceClass, entranceDelay } from '@/lib/utils';
import { tick } from '@/platform/haptics';
import { copyText, shareLink } from '@/platform/share';

/** What the bottom sheet shows: the invite form, or a link ready to send. */
type SheetState =
  | { step: 'invite' }
  | { step: 'link'; url: string; email: string; invite: boolean }
  | null;

function InviteForm({ onInvited }: { onInvited: (email: string, token: string) => void }) {
  const queryClient = useQueryClient();
  const form = useForm<InviteInput>({
    resolver: zodResolver(inviteInputSchema),
    defaultValues: { email: '' },
  });
  const invite = useMutation({
    mutationFn: inviteInstructor,
    onSuccess: async ({ token }, input) => {
      onInvited(input.email, token);
      await queryClient.invalidateQueries({ queryKey: [...instructorsKey, 'team'] });
    },
    onError: (error) => toast.error(error.message),
  });
  const { errors } = form.formState;
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={form.handleSubmit((input) => invite.mutate(input))}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="invite-email">
          E-mail
          <span aria-hidden className="text-destructive">
            *
          </span>
        </Label>
        <Input
          id="invite-email"
          type="email"
          inputMode="email"
          autoComplete="off"
          autoCapitalize="none"
          aria-required
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? 'invite-email-error' : undefined}
          {...form.register('email')}
        />
        {errors.email && (
          <p id="invite-email-error" className="text-sm text-destructive">
            {errors.email.message}
          </p>
        )}
      </div>
      <Button type="submit" size="lg" disabled={invite.isPending}>
        {invite.isPending ? 'Gerando link…' : 'Gerar link de convite'}
      </Button>
    </form>
  );
}

function LinkPanel({ url, email, invite }: { url: string; email: string; invite: boolean }) {
  const text = invite
    ? 'Você foi convidado para o Universo Pilates. Abra o link para criar sua senha:'
    : 'Abra o link para definir sua nova senha no Universo Pilates:';
  const copied = () => toast.success('Link copiado.');
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Envie para <span className="font-medium text-foreground">{email}</span>. O link vale por 7
        dias e só pode ser usado uma vez.
      </p>
      <Input readOnly value={url} aria-label="Link" onFocus={(event) => event.target.select()} />
      <Button
        size="lg"
        onClick={async () => {
          if ((await shareLink(url, text).catch(() => 'failed')) === 'copied') {
            copied();
          }
        }}
      >
        <Share2 aria-hidden className="size-5" />
        Compartilhar
      </Button>
      <Button
        size="lg"
        variant="outline"
        onClick={() =>
          copyText(url).then(copied, () => toast.error('Não foi possível copiar o link.'))
        }
      >
        <Copy aria-hidden className="size-5" />
        Copiar link
      </Button>
    </div>
  );
}

function RemoveInstructor({
  member,
  onOpenChange,
}: {
  member: TeamMember | null;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: removeInstructor,
    onSuccess: async () => {
      onOpenChange(false);
      toast.success(member?.pending ? 'Convite cancelado.' : 'Instrutor removido.');
      await queryClient.invalidateQueries({ queryKey: instructorsKey });
    },
    onError: (error) => toast.error(error.message),
  });
  return (
    <AlertDialog open={member !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {member?.pending ? 'Cancelar convite?' : 'Remover instrutor?'}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {member?.pending
              ? `O link enviado para ${member.email} deixa de funcionar.`
              : `${member?.name} perde o acesso ao estúdio. Alunos e treinos continuam, sem esse instrutor vinculado. Esta ação não pode ser desfeita.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Voltar</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={remove.isPending}
            onClick={(event) => {
              // Closed on success, so a failure keeps the dialog open.
              event.preventDefault();
              tick();
              if (member) {
                remove.mutate(member.id);
              }
            }}
          >
            {member?.pending ? 'Cancelar convite' : 'Remover'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function InstructorsPage() {
  const { data: me } = useMe();
  const team = useTeam();
  const [animateIn] = useState(team.isPending);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [removing, setRemoving] = useState<TeamMember | null>(null);
  const link = useMutation({
    mutationFn: (member: TeamMember) => newInstructorLink(member.id),
    onSuccess: ({ token }, member) =>
      setSheet({ step: 'link', url: linkUrl(token), email: member.email, invite: member.pending }),
    onError: (error) => toast.error(error.message),
  });

  if (!me?.isAdmin) {
    return <Navigate to="/alunos" replace />;
  }

  return (
    <section className="flex flex-col gap-4">
      <PageHeader title="Instrutores" fallback="/alunos" />

      <Button size="lg" onClick={() => setSheet({ step: 'invite' })}>
        <UserPlus aria-hidden className="size-5" />
        Convidar instrutor
      </Button>

      {team.isError ? (
        <QueryError error={team.error} onRetry={() => team.refetch()} />
      ) : (
        <ul className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
          {team.isPending
            ? Array.from({ length: 3 }, (_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: static loading placeholders
                <li key={i} className="h-16 skeleton" />
              ))
            : team.data.map((member, index) => (
                <li
                  key={member.id}
                  className={`flex min-h-16 items-center gap-3 px-4 py-2 ${animateIn ? entranceClass : ''}`}
                  style={animateIn ? entranceDelay(index) : undefined}
                >
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">
                      {member.pending ? 'Convite pendente' : member.name}
                      {member.id === me.id && (
                        <span className="font-normal text-muted-foreground"> (você)</span>
                      )}
                    </span>
                    <span className="truncate text-sm text-muted-foreground">{member.email}</span>
                  </div>
                  {member.isAdmin && (
                    <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium">
                      Admin
                    </span>
                  )}
                  {member.id !== me.id && (
                    <ActionsMenu label={`Ações de ${member.pending ? member.email : member.name}`}>
                      <DropdownMenuItem
                        disabled={link.isPending}
                        onSelect={() => link.mutate(member)}
                      >
                        {member.pending ? <Link2 aria-hidden /> : <KeyRound aria-hidden />}
                        {member.pending ? 'Gerar novo link' : 'Link para nova senha'}
                      </DropdownMenuItem>
                      <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(member)}>
                        <Trash2 aria-hidden />
                        {member.pending ? 'Cancelar convite' : 'Remover'}
                      </DropdownMenuItem>
                    </ActionsMenu>
                  )}
                </li>
              ))}
        </ul>
      )}

      <Sheet open={sheet !== null} onOpenChange={(open) => !open && setSheet(null)}>
        <SheetContent side="bottom" className="gap-0 rounded-t-2xl">
          <SheetHeader>
            <SheetTitle>
              {sheet?.step === 'link'
                ? sheet.invite
                  ? 'Convite pronto'
                  : 'Link para nova senha'
                : 'Convidar instrutor'}
            </SheetTitle>
            <SheetDescription>
              {sheet?.step === 'link'
                ? 'Quem abrir o link define a senha e já entra no estúdio.'
                : 'Gere um link de convite e envie para o instrutor, por WhatsApp, por exemplo.'}
            </SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {sheet?.step === 'link' ? (
              <LinkPanel url={sheet.url} email={sheet.email} invite={sheet.invite} />
            ) : (
              <InviteForm
                onInvited={(email, token) =>
                  setSheet({ step: 'link', url: linkUrl(token), email, invite: true })
                }
              />
            )}
          </div>
        </SheetContent>
      </Sheet>

      <RemoveInstructor member={removing} onOpenChange={(open) => !open && setRemoving(null)} />
    </section>
  );
}
