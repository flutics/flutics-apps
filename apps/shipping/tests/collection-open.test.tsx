// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Collection, type Config, type Noun } from '../src/kit/workspace';
import type { Board } from '../src/kit/backend';

vi.mock('@flutics/sdk', () => ({
  getLocale: () => 'pt-BR',
  useLocale: () => 'pt-BR',
  Link: ({ children, ...props }: { children: React.ReactNode; to: string }) => <a href={props.to}>{children}</a>,
  navigateApp: () => {},
  useQuery: () => ({ rows: [], loading: false }),
}));

const stages = [{ key: 'open', label: 'Aberto', color: '#2563eb' }];
const config: Config = { widgets: {}, density: 'comfortable', stages, fields: [] };
const noun: Noun = { one: 'remessa', many: 'remessas', add: 'Nova remessa', gender: 'f' };

function store(items: Board['items']): Board {
  return {
    api: {},
    items,
    people: [],
    loading: false,
    error: null,
    refetch: () => {},
    move: () => {},
    add: () => {},
    patch: () => {},
  };
}

afterEach(cleanup);
window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;

describe('Collection initialOpen', () => {
  it('opens the drawer for a new initialOpen when the prop changes', () => {
    const items = [
      { id: 'ship-a', title: 'Remessa Alpha', stage: 'open' },
      { id: 'ship-b', title: 'Remessa Beta', stage: 'open' },
    ];
    const { rerender } = render(
      <Collection store={store(items)} config={config} noun={noun} phone={false} initialOpen="ship-a" />,
    );
    expect(screen.getByRole('dialog').textContent).toContain('Remessa Alpha');
    rerender(<Collection store={store(items)} config={config} noun={noun} phone={false} initialOpen="ship-b" />);
    expect(screen.getByRole('dialog').textContent).toContain('Remessa Beta');
    rerender(<Collection store={store(items)} config={config} noun={noun} phone={false} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});