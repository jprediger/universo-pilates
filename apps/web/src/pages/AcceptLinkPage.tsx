import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type AcceptLinkInput, acceptLinkInputSchema } from '@universo/shared';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { Logo } from '@/components/Logo';
import { QueryError } from '@/components/QueryError';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiRequestError } from '@/lib/api';
import { acceptLink, getLink, meQueryKey } from '@/lib/auth';

const matches = (value: { password: string; confirm: string }) => value.password === value.confirm;
const mismatch = { message: 'As senhas não conferem.', path: ['confirm'] };
// An invite asks for the name too; a password link doesn't.
const inviteForm = acceptLinkInputSchema
  .required({ name: true })
  .extend({ confirm: z.string() })
  .refine(matches, mismatch);
const resetForm = acceptLinkInputSchema.extend({ confirm: z.string() }).refine(matches, mismatch);
type FormValues = AcceptLinkInput & { confirm: string };

function Field({
  id,
  label,
  error,
  ...input
}: { id: string; label: string; error?: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...input}
      />
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function AcceptForm({ token, email, invite }: { token: string; email: string; invite: boolean }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const schema: z.ZodType<FormValues, FormValues> = invite ? inviteForm : resetForm;
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', password: '', confirm: '' },
  });
  const accept = useMutation({
    mutationFn: ({ confirm: _, name, password }: FormValues) =>
      acceptLink(token, invite ? { name, password } : { password }),
    onSuccess: (me) => {
      queryClient.setQueryData(meQueryKey, me);
      toast.success(invite ? `Bem-vindo, ${me.name}!` : 'Senha definida.');
      navigate('/alunos', { replace: true });
    },
    onError: (error) => toast.error(error.message),
  });
  const { errors } = form.formState;
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit((values) => accept.mutate(values))}
    >
      {/* Lets password managers save the new password under the right account. */}
      <Field
        id="email"
        label="E-mail"
        type="email"
        autoComplete="username"
        value={email}
        readOnly
      />
      {invite && (
        <Field
          id="name"
          label="Seu nome"
          autoComplete="name"
          autoCapitalize="words"
          error={errors.name?.message}
          {...form.register('name')}
        />
      )}
      <Field
        id="password"
        label="Nova senha"
        type="password"
        autoComplete="new-password"
        error={errors.password?.message}
        {...form.register('password')}
      />
      <Field
        id="confirm"
        label="Confirmar senha"
        type="password"
        autoComplete="new-password"
        error={errors.confirm?.message}
        {...form.register('confirm')}
      />
      <Button type="submit" size="lg" className="mt-2" disabled={accept.isPending}>
        {accept.isPending ? 'Salvando…' : invite ? 'Criar senha e entrar' : 'Salvar senha e entrar'}
      </Button>
    </form>
  );
}

/** Public page of an invite or password link: `/convite#<token>`. */
export function AcceptLinkPage() {
  const token = useLocation().hash.slice(1);
  const link = useQuery({
    queryKey: ['link', token],
    queryFn: () => getLink(token),
    enabled: token !== '',
    retry: false,
  });
  const invalid = !token || (link.error instanceof ApiRequestError && link.error.status === 404);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-8 px-4 py-[max(2rem,env(safe-area-inset-top))]">
      <h1 className="flex justify-center">
        <Logo stacked className="w-44" />
      </h1>
      {invalid ? (
        <div className="flex flex-col gap-4 text-center">
          <p className="text-muted-foreground">
            {link.error?.message ?? 'Link inválido. Peça um novo ao administrador.'}
          </p>
          <Button asChild size="lg" variant="outline">
            <Link to="/login">Ir para o login</Link>
          </Button>
        </div>
      ) : link.isPending ? (
        <div className="h-72 rounded-xl skeleton" />
      ) : link.isError ? (
        <QueryError error={link.error} onRetry={() => link.refetch()} />
      ) : (
        <>
          <p className="text-center text-muted-foreground">
            {link.data.invite
              ? `Você foi convidado para ${link.data.studioName}. Crie sua senha para entrar.`
              : 'Defina sua nova senha.'}
          </p>
          <AcceptForm token={token} email={link.data.email} invite={link.data.invite} />
        </>
      )}
    </main>
  );
}
