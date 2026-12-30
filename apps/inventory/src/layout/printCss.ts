/** Injected in AppShell for window.print() on purchase draft detail. */
export function invPrintCss(rootClass = 'inv-root'): string {
  return `
.print-only { display: none; }
@media print {
  @page { size: A4; margin: 14mm; }
  .no-print, .${rootClass} aside, .${rootClass} > div > header, .${rootClass} nav[aria-label={t('Navigation')}],
  .ant-modal-root, .ant-drawer, .ant-drawer-mask, .ifx-empty, .inv-back, .ant-btn, .ant-dropdown, .ant-tabs-nav, .ant-alert { display: none !important; }
  .print-only { display: block !important; }
  body, .${rootClass}, .${rootClass} main { background: #fff !important; color: #000 !important; box-shadow: none !important; }
  .${rootClass} main { max-width: none !important; padding: 0 !important; margin: 0 !important; }
  .${rootClass} header, .${rootClass} aside { position: static !important; }
  .inv-split { display: block !important; }
  .ant-table-wrapper table { width: 100% !important; min-width: 0 !important; table-layout: auto !important; }
  .ant-table-wrapper col { width: auto !important; }
  .ant-input-number { border: 0 !important; box-shadow: none !important; }
  .ant-input-number-handler-wrap, .ant-table-tbody .anticon { display: none !important; }
  .ant-table-wrapper { overflow: visible !important; }
  .ant-table-wrapper .ant-table { overflow: visible !important; }
  .ant-table-wrapper .ant-table-content, .ant-table-wrapper .ant-table-body { overflow: visible !important; height: auto !important; max-height: none !important; }
  .ant-table-thead { display: table-header-group; }
  .ant-table-tbody > tr { break-inside: avoid; page-break-inside: avoid; }
  .ant-table-thead > tr > th, .ant-table-tbody > tr > td { border: 1px solid #ccc !important; background: #fff !important; color: #000 !important; }
}
`;
}