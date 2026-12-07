import { useAppRoute } from '@flutics/sdk';
import { AppShell } from './layout/AppShell';
import { ClassesPage } from './pages/ClassesPage';
import { AssignmentsPage } from './pages/AssignmentsPage';
import { GradingPage } from './pages/GradingPage';

export default function HomeworkApp() {
  const { path } = useAppRoute();
  return (
    <AppShell>
      {path.startsWith('/tarefas') ? <AssignmentsPage /> : path.startsWith('/correcao') ? <GradingPage /> : <ClassesPage />}
    </AppShell>
  );
}
