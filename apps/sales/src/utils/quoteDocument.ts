import { t } from '../i18n';
import { files, toast } from '@flutics/sdk';
import { formatMinor } from './formatMoney';
import { currentLocale } from '../flutics-ui';
import { formatDatePt } from './labels';

export type QuoteDocLine = { line_no: number; product_code?: string | null; product_name?: string | null; description?: string | null; qty: number; uom: string; unit_price_minor?: number; discount_bp?: number; line_total_minor?: number };
export type QuoteDocHeader = { number: string; account_name: string; contact_name?: string | null; valid_until?: string | null; currency: string; total_minor: number; notes?: string | null };

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** A self-contained page that prints on A4. Every value is escaped; the file carries no script. */
export function buildQuoteHtml(h: QuoteDocHeader, lines: QuoteDocLine[]): string {
  const rows = lines
    .map((l) => {
      const disc = l.discount_bp ? `${(l.discount_bp / 100).toLocaleString(currentLocale())}%` : '—';
      const name = [l.product_code, l.product_name ?? l.description].filter(Boolean).join(' · ');
      return `<tr><td>${l.line_no}</td><td>${esc(name)}</td><td class="n">${esc(l.qty)} ${esc(l.uom)}</td><td class="n">${esc(formatMinor(l.unit_price_minor ?? 0, h.currency))}</td><td class="n">${disc}</td><td class="n">${esc(formatMinor(l.line_total_minor ?? 0, h.currency))}</td></tr>`;
    })
    .join('');
  return `<!doctype html><html lang="${currentLocale()}"><head><meta charset="utf-8"><title>${t('Quote')} ${esc(h.number)}</title>
<style>@page{size:A4;margin:18mm}body{font:14px/1.45 system-ui,sans-serif;color:#1b1f24}h1{font-size:22px;margin:0}.muted{color:#5b6570}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{padding:8px 6px;border-bottom:1px solid #d9dee3;text-align:left}th{font-size:12px;color:#5b6570}.n{text-align:right;white-space:nowrap}.total{margin-top:16px;text-align:right;font-size:18px;font-weight:650}</style></head><body>
<h1>${t('Quote')} ${esc(h.number)}</h1>
<p><strong>${esc(h.account_name)}</strong>${h.contact_name ? `<br>A/C ${esc(h.contact_name)}` : ''}<br><span class="muted">${t('Valid until')} ${esc(formatDatePt(h.valid_until))}</span></p>
<table><thead><tr><th>#</th><th>${t('Item')}</th><th class="n">${t('Qty.')}</th><th class="n">${t('Price')}</th><th class="n">${t('Disc.')}</th><th class="n">Total</th></tr></thead><tbody>${rows}</tbody></table>
<div class="total">Total ${esc(formatMinor(h.total_minor, h.currency))}</div>
${h.notes ? `<p class="muted" style="white-space:pre-wrap">${esc(h.notes)}</p>` : ''}
</body></html>`;
}

export async function saveQuoteHtml(h: QuoteDocHeader, lines: QuoteDocLine[]) {
  try {
    await files.save(buildQuoteHtml(h, lines), { filename: `orcamento-${h.number.replace(/[^\w.-]/g, '-')}.html`, contentType: 'text/html' });
    toast(t('Quote saved. Open the file and print or save as a PDF.'));
  } catch {
    toast(t('Unable to save the quote'), 'error');
  }
}
