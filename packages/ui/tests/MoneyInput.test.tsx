// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MoneyInput } from '../src/forms';

vi.mock('@flutics/sdk', () => ({ action: vi.fn(), query: vi.fn(), getShellOrigin: () => '', recordHref: vi.fn(), shellHref: () => '/', config: { app: 'x' }, toast: vi.fn(), getLocale: () => 'pt-BR', formatDate: (v: string) => v, formatNumber: (v: number) => String(v), formatCurrency: (v: number) => String(v) }));

afterEach(cleanup);

describe('MoneyInput', () => {
  it('formats minor units and parses typed amounts', () => {
    const onChange = vi.fn();
    const { rerender } = render(<MoneyInput aria-label="Valor" value={2312000} onChange={onChange} />);
    expect((screen.getByLabelText('Valor') as HTMLInputElement).value).toBe('23.120,00');

    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '13,5' } });
    expect(onChange).toHaveBeenCalledWith(1350);

    rerender(<MoneyInput aria-label="Valor" value={null} onChange={onChange} />);
    expect((screen.getByLabelText('Valor') as HTMLInputElement).value).toBe('');
  });

  it('keeps in-progress text when the parent re-renders', () => {
    const { rerender } = render(<MoneyInput aria-label="Valor" value={2312000} onChange={vi.fn()} />);
    const input = screen.getByLabelText('Valor') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '13,' } });
    rerender(<MoneyInput aria-label="Valor" value={2312000} onChange={vi.fn()} />);
    expect(input.value).toBe('13,');
  });

  it('edits zero-decimal currencies without losing digits', () => {
    const onChange = vi.fn();
    render(<MoneyInput aria-label="Valor" currency="JPY" value={1234} onChange={onChange} />);
    const input = screen.getByLabelText('Valor') as HTMLInputElement;
    expect(input.value).toBe('1.234');
    fireEvent.change(input, { target: { value: '1.23' } });
    expect(onChange).toHaveBeenLastCalledWith(123);
  });
});
