import { useAppRoute } from '@flutics/sdk';
import { AppShell } from './layout/AppShell';
import { BoardPage } from './pages/BoardPage';
import { ListPage } from './pages/ListPage';
import { SprintsPage } from './pages/SprintsPage';
import { IssuePage } from './pages/IssuePage';
import { SettingsPage } from './pages/SettingsPage';

function decodeSeg(seg: string): string {
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}

function Router({ path }: { path: string }) {
  const issue = path.match(/^\/issue\/([^/]+)\/?$/);
  if (issue) return <IssuePage issueKey={decodeSeg(issue[1])} />;
  if (path.startsWith('/lista')) return <ListPage />;
  if (path.startsWith('/sprints')) return <SprintsPage />;
  if (path.startsWith('/ajustes')) return <SettingsPage />;
  return <BoardPage />;
}

export default function RoadmapApp() {
  const { path } = useAppRoute();
  return (
    <AppShell>
      <Router path={path} />
    </AppShell>
  );
}
