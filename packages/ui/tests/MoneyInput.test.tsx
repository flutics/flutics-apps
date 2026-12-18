// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MoneyInput } from '../src/forms';

vi.mock('@flutics/sdk', () => ({ action: vi.fn(), query: vi.fn(), getShellOrigin: () => '', recordHref: vi.fn(), shellHref: () => '/', config: { app: 'x' }, toast: vi.fn() }));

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
});