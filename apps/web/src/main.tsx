import '@fontsource-variable/dm-sans';
import '@fontsource-variable/fraunces';
import './index.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import { AppShell } from './AppShell';
import { Toaster } from './components/ui/sonner';
import { ApiRequestError } from './lib/api';
import { ClassModePage } from './pages/ClassModePage';
import { ExerciseDetailPage } from './pages/ExerciseDetailPage';
import { ExerciseFormPage } from './pages/ExerciseFormPage';
import { ExercisesPage } from './pages/ExercisesPage';
import { LoginPage } from './pages/LoginPage';
import { StudentDetailPage } from './pages/StudentDetailPage';
import { StudentFormPage } from './pages/StudentFormPage';
import { StudentsPage } from './pages/StudentsPage';
import { WorkoutBuilderPage } from './pages/WorkoutBuilderPage';
import { WorkoutDetailPage } from './pages/WorkoutDetailPage';
import { followSystemTheme } from './platform/theme';
import { RequireAuth } from './RequireAuth';

followSystemTheme();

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
    element: <RequireAuth />,
    children: [
      // Full screen: no top bar or bottom nav.
      { path: 'aula/:workoutId', element: <ClassModePage /> },
      {
        element: <AppShell />,
        children: [
          { index: true, element: <Navigate to="/alunos" replace /> },
          { path: 'alunos', element: <StudentsPage /> },
          { path: 'alunos/novo', element: <StudentFormPage /> },
          { path: 'alunos/:id', element: <StudentDetailPage /> },
          { path: 'alunos/:id/editar', element: <StudentFormPage /> },
          { path: 'alunos/:id/treinos/novo', element: <WorkoutBuilderPage mode="new" /> },
          { path: 'treinos/:id', element: <WorkoutDetailPage /> },
          { path: 'treinos/:id/editar', element: <WorkoutBuilderPage mode="edit" /> },
          { path: 'exercicios', element: <ExercisesPage /> },
          { path: 'exercicios/novo', element: <ExerciseFormPage /> },
          { path: 'exercicios/:id', element: <ExerciseDetailPage /> },
          { path: 'exercicios/:id/editar', element: <ExerciseFormPage /> },
          { path: '*', element: <Navigate to="/alunos" replace /> },
        ],
      },
    ],
  },
]);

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
