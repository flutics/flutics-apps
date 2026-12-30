import './i18n';
import { AppShell } from './layout/AppShell';
import { useAppRoute } from '@flutics/sdk';
import { ReceivablesPage } from './pages/ReceivablesPage';
import { DunningPage } from './pages/DunningPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { InvoiceDetailPage } from './pages/InvoiceDetailPage';
import { ClientsPage } from './pages/ClientsPage';
import { ClientDetailPage } from './pages/ClientDetailPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { ImportPage } from './pages/ImportPage';
import { InvoiceFromOrderPage } from './pages/InvoiceFromOrderPage';
import { PayablesPage } from './pages/PayablesPage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { CashFlowPage } from './pages/CashFlowPage';
import { IncomeStatementPage } from './pages/IncomeStatementPage';
import { CreditNotesPage } from './pages/CreditNotesPage';
import { RecurringPage } from './pages/RecurringPage';
import { SettingsPage } from './pages/SettingsPage';
import { AutomacoesPage } from './pages/AutomacoesPage';
import { BankReconciliationPage } from './pages/BankReconciliationPage';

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

  const invMatch = p.match(/^\/faturas\/([^/]+)\/?$/);
  if (invMatch) return <InvoiceDetailPage invoiceId={decodeSeg(invMatch[1])} />;

  const clientMatch = p.match(/^\/clientes\/([^/]+)\/?$/);
  if (clientMatch) return <ClientDetailPage clientId={decodeSeg(clientMatch[1])} />;

  const orderBillMatch = p.match(/^\/pedidos\/([^/]+)\/faturar\/?$/);
  if (orderBillMatch) return <InvoiceFromOrderPage orderId={decodeSeg(orderBillMatch[1])} />;

  if (p === '/faturas' || p.startsWith('/faturas/')) return <InvoicesPage />;
  if (p === '/recorrentes') return <RecurringPage />;
  if (p === '/clientes' || p.startsWith('/clientes/')) return <ClientsPage />;
  if (p === '/cobranca') return <DunningPage />;
  if (p === '/pagar') return <PayablesPage />;
  if (p === '/aprovacoes') return <ApprovalsPage />;
  if (p === '/caixa') return <CashFlowPage />;
  if (p === '/resultado') return <IncomeStatementPage />;
  if (p === '/creditos') return <CreditNotesPage />;
  if (p === '/pagamentos') return <PaymentsPage />;
  if (p === '/conciliacao') return <BankReconciliationPage />;
  if (p === '/importar' || p.startsWith('/importar/')) return <ImportPage />;
  if (p === '/automacoes') return <AutomacoesPage />;
  if (p === '/ajustes') return <SettingsPage />;

  if (p === '/' || p === '') return <ReceivablesPage />;
  return <ReceivablesPage />;
}

export default function BillingApp() {
  return (
    <AppShell>
      <Router />
    </AppShell>
  );
}