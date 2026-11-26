import { useAppRoute } from '@flutics/sdk';
import { AppShell } from './layout/AppShell';
import { CargosPage } from './pages/CargosPage';
import { CandidatosPage } from './pages/CandidatosPage';
import { PartidosPage } from './pages/PartidosPage';
import { FotosPage } from './pages/FotosPage';
import { LinksPage } from './pages/LinksPage';
import { ResultadosPage } from './pages/ResultadosPage';

function Router({ path }: { path: string }) {
  if (path.startsWith('/candidatos')) return <CandidatosPage />;
  if (path.startsWith('/partidos')) return <PartidosPage />;
  if (path.startsWith('/fotos')) return <FotosPage />;
  if (path.startsWith('/links')) return <LinksPage />;
  if (path.startsWith('/resultados')) return <ResultadosPage />;
  return <CargosPage />;
}

export default function CadastroApp() {
  const { path } = useAppRoute();
  return (
    <AppShell>
      <Router path={path} />
    </AppShell>
  );
}
