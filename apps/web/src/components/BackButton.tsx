import { ChevronLeft } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';

/** Goes back in history (keeping list filters), or to `fallback` when opened directly. */
export function BackButton({ fallback, label }: { fallback: string; label: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <Button
      variant="ghost"
      className="-ml-3 self-start text-muted-foreground"
      onClick={() => (location.key === 'default' ? navigate(fallback) : navigate(-1))}
    >
      <ChevronLeft aria-hidden className="size-5" />
      {label}
    </Button>
  );
}
