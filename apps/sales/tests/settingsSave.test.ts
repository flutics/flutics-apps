import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { SettingsPage } from '../src/pages/SettingsPage';

const sdk = vi.hoisted(() => ({ toast: vi.fn(), submit: undefined as undefined | ((v: object) => unknown) }));

vi.mock('@flutics/sdk', async () => {
  const denied = () => Promise.reject(Object.assign(new Error('not permitted by row-level security on settings'), { status: 403 }));
  return {
    getLocale: () => 'pt-BR',
    useLocale: () => 'pt-BR',
    action: denied,
    useAction: () => ({ run: denied, loading: false }),
    useQuery: () => ({ rows: [{ quote_validity_days: 30 }], loading: false, refetch: vi.fn() }),
    toast: sdk.toast,
  };
});

// Server rendering cannot submit a form, so keep the page's onFinish.
vi.mock('antd', async (original) => {
  const Form = Object.assign(
    (props: { onFinish: (v: object) => unknown; children: ReactNode }) => {
      sdk.submit = props.onFinish;
      return null;
    },
    { Item: () => null, useForm: () => [{}], useWatch: () => undefined },
  );
  return { ...(await original<typeof import('antd')>()), Form };
});

describe('settings save', () => {
  it('tells the user when saving is not permitted', async () => {
    vi.stubGlobal('window', Object.assign(new EventTarget(), { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }));
    renderToStaticMarkup(createElement(SettingsPage));
    await sdk.submit!({ quote_validity_days: 10 });
    expect(sdk.toast.mock.calls).toEqual([['Você não tem permissão para fazer isso.', 'error']]);
  });
});
