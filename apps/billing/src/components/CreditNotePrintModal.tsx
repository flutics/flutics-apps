import { t } from '../i18n';
import { useRef } from 'react';
import { Button, Modal } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import { buildCreditNoteHtml, type CreditNoteDoc, type DocCompany } from '../utils/invoiceDocument';

type CreditLike = CreditNoteDoc & { id: string };

export function CreditNotePrintModal({ note, company, onClose }: { note: CreditLike | null; company: DocCompany; onClose: () => void }) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const doc = note
    ? {
        number: note.number,
        status: note.status,
        currency: note.currency,
        issued_on: note.issued_on,
        reason: note.reason,
        amount_minor: note.amount_minor,
        invoice_number: note.invoice_number,
        invoice_issued_at: note.invoice_issued_at,
        invoice_total_minor: note.invoice_total_minor,
        invoice_settled_minor: note.invoice_settled_minor,
        sales_order_number: note.sales_order_number,
        client_name: note.client_name,
        client_tax_id: note.client_tax_id,
        client_tax_id_type: note.client_tax_id_type,
        client_email: note.client_email,
        client_phone: note.client_phone,
      }
    : null;

  return (
    <Modal
      open={!!note}
      onCancel={onClose}
      destroyOnClose
      width="min(860px, calc(100vw - 16px))"
      title={t('credit note')}
      footer={[
        <Button key="close" onClick={onClose}>
          {t('Close')}
        </Button>,
        <Button
          key="print"
          type="primary"
          data-testid="credit-print-btn"
          icon={<PrinterOutlined />}
          onClick={() => {
            iframeRef.current?.contentWindow?.focus();
            iframeRef.current?.contentWindow?.print();
          }}
        >
          {t('Print/PDF')}
        </Button>,
      ]}
    >
      {doc ? (
        <iframe
          ref={iframeRef}
          title={t('credit note')}
          srcDoc={buildCreditNoteHtml(company, doc)}
          style={{ width: '100%', height: '70vh', border: '1px solid #d9dee3', background: '#fff' }}
        />
      ) : null}
    </Modal>
  );
}