import { theme } from 'antd';

export type Tone = 'danger' | 'warning' | 'success' | 'info' | 'neutral' | 'primary';

type Token = ReturnType<typeof theme.useToken>['token'];

export function isDarkToken(token: Token): boolean {
  const hex = token.colorBgContainer.replace('#', '');
  if (hex.length < 6) return false;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b < 128;
}

export function toneColors(token: Token, tone: Tone): { fg: string; bg: string; solid: string } {
  const dark = isDarkToken(token);
  const a = dark ? '29' : '14';
  switch (tone) {
    case 'danger':
      return { fg: dark ? '#F87171' : '#B91C1C', bg: `${token.colorError}${a}`, solid: token.colorError };
    case 'warning':
      return { fg: dark ? '#FBBF24' : '#B45309', bg: `${token.colorWarning}${a}`, solid: token.colorWarning };
    case 'success':
      return { fg: dark ? '#34D399' : '#047857', bg: `${token.colorSuccess}${a}`, solid: token.colorSuccess };
    case 'info':
      return { fg: dark ? '#93C5FD' : '#1D4ED8', bg: dark ? '#3B82F629' : '#3B82F614', solid: '#3B82F6' };
    case 'primary':
      return { fg: dark ? '#5EEAD4' : token.colorPrimary, bg: `${token.colorPrimary}${dark ? '33' : '14'}`, solid: token.colorPrimary };
    default:
      return { fg: token.colorTextSecondary, bg: token.colorFillTertiary, solid: token.colorTextTertiary };
  }
}