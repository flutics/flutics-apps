import { t } from '../i18n';
import { useMemo, useState } from 'react';
import { Alert, Button, Select, Segmented, Space, Steps, Table, Typography, Upload, theme } from 'antd';
import { CheckCircleFilled, DownloadOutlined, InboxOutlined } from '@ant-design/icons';
import { Link, query, toast } from '@flutics/sdk';
import { PageHeader, Panel, Pill, StatGrid, StatTile, tabular, type Tone } from '../components/ui';
import {
  IMPORT_FIELDS,
  importTotals,
  reviewImport,
  suggestMapping,
  type ImportDecision,
  type ImportKind,
  type ImportReview,
  type KnownMatch,
} from '../domain/crmDedupe';
import { friendlyError, localizedList, parseCsv, useRun } from '../flutics-ui';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { exportCsv } from '../utils/exportCsv';

const COPY = localizedList({
  contacts: { title: 'Import contacts', back: { to: '/contatos', label: 'Contacts' }, list: '/contatos', noun: 'contacts', matches: 'import_contact_matches', run: 'import_contacts', keys: ['full_name', 'email', 'phone', 'whatsapp'] },
  companies: { title: 'Import companies', back: { to: '/empresas', label: 'Companies' }, list: '/empresas', noun: 'companies', matches: 'import_account_matches', run: 'import_accounts', keys: ['legal_name', 'trade_name', 'tax_id'] },
} as const);

const MAX_ROWS = 1000;
type ImportResult = { created: number; updated: number; skipped: number; failed: number; details: { line: number; error: string }[] | null };
const STATUS: Record<ImportReview['status'], { label: string; tone: Tone }> = localizedList({
  ok: { label: 'Ready', tone: 'success' },
  duplicate: { label: 'Duplicate', tone: 'warning' },
  error: { label: 'With errors', tone: 'danger' },
});
const DECISIONS = localizedList([
  { value: 'skip', label: 'Skip line' },
  { value: 'update', label: 'Update record' },
  { value: 'create', label: 'Create anyway' },
]);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function CsvImportPage({ kind }: { kind: ImportKind }) {
  const copy = COPY[kind];
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const fields = IMPORT_FIELDS[kind];
  const [step, setStep] = useState(0);
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<Record<string, string | null>>({});
  const [decisions, setDecisions] = useState<Record<number, ImportDecision>>({});
  const [filter, setFilter] = useState<'all' | ImportReview['status']>('all');
  const [known, setKnown] = useState<Record<number, KnownMatch>>({});
  const [importId, setImportId] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [checking, setChecking] = useState(false);
  const { run, busy } = useRun();

  const headers = useMemo(() => Object.keys(rows[0] ?? {}), [rows]);
  const review = useMemo(() => reviewImport(kind, rows, mapping, known), [kind, rows, mapping, known]);
  const totals = importTotals(review, decisions);
  const missing = fields.filter((f) => f.required && !Object.values(mapping).includes(f.key));

  const load = (text: string, name: string) => {
    const parsed = parseCsv(text);
    if (!parsed.length) return toast(t('No lines found. The first line should have the column names.'), 'error');
    if (parsed.length > MAX_ROWS) return toast(t('The file has {{n}} lines; the limit is {{max}}.', { n: parsed.length, max: MAX_ROWS }), 'error');
    setRows(parsed);
    setMapping(suggestMapping(Object.keys(parsed[0]), kind));
    setDecisions({});
    setKnown({});
    setResult(null);
    setImportId(crypto.randomUUID());
    setFileName(name);
    setStep(1);
  };
  const restart = () => {
    setStep(0);
    setRows([]);
    setFileName('');
  };
  // The server compares the valid rows with saved records, so the review matches what the import will do.
  const check = async () => {
    setChecking(true);
    try {
      const sendable = reviewImport(kind, rows, mapping).filter((r) => r.status !== 'error');
      const found = await query<KnownMatch & { line: number }>(copy.matches, {
        rows: sendable.map((r) => ({ line: r.line, ...Object.fromEntries(copy.keys.map((k) => [k, r.values[k] ?? null])) })),
      });
      setKnown(Object.fromEntries(found.rows.map((m) => [m.line, m])));
      setDecisions({});
      setStep(2);
    } catch (err) {
      toast(friendlyError(err), 'error');
    } finally {
      setChecking(false);
    }
  };
  const doImport = async () => {
    const send = review
      .filter((r) => r.status !== 'error')
      .map((r) => ({ line: r.line, values: r.values, ...(r.status === 'duplicate' ? { decision: decisions[r.line] ?? 'skip' } : {}) }));
    const ok = await run(copy.run, { import_id: importId, rows: send }, undefined, 'import');
    if (!ok) return;
    try {
      const res = await query<ImportResult>('import_result', { import_id: importId });
      setResult(res.rows[0] ?? null);
      setStep(3);
    } catch (err) {
      toast(friendlyError(err), 'error');
    }
  };

  // Rows the screen left out (invalid) plus rows the server refused while saving.
  const errorLines = [
    ...review.filter((r) => r.status === 'error').map((r) => ({ line: r.line, reason: r.issues.join('. ') })),
    ...(result?.details ?? []).map((d) => ({ line: d.line, reason: d.error })),
  ].sort((x, y) => x.line - y.line);
  const shown = review.filter((r) => filter === 'all' || r.status === filter);
  const preview = (field: string, r: ImportReview) => r.values[field] ?? '';
  const nameField = kind === 'contacts' ? 'full_name' : 'legal_name';
  const subField = kind === 'contacts' ? 'email' : 'tax_id';

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader back={copy.back} title={copy.title} subtitle={fileName ? t('File: {{name}} · {{n}} rows', { name: fileName, n: rows.length }) : t('Send a CSV spreadsheet, check what will be created and import.')} />
      <Steps
        size="small"
        current={step}
        direction={mobile ? 'vertical' : 'horizontal'}
        responsive={false}
        style={{ maxWidth: '100%' }}
        items={[{ title: t('File') }, { title: t('Columns') }, { title: t('Review') }, { title: t('Result') }]}
        labelPlacement={mobile ? 'vertical' : 'horizontal'}
      />

      {step === 0 && (
        <Panel>
          <Upload.Dragger
            accept=".csv,text/csv"
            maxCount={1}
            showUploadList={false}
            beforeUpload={async (file) => {
              load(await file.text(), file.name);
              return false;
            }}
          >
            <p style={{ fontSize: 28, margin: 0, color: token.colorTextSecondary }}>
              <InboxOutlined />
            </p>
            <p style={{ fontWeight: 600, margin: '8px 0 2px' }}>{t('Drag the CSV file or click to choose')}</p>
            <p style={{ color: token.colorTextSecondary, margin: 0 }}>{t('Separated by semicolon or comma, up to {{n}} rows, with column names on the first row.', { n: MAX_ROWS })}</p>
          </Upload.Dragger>
          <Space wrap style={{ marginTop: 16 }}>
            <Button
              type="text"
              icon={<DownloadOutlined />}
              onClick={() => void exportCsv(`modelo-${copy.noun}.csv`, fields.map((f) => f.label), [])}
            >
              {t('Download template')}
            </Button>
          </Space>
        </Panel>
      )}

      {step === 1 && (
        <Panel title={t('Match the file columns to the record fields')}>
          {missing.length > 0 && <Alert type="error" showIcon style={{ marginBottom: 12 }} message={t('Still to map: {{fields}}', { fields: missing.map((f) => f.label).join(', ') })} />}
          <Table
            rowKey="h"
            size="middle"
            pagination={false}
            scroll={{ x: 560 }}
            dataSource={headers.map((h) => ({ h }))}
            columns={[
              { title: t('File column'), dataIndex: 'h', render: (h: string) => <strong style={{ fontWeight: 550 }}>{cap(h)}</strong> },
              {
                title: t('Examples'),
                render: (_, { h }) => (
                  <Typography.Text type="secondary" ellipsis style={{ maxWidth: 260 }}>
                    {rows.slice(0, 3).map((r) => r[h]).filter(Boolean).join(' · ') || '—'}
                  </Typography.Text>
                ),
              },
              {
                title: t('Import as'),
                width: 240,
                render: (_, { h }) => (
                  <Select
                    style={{ width: '100%' }}
                    aria-label={t('Field for {{column}}', { column: h })}
                    value={mapping[h] ?? 'ignore'}
                    onChange={(v) => setMapping({ ...mapping, [h]: v === 'ignore' ? null : v })}
                    options={[
                      { value: 'ignore', label: t('Skip column') },
                      ...fields.map((f) => ({ value: f.key, label: f.required ? t('{{label}} (required)', { label: f.label }) : f.label, disabled: Object.entries(mapping).some(([k, v]) => v === f.key && k !== h) })),
                    ]}
                  />
                ),
              },
            ]}
          />
          <Footer onBack={restart} backLabel={t('Change file')} next={{ label: t('Check lines'), disabled: missing.length > 0, loading: checking, onClick: () => void check() }} />
        </Panel>
      )}

      {step === 2 && (
        <>
          <StatGrid min={150}>
            <StatTile label={t('Ready')} value={review.filter((r) => r.status === 'ok').length} tone="success" hint={t('will be created')} active={filter === 'ok'} onClick={() => setFilter(filter === 'ok' ? 'all' : 'ok')} />
            <StatTile label={t('Duplicates')} value={review.filter((r) => r.status === 'duplicate').length} tone="warning" hint={t('Choose what to do')} active={filter === 'duplicate'} onClick={() => setFilter(filter === 'duplicate' ? 'all' : 'duplicate')} />
            <StatTile label={t('With errors')} value={review.filter((r) => r.status === 'error').length} tone="danger" hint={t('They stay out')} active={filter === 'error'} onClick={() => setFilter(filter === 'error' ? 'all' : 'error')} />
          </StatGrid>
          <Panel padded={false} style={{ overflow: 'hidden' }}>
            <div style={{ padding: '12px 18px', display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
              <Segmented
                value={filter}
                onChange={(v) => setFilter(v as typeof filter)}
                options={[{ value: 'all', label: t('All') }, { value: 'ok', label: t('Ready') }, { value: 'duplicate', label: t('Duplicates') }, { value: 'error', label: t('With errors') }]}
              />
            </div>
            <Table<ImportReview>
              rowKey="line"
              size="middle"
              pagination={shown.length > 25 ? { pageSize: 25, showSizeChanger: false } : false}
              scroll={{ x: 760 }}
              dataSource={shown}
              columns={[
                { title: t('Line'), dataIndex: 'line', width: 70, render: (n: number) => <span style={tabular}>{n}</span> },
                {
                  title: kind === 'contacts' ? t('Contact') : t('Company'),
                  render: (_, r) => (
                    <div>
                      <div style={{ fontWeight: 550 }}>{preview(nameField, r) || '—'}</div>
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        {preview(subField, r) || '—'}
                      </Typography.Text>
                    </div>
                  ),
                },
                { title: t('Status'), width: 120, render: (_, r) => <Pill tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Pill> },
                {
                  title: t('Note'),
                  render: (_, r) => (r.issues.length ? <span style={{ color: r.status === 'error' ? token.colorError : token.colorTextSecondary, fontSize: 13 }}>{r.issues.join('. ')}</span> : '—'),
                },
                {
                  title: t('Action'),
                  width: 200,
                  render: (_, r) =>
                    r.status === 'duplicate' ? (
                      <Select
                        size="small"
                        style={{ width: 180 }}
                        aria-label={t('Action for row {{line}}', { line: r.line })}
                        value={decisions[r.line] ?? 'skip'}
                        onChange={(v) => setDecisions({ ...decisions, [r.line]: v })}
                        options={DECISIONS.map((d) => ({ ...d, disabled: d.value === 'update' && !r.existing }))}
                      />
                    ) : r.status === 'ok' ? (
                      t('Create')
                    ) : (
                      t('Will be left out')
                    ),
                },
              ]}
            />
          </Panel>
          <Footer
            onBack={() => setStep(1)}
            backLabel={t('Return to columns')}
            next={{ label: totals.created + totals.updated === 1 ? t('Import 1 row') : t('Import {{n}} rows', { n: totals.created + totals.updated }), disabled: totals.created + totals.updated === 0, loading: busy === 'import', onClick: () => void doImport() }}
          />
        </>
      )}

      {step === 3 && (
        <Panel>
          <div style={{ textAlign: 'center', padding: '12px 0 20px' }}>
            <CheckCircleFilled style={{ fontSize: 36, color: token.colorSuccess }} />
            <div style={{ fontSize: 18, fontWeight: 650, marginTop: 8 }}>{t('Import completed')}</div>
            <Typography.Text type="secondary">{fileName}</Typography.Text>
          </div>
          <StatGrid min={140}>
            <StatTile label={t('Created')} value={result?.created ?? 0} tone="success" />
            <StatTile label={t('Updated')} value={result?.updated ?? 0} tone="info" />
            <StatTile label={t('Ignored')} value={result?.skipped ?? 0} />
            <StatTile label={t('With errors')} value={errorLines.length} tone={errorLines.length ? 'danger' : 'neutral'} />
          </StatGrid>
          <Space wrap>
            <Link to={copy.list}>
              <Button type="primary">{t('View {{noun}}', { noun: copy.noun })}</Button>
            </Link>
            {errorLines.length > 0 && (
              <Button
                icon={<DownloadOutlined />}
                onClick={() =>
                  void exportCsv(
                    `${copy.noun}-errors.csv`,
                    [t('Line'), t('Reason'), ...headers.map(cap)],
                    errorLines.map((e) => [e.line, e.reason, ...headers.map((h) => rows[e.line - 2][h])]),
                  )
                }
              >
                {t('Download lines with error')}
              </Button>
            )}
            <Button onClick={restart}>{t('Import another file')}</Button>
          </Space>
        </Panel>
      )}
    </Space>
  );
}

function Footer({ onBack, backLabel, next }: { onBack: () => void; backLabel: string; next: { label: string; disabled?: boolean; loading?: boolean; onClick: () => void } }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
      <Button onClick={onBack}>{backLabel}</Button>
      <Button type="primary" disabled={next.disabled} loading={next.loading} onClick={next.onClick}>
        {next.label}
      </Button>
    </div>
  );
}
