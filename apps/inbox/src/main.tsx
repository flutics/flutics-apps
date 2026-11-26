import { useAppRoute } from '@flutics/sdk';
import { AppShell } from './layout/AppShell';
import { ConversationsPage } from './pages/ConversationsPage';
import { TasksPage } from './pages/TasksPage';

function decodeSeg(seg: string): string {
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}

function Router() {
  const { path } = useAppRoute();
  if (path.startsWith('/tarefas')) return <TasksPage />;
  const conv = path.match(/^\/conversas\/([^/]+)\/?$/);
  return <ConversationsPage conversationId={conv ? decodeSeg(conv[1]) : undefined} />;
}

export default function InboxApp() {
  return (
    <AppShell>
      <Router />
    </AppShell>
  );
}
