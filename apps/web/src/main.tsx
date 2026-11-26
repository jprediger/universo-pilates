import '@fontsource-variable/dm-sans';
import '@fontsource-variable/fraunces';
import './index.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import { AppShell } from './AppShell';
import { Toaster } from './components/ui/sonner';
import { ExercisesPage } from './pages/ExercisesPage';
import { LoginPage } from './pages/LoginPage';
import { StudentsPage } from './pages/StudentsPage';
import { followSystemTheme } from './platform/theme';
import { RequireAuth } from './RequireAuth';

followSystemTheme();

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <Navigate to="/alunos" replace /> },
          { path: 'alunos', element: <StudentsPage /> },
          { path: 'exercicios', element: <ExercisesPage /> },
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
