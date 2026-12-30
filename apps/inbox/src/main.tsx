import './i18n';
import { useAppRoute } from '@flutics/sdk';
import { AppShell } from './layout/AppShell';
import { ConversationsPage } from './pages/ConversationsPage';
import { CannedRepliesPage } from './pages/CannedRepliesPage';
import { ConnectionsPage } from './pages/ConnectionsPage';
import { ChannelsPage } from './pages/ChannelsPage';
import { SettingsPage } from './pages/SettingsPage';

function decodeSeg(seg: string): string {
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}

function Router() {
  const { path } = useAppRoute();
  if (path.startsWith('/respostas')) return <CannedRepliesPage />;
  if (path.startsWith('/canais')) return <ChannelsPage />;
  if (path.startsWith('/conexoes')) return <ConnectionsPage />;
  if (path.startsWith('/ajustes')) return <SettingsPage />;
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
