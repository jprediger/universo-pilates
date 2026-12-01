import { ArrowLeft } from 'lucide-react';
import { createContext, type ReactNode, useContext } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';

/** The top bar element owned by AppShell; sub-pages render their header into it. */
export const HeaderSlot = createContext<HTMLElement | null>(null);

/**
 * Replaces the brand bar with back button + title (+ optional action) while mounted.
 * Back goes back in history (keeping list filters), or to `fallback` when opened directly.
 */
export function PageHeader({
  title,
  fallback,
  action,
}: {
  title?: ReactNode;
  fallback: string;
  action?: ReactNode;
}) {
  const slot = useContext(HeaderSlot);
  const navigate = useNavigate();
  const location = useLocation();
  if (!slot) {
    return null;
  }
  return createPortal(
    <div data-page-header className="flex h-14 items-center gap-1">
      <Button
        variant="ghost"
        size="icon"
        className="-ml-3"
        aria-label="Voltar"
        onClick={() =>
          location.key === 'default'
            ? navigate(fallback, { replace: true, viewTransition: true })
            : navigate(-1)
        }
      >
        <ArrowLeft aria-hidden className="size-6" />
      </Button>
      {/* No empty heading while the page is loading. */}
      {title && <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{title}</h1>}
      {action}
    </div>,
    slot,
  );
}
