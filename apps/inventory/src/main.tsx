import './i18n';
import { AppShell } from './layout/AppShell';
import { StockPage } from './pages/StockPage';
import { ItemPage } from './pages/ItemPage';
import { MovePage } from './pages/MovePage';
import { AlertsPage } from './pages/AlertsPage';
import { DraftsPage } from './pages/DraftsPage';
import { AssemblyPage } from './pages/AssemblyPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { ReorderPage } from './pages/ReorderPage';
import { ReceivingPage } from './pages/ReceivingPage';
import { ReversalsPage } from './pages/ReversalsPage';
import { CountSheetPage } from './pages/CountSheetPage';
import { StocktakePage } from './pages/StocktakePage';
import { useAppRoute } from '@flutics/sdk';
import { AutomacoesPage } from './pages/AutomacoesPage';

function Router() {
  const { path } = useAppRoute();
  const p = path || '/';

  if (p === '/' || p === '') return <StockPage />;
  if (p.startsWith('/item/')) return <ItemPage itemId={decodeURIComponent(p.slice('/item/'.length))} />;
  if (p === '/movimentar') return <MovePage />;
  if (p === '/contagem') return <CountSheetPage />;
  if (p === '/inventario') return <StocktakePage />;
  if (p === '/minimos') return <ReorderPage />;
  if (p === '/recebimento') return <ReceivingPage />;
  if (p === '/estornos') return <ReversalsPage />;
  if (p === '/alertas') return <AlertsPage />;
  if (p === '/minutas' || p.startsWith('/minutas/')) return <DraftsPage />;
  if (p === '/montagem') return <AssemblyPage />;
  if (p === '/fornecedores' || p.startsWith('/fornecedores/')) return <SuppliersPage />;
  if (p === '/automacoes') return <AutomacoesPage />;
  return <StockPage />;
}

export default function InventoryApp() {
  return (
    <AppShell>
      <Router />
    </AppShell>
  );
}