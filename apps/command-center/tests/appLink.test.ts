import { describe, expect, it, vi } from 'vitest';

vi.mock('@flutics/sdk', () => ({
  shellHref: (path = '/') => `https://demo.flutics.test/shell/apps/command-center${path === '/' ? '' : path}`,
}));

import { appHref, subsystemToAppSlug } from '../src/appLink';

describe('subsystemToAppSlug', () => {
  it('maps purchasing and hr', () => {
    expect(subsystemToAppSlug('purchasing')).toBe('inventory');
    expect(subsystemToAppSlug('hr')).toBe('people');
    expect(subsystemToAppSlug('sales')).toBe('sales');
  });
});

describe('appHref', () => {
  it('replaces the command-center segment in shell hrefs', () => {
    expect(appHref('sales')).toBe('https://demo.flutics.test/shell/apps/sales');
    expect(appHref('billing', '/faturas')).toBe('https://demo.flutics.test/shell/apps/billing/faturas');
  });
});