import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';
import { campaignApi, costPerLead, funnel, toFlights, weeklyLeads, type CampaignRow, type PerfRow } from './model';

const row = (p: Partial<CampaignRow>): CampaignRow => ({
  id: 'c1', title: 'Aurora', stage: 'no_ar', owner: null, owner_name: null, due_date: null, amount_minor: '1000', flag: 'normal', custom: null,
  channel: 'instagram', start_date: '2026-12-01', end_date: '2026-12-31', spent_minor: '250', leads: 3, ...p,
});
const perf = (p: Partial<PerfRow>): PerfRow => ({ channel: 'google', spend_minor: 100, impressions: 1000, clicks: 50, leads: 5, orders: 1, cost_per_lead_minor: '20', ...p });

describe('campaign mapping', () => {
  it('computes the share of budget spent and reads bigint strings', () => {
    expect(campaignApi.toItem(row({})).progress).toBe(25);
    expect(campaignApi.toItem(row({ amount_minor: 0 })).progress).toBe(0);
  });

  it('turns dates into day offsets from today', () => {
    const [f] = toFlights([row({})], dayjs('2026-12-06'));
    expect([f.start, f.end]).toEqual([-5, 25]);
  });

  it('skips campaigns with no period', () => {
    expect(toFlights([row({ start_date: null })])).toEqual([]);
  });
});

describe('channel analytics', () => {
  it('groups weekly leads by channel and keeps weeks in order', () => {
    const w = weeklyLeads([
      { week: '2026-11-30', channel: 'google', leads: '4' }, { week: '2026-11-23', channel: 'instagram', leads: 2 }, { week: '2026-11-30', channel: 'instagram', leads: 1 },
    ]);
    expect(w.total).toEqual([2, 5]);
    expect(w.byChannel.map((c) => [c.key, c.data])).toEqual([['instagram', [2, 1]], ['google', [0, 4]]]);
  });

  it('orders cost per lead cheapest first and drops channels with no leads', () => {
    const rows = [perf({ channel: 'google', cost_per_lead_minor: '700' }), perf({ channel: 'email', cost_per_lead_minor: '200' }), perf({ channel: 'feira', cost_per_lead_minor: null })];
    expect(costPerLead(rows).map((r) => r.label)).toEqual(['E-mail', 'Google Ads']);
  });

  it('builds the funnel from the totals', () => {
    expect(funnel([perf({}), perf({ channel: 'email' })]).map((s) => s.value)).toEqual([2000, 100, 10, 2]);
  });
});
