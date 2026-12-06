import '@fontsource-variable/dm-sans';
import '@fontsource-variable/fraunces';
import './index.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { toast } from 'sonner';
import { AppShell } from './AppShell';
import { QueryError } from './components/QueryError';
import { Toaster } from './components/ui/sonner';
import { ApiRequestError } from './lib/api';
import { trackNavDirection } from './lib/navMotion';
import { LoginPage } from './pages/LoginPage';
import { StudentsPage } from './pages/StudentsPage';
import { trackKeyboardInset } from './platform/keyboard';
import { registerServiceWorker } from './platform/pwa';
import { followSystemTheme } from './platform/theme';
import { RequireAuth } from './RequireAuth';

followSystemTheme();
trackKeyboardInset();
registerServiceWorker((activate) =>
  toast('Nova versão disponível', {
    duration: Number.POSITIVE_INFINITY,
    action: { label: 'Atualizar', onClick: activate },
  }),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // A 4xx (not found, no access) won't change on retry; network and 5xx errors might.
      retry: (failures, error) =>
        failures < 1 &&
        !(error instanceof ApiRequestError && error.status >= 400 && error.status < 500),
      refetchOnWindowFocus: false,
    },
  },
});

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    path: '/convite',
    lazy: () => import('./pages/AcceptLinkPage').then((m) => ({ Component: m.AcceptLinkPage })),
  },
  {
    element: <RequireAuth />,
    // A lazy route chunk can fail to load (offline, or a deploy replaced it): offer a reload.
    errorElement: (
      <main className="flex h-dvh flex-col items-center justify-center p-4">
        <QueryError
          error={new Error('Não foi possível carregar esta tela.')}
          onRetry={() => window.location.reload()}
        />
      </main>
    ),
    children: [
      // Full screen: no top bar or bottom nav.
      {
        path: 'aula/:workoutId',
        lazy: () => import('./pages/ClassModePage').then((m) => ({ Component: m.ClassModePage })),
      },
      {
        element: <AppShell />,
        children: [
          { index: true, element: <Navigate to="/alunos" replace /> },
          { path: 'alunos', element: <StudentsPage /> },
          {
            path: 'alunos/novo',
            lazy: () =>
              import('./pages/StudentFormPage').then((m) => ({ Component: m.StudentFormPage })),
          },
          {
            path: 'alunos/:id',
            lazy: () =>
              import('./pages/StudentDetailPage').then((m) => ({ Component: m.StudentDetailPage })),
          },
          {
            path: 'alunos/:id/editar',
            lazy: () =>
              import('./pages/StudentFormPage').then((m) => ({ Component: m.StudentFormPage })),
          },
          {
            path: 'alunos/:id/treinos/novo',
            lazy: () =>
              import('./pages/WorkoutBuilderPage').then((m) => ({
                element: <m.WorkoutBuilderPage mode="new" />,
              })),
          },
          {
            path: 'treinos/:id',
            lazy: () =>
              import('./pages/WorkoutDetailPage').then((m) => ({ Component: m.WorkoutDetailPage })),
          },
          {
            path: 'treinos/:id/editar',
            lazy: () =>
              import('./pages/WorkoutBuilderPage').then((m) => ({
                element: <m.WorkoutBuilderPage mode="edit" />,
              })),
          },
          {
            path: 'instrutores',
            lazy: () =>
              import('./pages/InstructorsPage').then((m) => ({ Component: m.InstructorsPage })),
          },
          {
            path: 'exercicios',
            lazy: () =>
              import('./pages/ExercisesPage').then((m) => ({ Component: m.ExercisesPage })),
          },
          {
            path: 'exercicios/novo',
            lazy: () =>
              import('./pages/ExerciseFormPage').then((m) => ({ Component: m.ExerciseFormPage })),
          },
          {
            path: 'exercicios/:id',
            lazy: () =>
              import('./pages/ExerciseDetailPage').then((m) => ({
                Component: m.ExerciseDetailPage,
              })),
          },
          {
            path: 'exercicios/:id/editar',
            lazy: () =>
              import('./pages/ExerciseFormPage').then((m) => ({ Component: m.ExerciseFormPage })),
          },
          { path: '*', element: <Navigate to="/alunos" replace /> },
        ],
      },
    ],
  },
]);

trackNavDirection(router);

const root = document.getElementById('root');
if (!root) {
  throw new Error('Missing #root element');
}

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster position="top-center" />
    </QueryClientProvider>
  </StrictMode>,
);
