import './i18n';
import { AppShell } from './layout/AppShell';
import { OverviewDetailPage } from './pages/overview/OverviewDetailPage';
import { OverviewPage } from './pages/overview/OverviewPage';
import { useAppRoute } from '@flutics/sdk';
import { ReportsPage } from './pages/ReportsPage';
import { LeadsPage } from './pages/LeadsPage';
import { OrdersPage } from './pages/OrdersPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { LineItemPage } from './pages/LineItemPage';
import { PipelinePage } from './pages/PipelinePage';
import { QuotesPage } from './pages/QuotesPage';
import { QuoteDetailPage } from './pages/QuoteDetailPage';
import { ProductsPage } from './pages/ProductsPage';
import { PriceListDetailPage, PriceListsPage } from './pages/PriceListsPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { AccountsPage } from './pages/AccountsPage';
import { AccountDetailPage } from './pages/AccountDetailPage';
import { ContactsPage } from './pages/ContactsPage';
import { ContactDetailPage } from './pages/ContactDetailPage';
import { SettingsPage } from './pages/SettingsPage';
import { AutomacoesPage } from './pages/AutomacoesPage';
import { ActivitiesPage } from './pages/ActivitiesPage';
import { ProductionPage } from './pages/production/ProductionPage';
import { WorkOrderPage } from './pages/production/WorkOrderPage';
import { CapacityPage } from './pages/production/CapacityPage';
import { CsvImportPage } from './pages/CsvImportPage';
import { DuplicatesPage } from './pages/DuplicatesPage';

function decodeSeg(seg: string): string {
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}

function Router() {
  const { path } = useAppRoute();
  const p = path || '/';

  const lineMatch = p.match(/^\/pedidos\/([^/]+)\/itens\/([^/]+)\/?$/);
  if (lineMatch) {
    return <LineItemPage key={`${decodeSeg(lineMatch[1])}-${decodeSeg(lineMatch[2])}`} orderId={decodeSeg(lineMatch[1])} lineId={decodeSeg(lineMatch[2])} />;
  }

  const orderMatch = p.match(/^\/pedidos\/([^/]+)\/?$/);
  if (orderMatch) {
    const orderId = decodeSeg(orderMatch[1]);
    return <OrderDetailPage key={orderId} orderId={orderId} />;
  }

  if (p === '/pipeline/lista') return <PipelinePage view="list" />;
  if (p === '/pipeline' || p.startsWith('/pipeline/')) return <PipelinePage view="board" />;
  const overviewMatch = p.match(/^\/acompanhamento\/([^/]+)\/?$/);
  if (overviewMatch) return <OverviewDetailPage orderId={decodeSeg(overviewMatch[1])} />;
  if (p === '/acompanhamento') return <OverviewPage />;
  const woMatch = p.match(/^\/producao\/ordens\/([^/]+)\/?$/);
  if (woMatch) return <WorkOrderPage id={decodeSeg(woMatch[1])} />;
  if (p === '/producao/capacidade') return <CapacityPage />;
  if (p === '/producao' || p.startsWith('/producao/')) return <ProductionPage />;
  if (p === '/relatorios') return <ReportsPage />;
  if (p === '/leads' || p.startsWith('/leads/')) return <LeadsPage />;
  if (p === '/atividades/calendario') return <ActivitiesPage initialView="week" />;
  if (p === '/atividades/mes') return <ActivitiesPage initialView="month" />;
  if (p === '/atividades' || p.startsWith('/atividades/')) return <ActivitiesPage />;
  if (p === '/duplicados/empresas') return <DuplicatesPage initial="companies" />;
  if (p === '/duplicados' || p.startsWith('/duplicados/')) return <DuplicatesPage />;

  const quoteMatch = p.match(/^\/orcamentos\/([^/]+)\/?$/);
  if (quoteMatch) return <QuoteDetailPage quoteId={decodeSeg(quoteMatch[1])} />;
  if (p === '/orcamentos' || p.startsWith('/orcamentos/')) return <QuotesPage />;

  const priceMatch = p.match(/^\/tabelas-de-preco\/([^/]+)\/?$/);
  if (priceMatch) return <PriceListDetailPage listId={decodeSeg(priceMatch[1])} />;
  if (p === '/tabelas-de-preco') return <PriceListsPage />;

  const productMatch = p.match(/^\/produtos\/([^/]+)\/?$/);
  if (productMatch) return <ProductDetailPage productId={decodeSeg(productMatch[1])} />;
  if (p === '/produtos' || p.startsWith('/produtos/')) return <ProductsPage />;

  if (p === '/empresas/importar') return <CsvImportPage kind="companies" />;
  if (p === '/contatos/importar') return <CsvImportPage kind="contacts" />;

  const accountMatch = p.match(/^\/empresas\/([^/]+)\/?$/);
  if (accountMatch) return <AccountDetailPage accountId={decodeSeg(accountMatch[1])} />;
  if (p === '/empresas' || p.startsWith('/empresas/')) return <AccountsPage />;

  const contactMatch = p.match(/^\/contatos\/([^/]+)\/?$/);
  if (contactMatch) return <ContactDetailPage contactId={decodeSeg(contactMatch[1])} />;
  if (p === '/contatos' || p.startsWith('/contatos/')) return <ContactsPage />;

  if (p === '/automacoes') return <AutomacoesPage />;
  if (p === '/ajustes' || p.startsWith('/ajustes/')) return <SettingsPage />;

  if (p === '/' || p === '') return <OrdersPage />;
  return <OrdersPage />;
}

export default function SalesApp() {
  return (
    <AppShell>
      <Router />
    </AppShell>
  );
}