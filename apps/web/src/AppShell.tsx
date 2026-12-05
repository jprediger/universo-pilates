import { useQueryClient } from '@tanstack/react-query';
import { CircleUser, Dumbbell, LogOut, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router';
import logoIcon from '@/assets/logo-icon.png';
import { HeaderSlot } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { logout, useMe } from '@/lib/auth';
import { topBarHidden } from '@/lib/navMotion';
import { cn } from '@/lib/utils';

const tabs = [
  // Workouts belong to students: /treinos/… keeps the Alunos tab active.
  { to: '/alunos', also: '/treinos', label: 'Alunos', icon: Users, anim: 'tab-icon-users' },
  {
    to: '/exercicios',
    also: undefined,
    label: 'Exercícios',
    icon: Dumbbell,
    anim: 'tab-icon-dumbbell',
  },
];

const sideInsets =
  'pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]';

function useTopBarHidden() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let lastY = window.scrollY;
    function onScroll() {
      const { scrollHeight } = document.documentElement;
      // Clamped so iOS rubber-banding past the bottom doesn't read as an upward scroll.
      const y = Math.min(window.scrollY, scrollHeight - window.innerHeight);
      const next = topBarHidden(lastY, y);
      if (next !== undefined) {
        lastY = y;
        setHidden(next);
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return hidden;
}

function ProfileMenu() {
  const { data: me } = useMe();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);

  async function handleLogout() {
    setLeaving(true);
    // Even if the request fails, the local state is dropped and the user lands on login.
    await logout().catch(() => undefined);
    navigate('/login', { replace: true });
    queryClient.clear();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="-mr-3 ml-auto" aria-label="Perfil">
          <CircleUser className="size-6" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuLabel className="flex flex-col gap-0.5">
          <span>{me?.name}</span>
          <span className="font-normal text-muted-foreground">{me?.studioName}</span>
          <span className="font-normal text-muted-foreground">{me?.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={handleLogout} disabled={leaving}>
          <LogOut aria-hidden />
          Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell() {
  const { pathname } = useLocation();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const hidden = useTopBarHidden();
  const active = (prefix: string | undefined) =>
    prefix !== undefined && (pathname === prefix || pathname.startsWith(`${prefix}/`));
  const current = tabs.find(({ to, also }) => active(to) || active(also))?.to;
  // Only a tab switch animates the icon: not the first render, nor pushes inside the same tab.
  const [selected, setSelected] = useState({ tab: current, animate: false });
  if (selected.tab !== current) {
    setSelected({ tab: current, animate: selected.tab !== undefined });
  }
  return (
    <div className="flex min-h-dvh flex-col">
      {/* New pages open at the top; back/forward restores the previous position. */}
      <ScrollRestoration />
      {/* Sub-pages portal a PageHeader into the slot, which hides the brand bar (CSS, no flash). */}
      {/* Slides away while scrolling down; comes back blurred-in on scroll up or keyboard focus. */}
      <header
        data-hidden={hidden || undefined}
        className="vt-app-header group sticky top-0 z-10 bg-background pt-[env(safe-area-inset-top)] transition-[translate,opacity,filter] duration-300 ease-out motion-reduce:transition-none data-hidden:not-focus-within:-translate-y-full data-hidden:not-focus-within:opacity-0 data-hidden:not-focus-within:blur-sm"
      >
        <div
          className={cn(
            'flex h-14 items-center gap-2 group-has-[[data-page-header]]:hidden',
            sideInsets,
          )}
        >
          <img src={logoIcon} alt="" className="size-9 rounded-lg" />
          <span className="font-heading font-semibold tracking-wide text-primary">
            Universo Pilates
          </span>
          <ProfileMenu />
        </div>
        <div ref={setSlot} className={sideInsets} />
      </header>

      <main className={cn('flex-1 py-4 pb-[calc(5rem+env(safe-area-inset-bottom))]', sideInsets)}>
        <HeaderSlot value={slot}>
          <Outlet />
        </HeaderSlot>
      </main>

      <nav
        aria-label="Navegação principal"
        className="vt-app-nav fixed inset-x-0 bottom-0 z-10 border-t bg-card pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid grid-cols-2">
          {tabs.map(({ to, label, icon: Icon, anim }) => (
            <li key={to}>
              <Link
                viewTransition
                to={to}
                aria-current={to === current ? 'page' : undefined}
                data-animate={selected.animate && to === current ? '' : undefined}
                className="flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-nav-inactive transition-colors aria-[current=page]:text-primary"
              >
                <Icon className={cn('size-6 stroke-[1.75]', anim)} aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
