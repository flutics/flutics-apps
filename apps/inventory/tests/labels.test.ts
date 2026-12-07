import { describe, expect, it } from 'vitest';
import { ALERT_EVENT_KIND, friendlyError, relativeTime } from '../src/utils/labels';

describe('labels', () => {
  it('translates trigger errors to pt-BR', () => {
    expect(friendlyError(new Error('insufficient stock'))).toBe('Saldo insuficiente no local de saída.');
    expect(friendlyError(new Error('to_location required'))).toBe('Informe o local de entrada.');
    expect(friendlyError(new Error('stock reserved'))).toBe('Saldo reservado para pedidos: libere a reserva antes de dar baixa ou transferir.');
    expect(friendlyError(new Error('same location'))).toBe('Escolha locais de saída e de entrada diferentes.');
    expect(friendlyError(new Error('reason required'))).toBe('Informe o motivo do ajuste ou da contagem.');
    expect(friendlyError(new Error('Minuta já enviada'))).toBe('Minuta já enviada');
  });

  it('translates a row-level security refusal', () => {
    expect(friendlyError(new Error('not permitted by row-level security on replenishment_runs'))).toBe('Você não tem permissão para esta ação.');
  });

  it('covers every stock_alert_events.kind', () => {
    for (const k of ['opened', 'retriggered', 'escalated', 'draft_line_added', 'acknowledged', 'resolved']) {
      expect(ALERT_EVENT_KIND[k]).toBeDefined();
    }
  });

  it('formats relative time in pt-BR', () => {
    const now = Date.parse('2026-11-25T12:00:00Z');
    expect(relativeTime('2026-11-25T11:59:50Z', now)).toBe('agora');
    expect(relativeTime('2026-11-25T10:00:00Z', now)).toBe('há 2 horas');
    expect(relativeTime(null, now)).toBe('—');
  });
});
