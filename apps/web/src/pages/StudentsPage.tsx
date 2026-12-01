import { ChevronRight, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { QueryError } from '@/components/QueryError';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatPhone, useStudents } from '@/lib/students';
import { entranceClass, entranceDelay, useDebounced } from '@/lib/utils';

export function StudentsPage() {
  // The search lives in the URL, so coming back from a student keeps it.
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [search, setSearch] = useState(q);
  const students = useStudents(q);
  // Rows rise in only when they replace the skeleton, not when shown from cache.
  const [animateIn] = useState(students.isPending);
  const debounced = useDebounced(search.trim());

  useEffect(() => {
    // Skipped when unchanged: a same-URL navigation on mount would cut into the back transition.
    if (debounced !== q) {
      setParams(debounced ? { q: debounced } : {}, { replace: true });
    }
  }, [debounced, q, setParams]);

  return (
    // Bottom padding keeps the last row clear of the floating button.
    <section className="flex flex-col gap-4 pb-20">
      <h1 className="text-xl font-semibold">Alunos</h1>

      <Button
        asChild
        size="lg"
        className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[calc(5rem+env(safe-area-inset-bottom))] z-10 h-12 rounded-2xl px-5 shadow-lg"
      >
        <Link viewTransition to="/alunos/novo">
          <Plus aria-hidden className="size-5" />
          Novo aluno
        </Link>
      </Button>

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
      ) : students.data?.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">
          {q ? 'Nenhum aluno encontrado.' : 'Nenhum aluno cadastrado ainda.'}
        </p>
      ) : (
        <ul className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
          {students.isPending
            ? Array.from({ length: 5 }, (_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: static loading placeholders
                <li key={i} className="h-16 animate-pulse bg-muted" />
              ))
            : students.data.map((student, index) => (
                <li
                  key={student.id}
                  className={animateIn ? entranceClass : undefined}
                  style={animateIn ? entranceDelay(index) : undefined}
                >
                  <Link
                    viewTransition
                    to={`/alunos/${student.id}`}
                    className="flex min-h-16 items-center gap-3 px-4 py-2 transition-colors outline-none hover:bg-accent focus-visible:bg-accent active:bg-accent"
                  >
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-medium">{student.name}</span>
                      {student.phone && (
                        <span className="text-sm text-muted-foreground">
                          {formatPhone(student.phone)}
                        </span>
                      )}
                    </div>
                    <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
                  </Link>
                </li>
              ))}
        </ul>
      )}
    </section>
  );
}
