import type { ThemeConfig } from 'antd';
import { theme as antdTheme } from 'antd';

export const FLUTICS_ACCENTS = {
  sales: '#2563EB',
  inventory: '#0e7c66',
  billing: '#1d4ed8',
  pipeline: '#4f46e5',
  inbox: '#0e7490',
} as const;

export type FluticsAccent = keyof typeof FLUTICS_ACCENTS;

function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function primaryTint(hex: string, alpha: number): string {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Flutics v1 shared Ant Design theme — spacing, radius, type ramp; per-app accent. */
export function buildFluticsTheme(mode: 'light' | 'dark', accent: FluticsAccent = 'sales'): ThemeConfig {
  const dark = mode === 'dark';
  const primary = FLUTICS_ACCENTS[accent];
  return {
    algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: primary,
      colorInfo: primary,
      colorSuccess: '#059669',
      colorWarning: '#D97706',
      colorError: '#DC2626',
      colorLink: primary,
      borderRadius: 8,
      borderRadiusLG: 12,
      borderRadiusSM: 6,
      fontFamily:
        "'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
      fontSize: 14,
      fontSizeHeading2: 24,
      fontSizeHeading3: 20,
      fontSizeHeading4: 18,
      fontSizeHeading5: 16,
      lineHeight: 1.5,
      colorBgLayout: dark ? '#0B0D12' : '#F3F4F6',
      colorBgContainer: dark ? '#141820' : '#FFFFFF',
      colorBgElevated: dark ? '#1A1F2B' : '#FFFFFF',
      colorBorder: dark ? '#2A3140' : '#E5E7EB',
      colorBorderSecondary: dark ? '#232A38' : '#EEF0F3',
      colorText: dark ? '#F3F4F6' : '#111827',
      colorTextSecondary: dark ? '#9CA3AF' : '#6B7280',
      colorTextTertiary: dark ? '#6B7280' : '#9CA3AF',
      controlHeight: 36,
      controlHeightLG: 40,
      padding: 16,
      paddingMD: 16,
      paddingLG: 24,
      paddingXL: 32,
      margin: 16,
      marginMD: 16,
      marginLG: 24,
      marginXL: 32,
      boxShadow: dark ? '0 1px 0 rgba(255,255,255,0.04)' : '0 1px 2px rgba(17,24,39,0.06)',
      boxShadowSecondary: dark ? '0 8px 24px rgba(0,0,0,0.45)' : '0 8px 24px rgba(17,24,39,0.08)',
    },
    components: {
      Layout: {
        bodyBg: dark ? '#0B0D12' : '#F3F4F6',
        headerBg: dark ? '#141820' : '#FFFFFF',
        siderBg: dark ? '#141820' : '#FFFFFF',
      },
      Menu: {
        itemHeight: 40,
        itemMarginInline: 8,
        itemBorderRadius: 8,
        itemSelectedColor: primary,
        itemSelectedBg: dark ? primaryTint(primary, 0.18) : primaryTint(primary, 0.08),
        itemHoverBg: dark ? 'rgba(255,255,255,0.04)' : '#F9FAFB',
        iconSize: 16,
      },
      Table: {
        headerBg: dark ? '#1A1F2B' : '#F9FAFB',
        headerColor: dark ? '#9CA3AF' : '#6B7280',
        headerSplitColor: dark ? '#2A3140' : '#E5E7EB',
        rowHoverBg: dark ? primaryTint(primary, 0.08) : primaryTint(primary, 0.06),
        cellPaddingBlock: 14,
        cellPaddingBlockMD: 12,
        cellPaddingInline: 16,
        borderColor: dark ? '#2A3140' : '#F0F1F3',
        stickyScrollBarBg: 'transparent',
        fontWeightStrong: 600,
      },
      Card: {
        paddingLG: 20,
        borderRadiusLG: 12,
        colorBorderSecondary: dark ? '#2A3140' : '#EEF0F3',
      },
      Button: {
        borderRadius: 8,
        fontWeight: 500,
      },
      Input: {
        borderRadius: 10,
        controlHeight: 38,
      },
      Select: {
        borderRadius: 8,
        controlHeight: 36,
      },
      Tag: {
        borderRadiusSM: 6,
        defaultBg: dark ? '#1F2937' : '#F3F4F6',
      },
      Modal: {
        borderRadiusLG: 12,
        paddingContentHorizontalLG: 24,
      },
      Statistic: {
        titleFontSize: 12,
        contentFontSize: 22,
      },
      Typography: {
        titleMarginBottom: 12,
      },
    },
  };
}

export const fluticsSpace = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const fluticsRadius = {
  sm: 6,
  md: 8,
  lg: 12,
  pill: 999,
} as const;

export const fluticsType = {
  caption: 12,
  body: 14,
  bodyStrong: 14,
  titleSm: 16,
  title: 18,
  titleLg: 20,
  display: 24,
} as const;