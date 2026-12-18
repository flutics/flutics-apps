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
import { friendlyError, parseCsv, useRun } from '../flutics-ui';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { exportCsv } from '../utils/exportCsv';

const COPY = {
  contacts: { title: 'Importar contatos', back: { to: '/contatos', label: 'Contatos' }, list: '/contatos', noun: 'contatos', matches: 'import_contact_matches', run: 'import_contacts', keys: ['full_name', 'email', 'phone', 'whatsapp'] },
  companies: { title: 'Importar empresas', back: { to: '/empresas', label: 'Empresas' }, list: '/empresas', noun: 'empresas', matches: 'import_account_matches', run: 'import_accounts', keys: ['legal_name', 'trade_name', 'tax_id'] },
} as const;

const MAX_ROWS = 1000;
type ImportResult = { created: number; updated: number; skipped: number; failed: number; details: { line: number; error: string }[] | null };
const STATUS: Record<ImportReview['status'], { label: string; tone: Tone }> = {
  ok: { label: 'Pronta', tone: 'success' },
  duplicate: { label: 'Duplicada', tone: 'warning' },
  error: { label: 'Com erro', tone: 'danger' },
};
const DECISIONS = [
  { value: 'skip', label: 'Ignorar linha' },
  { value: 'update', label: 'Atualizar o cadastro' },
  { value: 'create', label: 'Criar mesmo assim' },
];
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
    if (!parsed.length) return toast('Nenhuma linha encontrada. A primeira linha deve ter os nomes das colunas.', 'error');
    if (parsed.length > MAX_ROWS) return toast(`O arquivo tem ${parsed.length} linhas; o limite é ${MAX_ROWS}.`, 'error');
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
      <PageHeader back={copy.back} title={copy.title} subtitle={fileName ? `Arquivo: ${fileName} · ${rows.length} linhas` : 'Envie uma planilha CSV, confira o que será criado e importe.'} />
      <Steps
        size="small"
        current={step}
        direction={mobile ? 'vertical' : 'horizontal'}
        responsive={false}
        style={{ maxWidth: '100%' }}
        items={[{ title: 'Arquivo' }, { title: 'Colunas' }, { title: 'Revisão' }, { title: 'Resultado' }]}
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
            <p style={{ fontWeight: 600, margin: '8px 0 2px' }}>Arraste o arquivo CSV ou clique para escolher</p>
            <p style={{ color: token.colorTextSecondary, margin: 0 }}>Separado por ponto e vírgula ou vírgula, até {MAX_ROWS} linhas, com os nomes das colunas na primeira linha.</p>
          </Upload.Dragger>
          <Space wrap style={{ marginTop: 16 }}>
            <Button
              type="text"
              icon={<DownloadOutlined />}
              onClick={() => void exportCsv(`modelo-${copy.noun}.csv`, fields.map((f) => f.label), [])}
            >
              Baixar modelo
            </Button>
          </Space>
        </Panel>
      )}

      {step === 1 && (
        <Panel title="Relacione as colunas do arquivo com os campos do cadastro">
          {missing.length > 0 && <Alert type="error" showIcon style={{ marginBottom: 12 }} message={`Falta relacionar: ${missing.map((f) => f.label).join(', ')}`} />}
          <Table
            rowKey="h"
            size="middle"
            pagination={false}
            scroll={{ x: 560 }}
            dataSource={headers.map((h) => ({ h }))}
            columns={[
              { title: 'Coluna do arquivo', dataIndex: 'h', render: (h: string) => <strong style={{ fontWeight: 550 }}>{cap(h)}</strong> },
              {
                title: 'Exemplos',
                render: (_, { h }) => (
                  <Typography.Text type="secondary" ellipsis style={{ maxWidth: 260 }}>
                    {rows.slice(0, 3).map((r) => r[h]).filter(Boolean).join(' · ') || '—'}
                  </Typography.Text>
                ),
              },
              {
                title: 'Importar como',
                width: 240,
                render: (_, { h }) => (
                  <Select
                    style={{ width: '100%' }}
                    aria-label={`Campo para ${h}`}
                    value={mapping[h] ?? 'ignore'}
                    onChange={(v) => setMapping({ ...mapping, [h]: v === 'ignore' ? null : v })}
                    options={[
                      { value: 'ignore', label: 'Ignorar coluna' },
                      ...fields.map((f) => ({ value: f.key, label: f.required ? `${f.label} (obrigatório)` : f.label, disabled: Object.entries(mapping).some(([k, v]) => v === f.key && k !== h) })),
                    ]}
                  />
                ),
              },
            ]}
          />
          <Footer onBack={restart} backLabel="Trocar arquivo" next={{ label: 'Conferir linhas', disabled: missing.length > 0, loading: checking, onClick: () => void check() }} />
        </Panel>
      )}

      {step === 2 && (
        <>
          <StatGrid min={150}>
            <StatTile label="Prontas" value={review.filter((r) => r.status === 'ok').length} tone="success" hint="Serão criadas" active={filter === 'ok'} onClick={() => setFilter(filter === 'ok' ? 'all' : 'ok')} />
            <StatTile label="Duplicadas" value={review.filter((r) => r.status === 'duplicate').length} tone="warning" hint="Escolha o que fazer" active={filter === 'duplicate'} onClick={() => setFilter(filter === 'duplicate' ? 'all' : 'duplicate')} />
            <StatTile label="Com erro" value={review.filter((r) => r.status === 'error').length} tone="danger" hint="Ficam de fora" active={filter === 'error'} onClick={() => setFilter(filter === 'error' ? 'all' : 'error')} />
          </StatGrid>
          <Panel padded={false} style={{ overflow: 'hidden' }}>
            <div style={{ padding: '12px 18px', display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
              <Segmented
                value={filter}
                onChange={(v) => setFilter(v as typeof filter)}
                options={[{ value: 'all', label: 'Todas' }, { value: 'ok', label: 'Prontas' }, { value: 'duplicate', label: 'Duplicadas' }, { value: 'error', label: 'Com erro' }]}
              />
            </div>
            <Table<ImportReview>
              rowKey="line"
              size="middle"
              pagination={shown.length > 25 ? { pageSize: 25, showSizeChanger: false } : false}
              scroll={{ x: 760 }}
              dataSource={shown}
              columns={[
                { title: 'Linha', dataIndex: 'line', width: 70, render: (n: number) => <span style={tabular}>{n}</span> },
                {
                  title: kind === 'contacts' ? 'Contato' : 'Empresa',
                  render: (_, r) => (
                    <div>
                      <div style={{ fontWeight: 550 }}>{preview(nameField, r) || '—'}</div>
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        {preview(subField, r) || '—'}
                      </Typography.Text>
                    </div>
                  ),
                },
                { title: 'Situação', width: 120, render: (_, r) => <Pill tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Pill> },
                {
                  title: 'Observação',
                  render: (_, r) => (r.issues.length ? <span style={{ color: r.status === 'error' ? token.colorError : token.colorTextSecondary, fontSize: 13 }}>{r.issues.join('. ')}</span> : '—'),
                },
                {
                  title: 'Ação',
                  width: 200,
                  render: (_, r) =>
                    r.status === 'duplicate' ? (
                      <Select
                        size="small"
                        style={{ width: 180 }}
                        aria-label={`Ação para a linha ${r.line}`}
                        value={decisions[r.line] ?? 'skip'}
                        onChange={(v) => setDecisions({ ...decisions, [r.line]: v })}
                        options={DECISIONS.map((d) => ({ ...d, disabled: d.value === 'update' && !r.existing }))}
                      />
                    ) : r.status === 'ok' ? (
                      'Criar'
                    ) : (
                      'Ficará de fora'
                    ),
                },
              ]}
            />
          </Panel>
          <Footer
            onBack={() => setStep(1)}
            backLabel="Voltar às colunas"
            next={{ label: `Importar ${totals.created + totals.updated} ${totals.created + totals.updated === 1 ? 'linha' : 'linhas'}`, disabled: totals.created + totals.updated === 0, loading: busy === 'import', onClick: () => void doImport() }}
          />
        </>
      )}

      {step === 3 && (
        <Panel>
          <div style={{ textAlign: 'center', padding: '12px 0 20px' }}>
            <CheckCircleFilled style={{ fontSize: 36, color: token.colorSuccess }} />
            <div style={{ fontSize: 18, fontWeight: 650, marginTop: 8 }}>Importação concluída</div>
            <Typography.Text type="secondary">{fileName}</Typography.Text>
          </div>
          <StatGrid min={140}>
            <StatTile label="Criados" value={result?.created ?? 0} tone="success" />
            <StatTile label="Atualizados" value={result?.updated ?? 0} tone="info" />
            <StatTile label="Ignorados" value={result?.skipped ?? 0} />
            <StatTile label="Com erro" value={errorLines.length} tone={errorLines.length ? 'danger' : 'neutral'} />
          </StatGrid>
          <Space wrap>
            <Link to={copy.list}>
              <Button type="primary">Ver {copy.noun}</Button>
            </Link>
            {errorLines.length > 0 && (
              <Button
                icon={<DownloadOutlined />}
                onClick={() =>
                  void exportCsv(
                    `${copy.noun}-com-erro.csv`,
                    ['Linha', 'Motivo', ...headers.map(cap)],
                    errorLines.map((e) => [e.line, e.reason, ...headers.map((h) => rows[e.line - 2][h])]),
                  )
                }
              >
                Baixar linhas com erro
              </Button>
            )}
            <Button onClick={restart}>Importar outro arquivo</Button>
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
