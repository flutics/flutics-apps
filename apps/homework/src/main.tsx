import { useAppRoute } from '@flutics/sdk';
import { AppShell } from './layout/AppShell';
import { OverviewPage } from './pages/OverviewPage';
import { ClassesPage } from './pages/ClassesPage';
import { ClassDetailPage } from './pages/ClassDetailPage';
import { AssignmentPage } from './pages/AssignmentPage';
import { GradesPage } from './pages/GradesPage';
import { SettingsPage } from './pages/SettingsPage';
import { StudentAssignmentsPage } from './pages/student/StudentAssignmentsPage';
import { StudentAnswerPage } from './pages/student/StudentAnswerPage';

function decodeSeg(seg: string): string {
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}

function TeacherRouter({ path }: { path: string }) {
  const turma = path.match(/^\/turmas\/([^/]+)\/?$/);
  if (turma) return <ClassDetailPage classId={decodeSeg(turma[1])} />;
  if (path.startsWith('/turmas')) return <ClassesPage />;
  const aval = path.match(/^\/avaliacoes\/([^/]+)\/?$/);
  if (aval) return <AssignmentPage assignmentId={decodeSeg(aval[1])} />;
  if (path.startsWith('/notas')) return <GradesPage />;
  if (path.startsWith('/ajustes')) return <SettingsPage />;
  return <OverviewPage />;
}

export default function HomeworkApp() {
  const { path } = useAppRoute();

  if (path.startsWith('/aluno')) {
    const one = path.match(/^\/aluno\/([^/]+)\/?$/);
    return one ? <StudentAnswerPage assignmentId={decodeSeg(one[1])} /> : <StudentAssignmentsPage />;
  }

  return (
    <AppShell>
      <TeacherRouter path={path} />
    </AppShell>
  );
}
