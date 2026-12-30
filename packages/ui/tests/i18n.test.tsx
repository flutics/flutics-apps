import { describe, expect, it, vi } from 'vitest';

let locale: 'en' | 'pt-BR' = 'en';
vi.mock('@flutics/sdk', () => ({
  getLocale: () => locale,
}));

import { localizedList, setupAppI18n } from '../src/i18n';

describe('localized helpers', () => {
  it('follow locale changes without being rebuilt', () => {
    setupAppI18n({ Hello: 'Hello' }, { Hello: 'Olá' });
    const options = localizedList([{ value: 'a', label: 'Hello' }]);
    locale = 'en';
    expect(options[0].label).toBe('Hello');
    locale = 'pt-BR';
    expect(options[0].label).toBe('Olá');
    locale = 'en';
  });
});
