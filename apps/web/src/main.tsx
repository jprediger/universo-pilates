import '@fontsource-variable/inter';
import '@fontsource-variable/montserrat';
import './index.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import { AppShell } from './AppShell';
import { ExercisesPage } from './pages/ExercisesPage';
import { StudentsPage } from './pages/StudentsPage';
import { followSystemTheme } from './platform/theme';

followSystemTheme();

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { index: true, element: <Navigate to="/alunos" replace /> },
      { path: 'alunos', element: <StudentsPage /> },
      { path: 'exercicios', element: <ExercisesPage /> },
      { path: '*', element: <Navigate to="/alunos" replace /> },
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
    </QueryClientProvider>
  </StrictMode>,
);
