import { useAppRoute } from '@flutics/sdk';
import { AppShell } from './layout/AppShell';
import { PipelinePage } from './pages/PipelinePage';
import { SearchPage } from './pages/SearchPage';

function Router() {
  const { path } = useAppRoute();
  if (path.startsWith('/busca')) return <SearchPage />;
  if (path.startsWith('/lista')) return <PipelinePage view="lista" />;
  return <PipelinePage view="quadro" />;
}

export default function PipelineApp() {
  return (
    <AppShell>
      <Router />
    </AppShell>
  );
}
