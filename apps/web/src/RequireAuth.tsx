import { Navigate, Outlet, useLocation } from 'react-router';
import { Button } from '@/components/ui/button';
import { isUnauthenticated, useMe } from '@/lib/auth';

/** Renders the child routes only for a logged-in instructor; otherwise sends to /login. */
export function RequireAuth() {
  const me = useMe();
  const location = useLocation();

  if (me.isPending) {
    return null;
  }
  if (me.isError) {
    if (isUnauthenticated(me.error)) {
      return <Navigate to="/login" replace state={{ from: location.pathname }} />;
    }
    return (
      <div className="grid min-h-dvh place-content-center gap-4 p-4 text-center">
        <p className="text-muted-foreground">{me.error.message}</p>
        <Button onClick={() => me.refetch()}>Tentar novamente</Button>
      </div>
    );
  }
  return <Outlet />;
}
