import { t } from '../i18n';
import { useMemo, useState } from 'react';
import { Button, Popconfirm, Segmented, Select, Table, Tag, theme, Upload } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import { action, toast, useQuery } from '@flutics/sdk';
import { FormDrawer, friendlyError, useBreakpoint, notifyChanged, queryFallback, useRefetchOnChange, localized } from '../flutics-ui';
import { EmptyState, PageHeader, Panel, Pill, tabular, toneColors } from '../components/ui';
import { MetricStrip } from '../components/MetricStrip';
import { eligibleTargets, suggestMatches, type MatchTarget } from '../domain/bankMatch';
import { decodeBankFile, parseBankStatement, type ParsedLine } from '../utils/bankStatement';
import { formatMinor } from '../utils/formatMoney';
import { formatDatePt } from '../utils/labels';

type BankTx = {
  id: string;
  dedupe_key: string;
  fitid?: string | null;
  transaction_date: string;
  description: string | null;
  amount_minor: number;
  currency: string;
  status: 'pending' | 'reconciled' | 'ignored';
  matched_type?: 'invoice' | 'supplier_bill' | null;
  matched_id?: string | null;
  payment_id?: string | null;
  reconciled_at?: string | null;
};

type Filter = 'pending' | 'reconciled' | 'ignored' | 'all';

const STATUS_LABEL: Record<BankTx['status'], string> = localized({
  pending: 'Pending',
  reconciled: 'Reconciled',
  ignored: 'Ignored',
});

const STATUS_TONE: Record<BankTx['status'], 'warning' | 'success' | 'neutral'> = {
  pending: 'warning',
  reconciled: 'success',
  ignored: 'neutral',
};

export function BankReconciliationPage() {
  const { token } = theme.useToken();
  const result = useQuery<BankTx>('bank_transactions_list', { limit: 1000 });
  const targetsQ = useQuery<MatchTarget>('bank_match_targets');
  useRefetchOnChange(result, targetsQ);

  const mobile = useBreakpoint(767);
  const [filter, setFilter] = useState<Filter>('pending');
  const [importOpen, setImportOpen] = useState(false);
  const [parsed, setParsed] = useState<ParsedLine[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [reconciling, setReconciling] = useState<string | null>(null);
  const [altConfirm, setAltConfirm] = useState<{ lineId: string; targetId: string; kind: 'invoice' | 'supplier_bill'; label: string } | null>(null);

  const rows = useMemo(
    () =>
      result.rows.map((r) => ({
        ...r,
        amount_minor: Number(r.amount_minor),
        transaction_date: String(r.transaction_date).slice(0, 10),
        description: r.description ?? '',
      })),
    [result.rows],
  );

  const existingKeys = useMemo(() => new Set(rows.map((r) => r.dedupe_key)), [rows]);
  const targets = useMemo(
    () =>
      targetsQ.rows.map((t) => ({
        ...t,
        open_minor: Number(t.open_minor),
        due_date: String(t.due_date).slice(0, 10),
      })),
    [targetsQ.rows],
  );

  const targetById = useMemo(() => new Map(targets.map((t) => [t.id, t])), [targets]);

  const counts = useMemo(
    () => ({
      pending: rows.filter((r) => r.status === 'pending').length,
      reconciled: rows.filter((r) => r.status === 'reconciled').length,
      ignored: rows.filter((r) => r.status === 'ignored').length,
    }),
    [rows],
  );

  const visible = useMemo(() => {
    if (filter === 'all') return rows;
    return rows.filter((r) => r.status === filter);
  }, [rows, filter]);

  const onFile = async (file: File) => {
    const buf = await file.arrayBuffer();
    const text = decodeBankFile(buf);
    const { lines, errors } = parseBankStatement(text, file.name);
    setParsed(lines);
    setParseErrors(errors);
    return false;
  };

  const newLines = useMemo(() => parsed.filter((l) => !existingKeys.has(l.dedupe_key)), [parsed, existingKeys]);
  const skippedCount = parsed.length - newLines.length;

  const doImport = async () => {
    if (newLines.length === 0) return false;
    let imported = 0;
    for (let i = 0; i < newLines.length; i += 500) {
      const chunk = newLines.slice(i, i + 500).map((l) => ({
        dedupe_key: l.dedupe_key,
        fitid: l.fitid ?? '',
        date: l.date,
        description: l.description,
        amount_minor: l.amount_minor,
        currency: l.currency,
      }));
      await action('import_bank_lines', { lines: JSON.stringify(chunk) });
      imported += chunk.length;
    }
    toast(t('{{imported}} imported, {{skipped}} skipped because they already exist', { imported, skipped: skippedCount }));
    setParsed([]);
    setParseErrors([]);
    notifyChanged();
    return true;
  };

  const reconcile = async (lineId: string, type: 'invoice' | 'supplier_bill', targetId: string) => {
    if (reconciling) return;
    setReconciling(lineId);
    try {
      await action('reconcile_bank_transaction', { id: lineId, type, target_id: targetId });
      toast(t('Reconciled launch'));
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setReconciling(null);
      notifyChanged();
    }
  };

  const setIgnored = async (id: string, restore: boolean) => {
    if (reconciling) return;
    setReconciling(id);
    try {
      await action(restore ? 'restore_bank_transaction' : 'ignore_bank_transaction', { id });
      toast(restore ? t('Release restored') : t('Launch ignored'));
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setReconciling(null);
      notifyChanged();
    }
  };

  const amountStyle = (minor: number) => ({
    ...tabular,
    color: minor > 0 ? toneColors(token, 'success').fg : toneColors(token, 'danger').fg,
  });

  const matchCell = (r: BankTx) => {
                  if (r.status === 'reconciled' && r.matched_id) {
                    const target = targetById.get(r.matched_id);
                    const kind = r.matched_type === 'supplier_bill' ? t('Account') : t('Invoice');
                    return (
                      <span style={{ fontSize: 13 }}>
                        {target ? `${kind}: ${target.label} · ${target.counterparty}` : `${kind} ${t('reconciled')}`}
                      </span>
                    );
                  }
                  if (r.status === 'ignored') {
                    return (
                      <Button size="small" disabled={reconciling === r.id} onClick={() => setIgnored(r.id, true)}>
                        {t('Restore')}
                      </Button>
                    );
                  }
                  if (r.status !== 'pending') return null;
                  const line = {
                    amount_minor: r.amount_minor,
                    currency: r.currency,
                    transaction_date: r.transaction_date,
                    description: r.description ?? '',
                  };
                  const suggestions = suggestMatches(line, targets);
                  const top = suggestions[0];
                  const options = eligibleTargets(line, targets).map((t) => ({
                    value: t.id,
                    label: `${t.label} · ${t.counterparty} · ${formatMinor(t.open_minor, t.currency)}`,
                  }));
                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 420 }}>
                      {top ? (
                        <span style={{ fontSize: 12, color: token.colorTextSecondary }}>
                          {top.label} · {top.counterparty} · {t('balance')} {formatMinor(top.open_minor, top.currency)}
                        </span>
                      ) : (
                        <span style={{ fontSize: 12, color: token.colorTextSecondary }}>{t('No auto-suggestions')}</span>
                      )}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                        {top ? (
                          <Button
                            type="primary"
                            size="small"
                            loading={reconciling === r.id}
                            disabled={!!reconciling && reconciling !== r.id}
                            onClick={() => reconcile(r.id, top.kind, top.id)}
                          >
                            {t('Reconcile')}
                          </Button>
                        ) : null}
                        <Popconfirm
                          title={altConfirm?.lineId === r.id ? t('Reconcile with {{label}}?', { label: altConfirm.label }) : ''}
                          open={altConfirm?.lineId === r.id}
                          onConfirm={() => {
                            if (!altConfirm) return;
                            void reconcile(altConfirm.lineId, altConfirm.kind, altConfirm.targetId);
                            setAltConfirm(null);
                          }}
                          onCancel={() => setAltConfirm(null)}
                        >
                          <Select
                            size="small"
                            style={{ minWidth: 160, flex: 1 }}
                            value={null}
                            placeholder={t('Another title…')}
                            options={options}
                            disabled={!options.length || !!reconciling}
                            onChange={(targetId) => {
                              if (!targetId) return;
                              const t = targetById.get(targetId);
                              if (!t) return;
                              setAltConfirm({
                                lineId: r.id,
                                targetId,
                                kind: t.kind,
                                label: `${t.label} · ${t.counterparty}`,
                              });
                            }}
                          />
                        </Popconfirm>
                        <Popconfirm title={t('Skip this release?')} onConfirm={() => setIgnored(r.id, false)}>
                          <Button size="small" disabled={!!reconciling}>
                            {t('Skip')}
                          </Button>
                        </Popconfirm>
                      </div>
                    </div>
                  );
  };

  const fallback = queryFallback(result, t('Bank reconciliation'));
  if (fallback) return fallback;

  return (
    <>
      <PageHeader
        title={t('Bank reconciliation')}
        extra={
          <Button type="primary" icon={<UploadOutlined />} onClick={() => setImportOpen(true)}>
            {t('Import extract (CSV/OFX)')}
          </Button>
        }
      />
      <MetricStrip
        items={[
          { label: t('Pending'), value: String(counts.pending), emphasize: counts.pending > 0 ? 'warning' : undefined },
          { label: t('Reconciled'), value: String(counts.reconciled), emphasize: 'success' },
          { label: t('Ignored'), value: String(counts.ignored) },
        ]}
      />
      <Segmented block={mobile} style={{ marginTop: 16 }} value={filter} onChange={(v) => setFilter(v as Filter)} options={[
          { label: t('Pending'), value: 'pending' },
          { label: t('Reconciled'), value: 'reconciled' },
          { label: t('Ignored'), value: 'ignored' },
          { label: t('All'), value: 'all' },
        ]} />
      <Panel
        title={t('Releases')}
        padded={false}
        style={{ overflow: 'hidden', marginTop: 12 }}
      >
        {!visible.length && !result.loading ? (
          <EmptyState title={t('No release')} description={t('Import a CSV or OFX extract to get started.')} />
        ) : (
          <Table<BankTx>
            rowKey="id"
            loading={result.loading}
            dataSource={visible}
            pagination={visible.length > 20 ? { pageSize: 20, showSizeChanger: false } : false}
                        columns={[
              { title: t('Date'), dataIndex: 'transaction_date', width: 110, responsive: ['md' as const], render: (d) => formatDatePt(d) },
              {
                title: t('Description'),
                dataIndex: 'description',
                // Narrow screens drop the Data/Valor/Status columns; fold them into this cell.
                render: (d: string, r) => (
                  <div style={{ minWidth: 0 }}>
                    {mobile ? (
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12 }}>
                        <span>{formatDatePt(r.transaction_date)}</span>
                        <span style={amountStyle(r.amount_minor)}>{formatMinor(r.amount_minor, r.currency)}</span>
                      </div>
                    ) : null}
                    <div style={{ wordBreak: 'break-word' }}>{d}</div>
                    {mobile ? <div style={{ marginTop: 8 }}>{matchCell(r)}</div> : null}
                  </div>
                ),
              },
              {
                title: t('Amount'),
                dataIndex: 'amount_minor',
                align: 'right',
                width: 130,
                responsive: ['md' as const],
                render: (v: number, r) => <span style={amountStyle(v)}>{formatMinor(v, r.currency)}</span>,
              },
              // The tabs already tell the status; only the mixed "Todos" list needs the column.
              ...(filter === 'all' ? [
              {
                title: 'Status',
                dataIndex: 'status',
                width: 110,
                responsive: ['md' as const],
                render: (s: BankTx['status']) => <Pill tone={STATUS_TONE[s]}>{STATUS_LABEL[s]}</Pill>,
              }
              ] : []),
              { title: t('Reconciliation'), key: 'match', responsive: ['md' as const], render: (_, r) => matchCell(r) },
            ]}
          />
        )}
      </Panel>

      <FormDrawer
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={t('Import extract')}
        width={560}
        submitLabel={newLines.length ? (newLines.length === 1 ? t('Import 1 entry') : t('Import {{n}} entries', { n: newLines.length })) : t('Import')}
        onSubmit={async () => {
          if (!newLines.length) return false;
          return (await doImport()) !== false;
        }}
      >
        <Upload.Dragger accept=".csv,.ofx,.txt" multiple={false} showUploadList={false} beforeUpload={(file) => { void onFile(file); return false; }}>
          <p>{t('Drag CSV or OFX, or click to select')}</p>
        </Upload.Dragger>
        {parseErrors.length > 0 ? (
          <Panel title={t('Reading errors')} style={{ marginTop: 16 }}>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
              {parseErrors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </Panel>
        ) : null}
        {parsed.length > 0 ? (
          <Panel title={t('Preview')} padded={false} style={{ marginTop: 16, overflow: 'hidden' }}>
            <Table<ParsedLine>
              size="small"
              rowKey="dedupe_key"
              pagination={parsed.length > 8 ? { pageSize: 8 } : false}
              dataSource={parsed}
              scroll={{ x: 480 }}
              columns={[
                { title: t('Date'), dataIndex: 'date', width: 100, render: (d: string) => formatDatePt(d) },
                { title: t('Description'), dataIndex: 'description', ellipsis: true },
                {
                  title: t('Amount'),
                  dataIndex: 'amount_minor',
                  align: 'right',
                  render: (v: number) => <span style={amountStyle(v)}>{formatMinor(v)}</span>,
                },
                {
                  title: '',
                  key: 'dup',
                  width: 120,
                  render: (_, l) => (existingKeys.has(l.dedupe_key) ? <Tag>{t('Already imported')}</Tag> : null),
                },
              ]}
            />
          </Panel>
        ) : null}
      </FormDrawer>
    </>
  );
}