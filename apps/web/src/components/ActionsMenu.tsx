import { EllipsisVertical } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

/**
 * The ⋮ button of a page header. Items that open a dialog must set state in `onSelect`
 * and render the dialog outside the menu, since the menu unmounts when it closes.
 */
export function ActionsMenu({
  children,
  label = 'Mais ações',
}: {
  children: ReactNode;
  label?: string;
}) {
  return (
    // Non-modal so focus and pointer events aren't stuck when an item opens a dialog.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="-mr-3" aria-label={label}>
          <EllipsisVertical aria-hidden className="size-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
