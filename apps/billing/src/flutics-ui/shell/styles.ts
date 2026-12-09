import { theme } from 'antd';
import { isDarkToken } from '../tone';

type Token = ReturnType<typeof theme.useToken>['token'];

/** Global polish for Flutics app shells (hover, focus, antd table overrides). */
export function fluticsShellCss(t: Token, rootClass = 'inv-root'): string {
  const dark = isDarkToken(t);
  return `
/* The host pads #root for plain apps; these bring their own full-bleed shell. */
#root:has(.${rootClass}) { padding: 0; }
.${rootClass} *, .${rootClass} *::before, .${rootClass} *::after { box-sizing: border-box; }
.${rootClass} { color: ${t.colorText}; -webkit-font-smoothing: antialiased; }
.${rootClass} a { text-decoration: none; }
.${rootClass} :focus-visible { outline: 2px solid ${t.colorPrimary}; outline-offset: 2px; border-radius: 6px; }
.${rootClass} .inv-nav:hover:not(.inv-nav-active) { background: ${t.colorFillTertiary}; }
.${rootClass} .inv-back:hover { color: ${t.colorPrimary} !important; }
.${rootClass} .inv-searchbtn:hover { border-color: ${t.colorPrimary} !important; }
.${rootClass} .inv-tile-click { transition: border-color .15s, transform .15s; }
.${rootClass} .inv-tile-click:hover { border-color: ${t.colorPrimary}99 !important; }
.inv-rowcard { transition: background .12s, border-color .12s; }
.inv-rowcard:hover { background: ${t.colorFillQuaternary}; }
.ifx-view { display: inline-block; white-space: nowrap; text-align: inherit; max-width: 100%; font: inherit; color: inherit; background: none; border: 1px dashed transparent; border-radius: 6px; padding: 0 6px; margin: 0 -7px; cursor: text; }
.ifx-view:hover, .ifx-view:focus-visible { background: ${t.colorFillTertiary}; border-color: ${t.colorBorder}; }
.ifx-view[data-saving] { opacity: .6; }
.ifx-empty { color: ${t.colorTextQuaternary}; }
.inv-kbd { font: 500 11px/18px ui-monospace, Menlo, monospace; padding: 0 6px; border-radius: 5px; border: 1px solid ${t.colorBorder}; background: ${t.colorFillQuaternary}; color: ${t.colorTextSecondary}; }
.${rootClass} .ant-table-wrapper .ant-table { background: transparent; }
.${rootClass} .ant-table-wrapper .ant-table-thead > tr > th { font-size: 12px; font-weight: 500; color: ${t.colorTextTertiary}; background: ${dark ? '#171c26' : '#FAFAFB'}; }
.${rootClass} .ant-table-wrapper .ant-table-thead > tr > th::before { display: none; }
.${rootClass} .ant-table-wrapper .ant-table-tbody > tr:last-child > td { border-bottom: 0; }
.${rootClass} .inv-clickrows .ant-table-tbody > tr { cursor: pointer; }
.${rootClass} .ant-table-wrapper .ant-table-pagination { padding: 0 16px; }
.${rootClass} .ant-segmented { background: ${t.colorFillTertiary}; }
.${rootClass} .ant-tabs-nav { margin-bottom: 16px; }
`;
}

export const fluticsPageMainStyle = (mobile: boolean) => ({
  width: '100%',
  maxWidth: 1320,
  margin: '0 auto',
  boxSizing: 'border-box' as const,
  padding: mobile ? '18px 14px 96px' : '28px 32px 48px',
});