import { useAppRoute } from '@flutics/sdk';
import { AppProvider, useApp } from './state/app';
import { EmptyState, PageHeader, Panel, queryFallback } from './flutics-ui';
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
  const { boards, board, edit } = useApp();
  const issue = path.match(/^\/issue\/([^/]+)\/?$/);
  if (issue) return <IssuePage issueKey={decodeSeg(issue[1])} />;
  if (path.startsWith('/ajustes')) return <SettingsPage />;
  const fallback = queryFallback(boards, 'Roadmap');
  if (fallback) return fallback;
  if (!boards.rows.length) {
    return (
      <>
        <PageHeader title="Roadmap" />
        <Panel>
          <EmptyState
            title="Nenhum quadro para você"
            description="Crie um quadro ou peça a um membro para adicionar você."
            action={{ label: 'Novo quadro', onClick: () => edit({ kind: 'board' }) }}
          />
        </Panel>
      </>
    );
  }
  // Pages query by board, so they mount once the preferred board is known.
  if (!board) return null;
  if (path.startsWith('/lista')) return <ListPage key={board.id} />;
  if (path.startsWith('/sprints')) return <SprintsPage key={board.id} />;
  return <BoardPage key={board.id} />;
}

export default function RoadmapApp() {
  const { path } = useAppRoute();
  return (
    <AppProvider>
      <AppShell>
        <Router path={path} />
      </AppShell>
    </AppProvider>
  );
}
