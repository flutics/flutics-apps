// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { InlineField } from '../src/InlineField';

const toast = vi.hoisted(() => vi.fn());
vi.mock('@flutics/sdk', () => ({ toast, action: vi.fn(), query: vi.fn(), getShellOrigin: () => '', recordHref: vi.fn(), shellHref: () => '/', config: { app: 'x' }, getLocale: () => 'pt-BR', formatDate: (v: string, o?: Intl.DateTimeFormatOptions) => new Date(v).toLocaleDateString('pt-BR', o), formatNumber: (v: number, o?: Intl.NumberFormatOptions) => new Intl.NumberFormat('pt-BR', o).format(v), formatCurrency: (v: number, c: string) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: c }).format(v) }));

afterEach(() => {
  cleanup();
  toast.mockReset();
});

const open = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }));

describe('InlineField', () => {
  it('saves a text edit on Enter and shows it before the parent refetches', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<InlineField kind="text" label="Nome" value="Antigo" onSave={onSave} />);
    open(/Nome/);
    const input = screen.getByLabelText('Nome');
    fireEvent.change(input, { target: { value: '  Novo ' } });
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });
    expect(onSave).toHaveBeenCalledWith('Novo');
    expect(screen.getByRole('button', { name: /Novo/ })).toBeTruthy();
  });

  it('cancels on Escape without saving', () => {
    const onSave = vi.fn();
    render(<InlineField kind="text" label="Nome" value="Antigo" onSave={onSave} />);
    open(/Nome/);
    const input = screen.getByLabelText('Nome');
    fireEvent.change(input, { target: { value: 'Outro' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Antigo/ })).toBeTruthy();
  });

  it('saves on blur and does not save an unchanged value', () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<InlineField kind="text" label="Nome" value="A" onSave={onSave} />);
    open(/Nome/);
    fireEvent.blur(screen.getByLabelText('Nome'));
    expect(onSave).not.toHaveBeenCalled();
    open(/Nome/);
    const input = screen.getByLabelText('Nome');
    fireEvent.change(input, { target: { value: 'B' } });
    fireEvent.blur(input);
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('rolls back and toasts when the save fails', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('Sem permissão'));
    render(<InlineField kind="text" label="Nome" value="Antigo" onSave={onSave} />);
    open(/Nome/);
    const input = screen.getByLabelText('Nome');
    fireEvent.change(input, { target: { value: 'Novo' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Sem permissão', 'error'));
    expect(screen.getByRole('button', { name: /Antigo/ })).toBeTruthy();
  });

  it('formats money from minor units and saves minor units', () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<InlineField kind="money" label="Preço" value={1250} onSave={onSave} />);
    expect(screen.getByRole('button', { name: /R\$\s?12,50/ })).toBeTruthy();
    open(/Preço/);
    const input = screen.getByLabelText('Preço');
    fireEvent.change(input, { target: { value: '13,5' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSave).toHaveBeenCalledWith(1350);
  });

  it('clears an optional number to null but keeps a required one', () => {
    const optional = vi.fn().mockResolvedValue(undefined);
    const required = vi.fn();
    render(
      <>
        <InlineField kind="number" label="Opcional" value={3} onSave={optional} />
        <InlineField kind="number" label="Obrigatório" value={3} required onSave={required} />
      </>,
    );
    for (const [name, fn] of [[/Opcional/, optional], [/Obrigatório/, required]] as const) {
      open(name);
      const input = screen.getByRole('spinbutton');
      fireEvent.change(input, { target: { value: '' } });
      fireEvent.keyDown(input, { key: 'Enter' });
      expect(fn).toHaveBeenCalledTimes(fn === optional ? 1 : 0);
    }
    expect(optional).toHaveBeenCalledWith(null);
  });

  it('renders plain text without an editor when read-only', () => {
    render(<InlineField kind="money" label="Preço" value={500} readOnly onSave={vi.fn()} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText(/5,00/)).toBeTruthy();
  });

  it('toggles a boolean in one click', () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<InlineField kind="boolean" label="Ativo" value={false} onSave={onSave} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Ativo' }));
    expect(onSave).toHaveBeenCalledWith(true);
  });

  it('saves every boolean toggle, not just the first', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<InlineField kind="boolean" label="Ativo" value={false} onSave={onSave} />);
    const sw = screen.getByRole('switch', { name: 'Ativo' });
    fireEvent.click(sw);
    await waitFor(() => expect(sw.getAttribute('aria-checked')).toBe('true'));
    fireEvent.click(sw);
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(onSave).toHaveBeenLastCalledWith(false);
  });
});
