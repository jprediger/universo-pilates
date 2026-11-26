import { Dumbbell, Users } from 'lucide-react';
import { NavLink, Outlet } from 'react-router';
import logoIcon from '@/assets/logo-icon.png';
import { cn } from '@/lib/utils';

const tabs = [
  { to: '/alunos', label: 'Alunos', icon: Users },
  { to: '/exercicios', label: 'Exercícios', icon: Dumbbell },
];

const sideInsets =
  'pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]';

export function AppShell() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 border-b bg-card pt-[env(safe-area-inset-top)]">
        <div className={cn('flex h-14 items-center gap-2', sideInsets)}>
          <img src={logoIcon} alt="" className="size-9 rounded-lg" />
          <span className="font-heading font-semibold tracking-wide text-primary">
            Universo Pilates
          </span>
        </div>
      </header>

      <main className={cn('flex-1 py-4 pb-[calc(5rem+env(safe-area-inset-bottom))]', sideInsets)}>
        <Outlet />
      </main>

      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-10 border-t bg-card pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid grid-cols-2">
          {tabs.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                className="group flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground transition-colors aria-[current=page]:font-semibold aria-[current=page]:text-primary"
              >
                <Icon
                  className="size-6 stroke-[1.75] group-aria-[current=page]:fill-current/30 group-aria-[current=page]:stroke-[2.25]"
                  aria-hidden
                />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
