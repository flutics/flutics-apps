import type { GlobalToken } from 'antd/es/theme/interface';

/** Billing-only layout helpers (tables/codes on narrow viewports). */
export function billingLayoutCss(t: GlobalToken): string {
  return `
.billing-root main { min-width: 0; }
.billing-root .ant-table-wrapper { overflow-x: auto; max-width: 100%; }
.billing-root .billing-hscroll { overflow-x: auto; max-width: 100%; -webkit-overflow-scrolling: touch; }
.billing-root .billing-break,
.billing-root .billing-break .ant-typography { overflow-wrap: anywhere; word-break: break-word; max-width: 100%; }
.billing-root button.ifx-view { white-space: normal; text-align: left; max-width: 100%; display: block; width: 100%; box-sizing: border-box; }
.billing-root .ant-table-wrapper .ant-table-thead > tr > th { color: ${t.colorTextSecondary}; }
`;
}