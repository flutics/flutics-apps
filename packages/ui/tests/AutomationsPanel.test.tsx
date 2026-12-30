// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import { AutomationsPanel, friendlyEventType } from '../src/components/AutomationsPanel';

const own = vi.hoisted(() => vi.fn());
const deliveries = vi.hoisted(() => vi.fn());
const FluticsError = vi.hoisted(() =>
  class extends Error {
    status: number;
    constructor(message: string, status: number) {
      super(message);
      this.status = status;
    }
  },
);

vi.mock('@flutics/sdk', () => ({ events: { own, deliveries }, FluticsError, getLocale: () => 'pt-BR', formatDate: (v: string) => new Date(v).toLocaleDateString('pt-BR') }));

window.matchMedia ??= ((q: string) => ({
  matches: false,
  media: q,
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {},
})) as never;

function renderPanel() {
  return render(
    <ConfigProvider>
      <AutomationsPanel />
    </ConfigProvider>,
  );
}

afterEach(() => {
  cleanup();
  own.mockReset();
  deliveries.mockReset();
});

describe('friendlyEventType', () => {
  it('humanizes known event types', () => {
    expect(friendlyEventType('sales.order_confirmed.v1')).toBe('Pedido confirmado');
  });
});

describe('AutomationsPanel', () => {
  it('renders subscription and delivery rows', async () => {
    own.mockResolvedValue({
      subscriptions: [
        {
          id: 's1',
          app: 'inventory',
          event_type: 'sales.order_confirmed.v1',
          action: 'reserve_v1',
          enabled: true,
          active: true,
          done: 3,
          pending: 1,
          retrying: 0,
          dead: 0,
          parked: 0,
          oldest_pending_seconds: 0,
          last_run_at: '2026-01-02T12:00:00Z',
          last_status: 'done',
        },
      ],
    });
    deliveries.mockResolvedValue({
      deliveries: [
        {
          id: 'd1',
          event_id: 'e1',
          event_type: 'sales.order_confirmed.v1',
          subject: 'ord-1',
          correlation_id: 'c1',
          subscription_id: 's1',
          app: 'inventory',
          action: 'reserve_v1',
          status: 'done',
          attempts: 1,
          deduplicated: false,
          last_error: null,
          next_attempt_at: '2026-01-02T12:00:00Z',
          created_at: '2026-01-02T12:00:00Z',
          updated_at: '2026-01-02T12:01:00Z',
        },
      ],
      published: [{ type: 'inventory.order_reserved.v1', subject: 'x', correlation_id: 'y', created_at: '2026-01-02T11:00:00Z' }],
    });
    renderPanel();
    await waitFor(() => expect(screen.getAllByText('Pedido confirmado').length).toBeGreaterThanOrEqual(1));
    expect(screen.getAllByText('reserve_v1').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/3 concluídas/)).toBeTruthy();
    expect(screen.getByText('Concluída')).toBeTruthy();
    expect(screen.getByText('Pedido reservado')).toBeTruthy();
  });

  it('shows empty state when nothing is configured', async () => {
    own.mockResolvedValue({ subscriptions: [] });
    deliveries.mockResolvedValue({ deliveries: [], published: [] });
    renderPanel();
    await waitFor(() => expect(screen.getByText(/Nenhuma automação configurada/)).toBeTruthy());
  });

  it('shows error state on failure', async () => {
    own.mockRejectedValue(new FluticsError('denied', 403));
    deliveries.mockResolvedValue({ deliveries: [], published: [] });
    renderPanel();
    await waitFor(() => expect(screen.getByText('Sem permissão')).toBeTruthy());
  });

  it('explains quota-deferred deliveries in Portuguese', async () => {
    own.mockResolvedValue({ subscriptions: [] });
    deliveries.mockResolvedValue({
      deliveries: [
        {
          id: 'd2',
          event_id: 'e2',
          event_type: 'billing.order_payment_changed.v1',
          subject: 'o',
          correlation_id: 'c',
          subscription_id: 's',
          app: 'billing',
          action: 'sync_v1',
          status: 'retrying',
          attempts: 1,
          deduplicated: false,
          last_error: 'deferred: workspace deliveries_per_minute quota exceeded',
          next_attempt_at: '2026-01-02T12:05:00Z',
          created_at: '2026-01-02T12:04:00Z',
          updated_at: '2026-01-02T12:04:30Z',
        },
      ],
      published: [],
    });
    renderPanel();
    await waitFor(() =>
      expect(
        screen.getByText(
          'Adiada: limite de entregas por minuto do espaço de trabalho; tenta de novo no próximo minuto',
        ),
      ).toBeTruthy(),
    );
    expect(screen.getByText('Tentando de novo')).toBeTruthy();
  });
});