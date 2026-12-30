import './i18n';
import { t } from './i18n';
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  Alert,
  App,
  Button,
  Col,
  Collapse,
  ConfigProvider,
  Input,
  Progress,
  Radio,
  Row,
  Select,
  Space,
  Steps,
  Table,
  Typography,
  theme,
} from 'antd';
import { CloudUploadOutlined, DownloadOutlined, FileTextOutlined, InboxOutlined, ReloadOutlined } from '@ant-design/icons';
import { action, query, saveFile, useLocale, useQuery, type FluticsError } from '@flutics/sdk';
import {
  buildPlan,
  errorsToCsv,
  planErrors,
  fetchAllRefs,
  FIELD_LABEL,
  decodeCsv,
  parseCsv,
  runImport,
  type ColumnOverrides,
  type EntityId,
  type FieldId,
  type ImportPlan,
  type ImportResult,
  type PresetId,
  type RefBundle,
} from './dolibarr';
import { templateCsv } from './templates';
import { formatDate } from '@flutics/sdk';
import {
  EmptyState,
  ErrorState,
  localized,
  localizedMeta,
  antdLocale,
  validateMessages,
  PageHeader,
  PageSkeleton,
  Panel,
  Pill,
  StatGrid,
  StatTile,
  fluticsPageMainStyle,
  fluticsShellCss,
  tabular,
  useBreakpoint,
  AppSwitcherPopover,
} from './flutics-ui';

const ENTITY_LABEL: Record<EntityId, string> = localized({
  customers: 'Customers',
  contacts: 'Contacts',
  products: 'Products',
  locations: 'Warehouses',
  stockBalances: 'Opening stock',
  suppliers: 'Suppliers',
  quotes: 'Quotes',
  orders: 'Orders',
  invoices: 'Invoices',
  payments: 'Payments',
  creditNotes: 'Credit notes',
  supplierBills: 'Supplier bills',
});

const ENTITIES: EntityId[] = [
  'customers',
  'contacts',
  'products',
  'locations',
  'stockBalances',
  'suppliers',
  'quotes',
  'orders',
  'invoices',
  'payments',
  'creditNotes',
  'supplierBills',
];

const RUN_STATUS_LABEL: Record<string, string> = localized({
  completed: 'Completed',
  failed: 'With failures',
});

const CLASS_LABEL: Record<string, { label: string; tone: 'success' | 'primary' | 'danger' }> = localizedMeta({
  new: { label: 'New', tone: 'success' },
  existing: { label: 'Existing', tone: 'primary' },
  error: { label: 'Error', tone: 'danger' },
});

const MESSAGE_PREVIEW_LIMIT = 80;

/** Fields that must map to a CSV column for a clean import (summary labels only). */
const MAPPING_KEY_FIELDS: Partial<Record<EntityId, FieldId[]>> = {
  customers: ['name'],
  contacts: ['name'],
  products: ['sku', 'name'],
  stockBalances: ['sku', 'qty'],
  suppliers: ['name'],
  quotes: ['customer_name', 'qty'],
  orders: ['customer_name', 'qty'],
  invoices: ['total'],
  payments: ['amount'],
  creditNotes: ['amount', 'invoice_ref'],
  locations: ['code'],
  supplierBills: ['total', 'supplier_name', 'due_date'],
};

function mappingPanelLabel(entity: EntityId, map: Record<FieldId, string | null>): string {
  const fields = Object.keys(map) as FieldId[];
  const autoMapped = fields.filter((f) => map[f]).length;
  const keys = MAPPING_KEY_FIELDS[entity] ?? [];
  const unmappedRequired = keys.filter((f) => !map[f]).length;
  return t('{{entity}} · {{mapped}} auto-mapped · {{missing}} required without a column', { entity: ENTITY_LABEL[entity], mapped: autoMapped, missing: unmappedRequired });
}

const search = () => new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
const testHarness = () => search().get('prefill') === '1';
const uiState = () => (testHarness() ? search().get('state') : null);
const wantPrefill = () => testHarness();
const wantAnalyze = () => testHarness() && search().get('analyze') === '1';
const demoResult = () => testHarness() && search().get('result') === '1';

async function readFileText(file: File): Promise<string> {
  return decodeCsv(await file.arrayBuffer());
}

function emptyCsv(): Record<EntityId, string> {
  return {
    customers: '',
    contacts: '',
    products: '',
    locations: '',
    stockBalances: '',
    suppliers: '',
    quotes: '',
    orders: '',
    invoices: '',
    payments: '',
    creditNotes: '',
    supplierBills: '',
  };
}

declare global {
  interface Window {
    __FLUTICS_IMPORT_DEMO_CSV__?: (suffix?: string) => Record<EntityId, string>;
  }
}

function initialCsv(): Record<EntityId, string> {
  if (typeof window === 'undefined' || uiState() === 'empty' || !wantPrefill()) return emptyCsv();
  const loadDemo = window.__FLUTICS_IMPORT_DEMO_CSV__;
  return loadDemo ? loadDemo('shot') : emptyCsv();
}

function EntityZone({
  entity,
  value,
  disabled,
  showTemplate,
  onChange,
}: {
  entity: EntityId;
  value: string;
  disabled: boolean;
  /** Templates use Dolibarr headers, so only offered for that preset. */
  showTemplate: boolean;
  onChange: (v: string) => void;
}) {
  const { token } = theme.useToken();
  const rows = value.trim() ? Math.max(0, parseCsv(value).rows.length) : 0;
  const invalid = value.trim().length > 0 && rows === 0;
  const headerCols = showTemplate && !value.trim()
    ? templateCsv(entity)
        .split(/\r?\n/)[0]
        ?.split(';')
        .map((c) => c.trim())
        .filter(Boolean) ?? []
    : [];

  const downloadTemplate = () => {
    const bytes = new TextEncoder().encode(`\uFEFF${templateCsv(entity)}`);
    void saveFile(bytes, { filename: `template-${entity}.csv`, contentType: 'text/csv;charset=utf-8' });
  };

  const pickFile = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,text/csv';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      void readFileText(file).then(onChange);
    };
    input.click();
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    void readFileText(file).then(onChange);
  };

  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 6 }}>
        <Typography.Text strong>{ENTITY_LABEL[entity]}</Typography.Text>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
          {showTemplate && (
            <Button type="link" size="small" icon={<DownloadOutlined />} style={{ padding: 0, height: 'auto' }} onClick={downloadTemplate}>
              {t('Download CSV template')}
            </Button>
          )}
          {value.trim() ? (
            <Typography.Text type={invalid ? 'danger' : 'secondary'} style={{ fontSize: 12 }}>
              {invalid ? t('Invalid CSV') : rows === 1 ? t('{{n}} row', { n: rows }) : t('{{n}} rows', { n: rows })}
            </Typography.Text>
          ) : (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {t('Optional')}
            </Typography.Text>
          )}
        </div>
      </div>
      {headerCols.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }} aria-label="Colunas do arquivo modelo">
          {headerCols.slice(0, 10).map((col) => (
            <code
              key={col}
              style={{
                fontSize: 11,
                padding: '2px 6px',
                borderRadius: 4,
                background: token.colorFillQuaternary,
                color: token.colorTextSecondary,
                maxWidth: '100%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {col}
            </code>
          ))}
          {headerCols.length > 10 && (
            <Typography.Text type="secondary" style={{ fontSize: 11 }}>
              +{headerCols.length - 10}
            </Typography.Text>
          )}
        </div>
      )}
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onDrop={onDrop}
        onDragOver={(e) => e.preventDefault()}
        onClick={disabled ? undefined : pickFile}
        onKeyDown={(e) => {
          if (disabled || (e.key !== 'Enter' && e.key !== ' ')) return;
          e.preventDefault();
          pickFile();
        }}
        style={{
          border: `1px dashed ${token.colorBorder}`,
          borderRadius: 10,
          padding: '14px 12px',
          textAlign: 'center',
          cursor: disabled ? 'not-allowed' : 'pointer',
          background: token.colorFillAlter,
          opacity: disabled ? 0.6 : 1,
          maxWidth: '100%',
          overflow: 'hidden',
        }}
      >
        {value.trim() ? (
          <Typography.Paragraph
            ellipsis={{ rows: 3 }}
            style={{ margin: 0, fontSize: 12, fontFamily: 'ui-monospace, Menlo, monospace', color: token.colorTextSecondary }}
          >
            {value.trim().slice(0, 400)}
            {value.length > 400 ? '…' : ''}
          </Typography.Paragraph>
        ) : (
          <>
            <InboxOutlined style={{ fontSize: 22, color: token.colorTextTertiary }} />
            <div style={{ fontSize: 13, color: token.colorTextSecondary }}>{t('Drag a .csv or click to choose a file')}</div>
          </>
        )}
      </div>
      <Input.TextArea
        rows={2}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t('Or paste the CSV content here')}
        style={{ marginTop: 8, maxWidth: '100%' }}
      />
    </div>
  );
}

function ImportAppBody() {
  const { modal } = App.useApp();
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const forcedLoading = uiState() === 'loading';
  const forcedError = uiState() === 'error';

  const [preset, setPreset] = useState<PresetId>('dolibarr');
  const [csvText, setCsvText] = useState<Record<EntityId, string>>(initialCsv);
  const [overrides, setOverrides] = useState<ColumnOverrides>({});
  const [refs, setRefs] = useState<RefBundle | null>(null);
  const refsGeneration = useRef(0);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(forcedError ? t('Could not analyze the files. Try again.') : null);
  const [historyWarning, setHistoryWarning] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [itemMode, setItemMode] = useState<'skip' | 'update'>('update');
  const [result, setResult] = useState<ImportResult | null>(
    demoResult()
      ? {
          created: 12,
          updated: 3,
          failed: 1,
          skipped: 2,
          items: { created: 8, updated: 2, skipped: 1, failed: 0 },
          errors: [{ entity: 'invoices', line: 14, externalRef: 'INV-shot-14', text: t('Customer not found') }],
        }
      : null,
  );
  const history = useQuery<{ id: string; source: string; status: string; summary_json: unknown; created_at: string }>(
    'import_runs_recent',
    { limit: 15 },
  );

  const tables = useMemo(() => {
    const out: Partial<Record<EntityId, ReturnType<typeof parseCsv>>> = {};
    for (const e of ENTITIES) {
      const t = csvText[e].trim();
      if (t) out[e] = parseCsv(t);
    }
    return out;
  }, [csvText]);

  const hasInput = ENTITIES.some((e) => csvText[e].trim());

  const plan: ImportPlan | null = useMemo(() => {
    if (!refs || !hasInput) return null;
    return buildPlan({ preset, tables, overrides, refs });
  }, [preset, tables, overrides, refs, hasInput]);

  const invalidatePreview = useCallback(() => {
    setRefs(null);
    refsGeneration.current += 1;
    if (!demoResult()) setResult(null);
    if (!forcedError) setPlanError(null);
  }, [forcedError]);

  const skipCsvReset = useRef(true);
  useEffect(() => {
    setOverrides({});
    if (skipCsvReset.current) {
      skipCsvReset.current = false;
      return;
    }
    invalidatePreview();
  }, [csvText, preset, invalidatePreview]);

  const runPreview = useCallback(async () => {
    if (forcedError) return;
    setPreviewLoading(true);
    setPlanError(null);
    if (!demoResult()) setResult(null);
    const gen = refsGeneration.current;
    try {
      const loaded = await fetchAllRefs({
        action: (id, args) => action(id, args),
        query: (id, args) => query(id, args),
      });
      if (gen !== refsGeneration.current) return;
      setRefs(loaded);
    } catch (e) {
      setRefs(null);
      setPlanError((e as FluticsError).message ?? t('Could not analyze the files.'));
    } finally {
      setPreviewLoading(false);
    }
  }, [forcedError]);

  useEffect(() => {
    if (!wantAnalyze() || !hasInput || forcedError) return;
    const id = window.setTimeout(() => void runPreview(), 0);
    return () => window.clearTimeout(id);
  }, [hasInput, runPreview, forcedError]);

  const hasProductsInPlan = useMemo(
    () => !!plan?.rows.some((r) => r.entity === 'products' && r.classification !== 'error'),
    [plan],
  );

  const doImport = useCallback(async () => {
    if (!plan) return;
    setRunning(true);
    setProgress(0);
    setResult(null);
    try {
      const importRefs = refs ?? (await fetchAllRefs({
        action: (id, args) => action(id, args),
        query: (id, args) => query(id, args),
      }));
      const res = await runImport(
        plan,
        {
          action: (id, args) => action(id, args),
          query: (id, args) => query(id, args),
        },
        (p) => setProgress(p.total ? Math.round((p.done / p.total) * 100) : 0),
        importRefs,
        { itemMode },
      );
      setResult(res);
      try {
        const runStatus = res.failed || res.skipped || res.items.failed ? 'failed' : 'completed';
        await action('record_import_run', {
          source: preset === 'dolibarr' ? 'dolibarr' : 'generic',
          status: runStatus,
          summary_json: {
            created: res.created,
            updated: res.updated,
            failed: res.failed,
            skipped: res.skipped,
            items: res.items,
          },
          errors_json: res.errors,
        });
        setHistoryWarning(null);
        history.refetch();
      } catch {
        setHistoryWarning(t('The import finished, but the history was not saved.'));
      }
      if (hasInput) {
        const loaded = await fetchAllRefs({
          action: (id, args) => action(id, args),
          query: (id, args) => query(id, args),
        });
        setRefs(loaded);
      }
    } catch (e) {
      setPlanError((e as Error).message ?? t('Import failed.'));
    } finally {
      setRunning(false);
    }
  }, [plan, preset, history, refs, hasInput, itemMode]);

  const commit = useCallback(() => {
    if (!plan) return;
    modal.confirm({
      title: t('Import now?'),
      content: t('Valid records will be written to Sales, Billing, and Inventory.'),
      okText: t('Import'),
      cancelText: t('Cancel'),
      onOk: () => {
        void doImport();
      },
    });
  }, [plan, doImport, modal]);

  const startNewImport = useCallback(() => {
    setCsvText(emptyCsv());
    setOverrides({});
    setRefs(null);
    setResult(null);
    setPlanError(null);
    setHistoryWarning(null);
    setRunning(false);
    setProgress(0);
  }, []);

  const exportErrorsCsv = useCallback(async () => {
    const errors = result?.errors.length ? result.errors : plan ? planErrors(plan) : [];
    if (!errors.length) return;
    const bytes = new TextEncoder().encode(`\uFEFF${errorsToCsv(errors)}`);
    await saveFile(bytes, { filename: 'import-errors.csv', contentType: 'text/csv;charset=utf-8' });
  }, [result, plan]);

  const previewErrorCount = plan ? planErrors(plan).length : 0;

  const messageRows = plan?.rows.filter((r) => r.messages.length > 0) ?? [];
  const rowPreview = messageRows.slice(0, MESSAGE_PREVIEW_LIMIT);
  const hiddenMessages = Math.max(0, messageRows.length - MESSAGE_PREVIEW_LIMIT);

  const updateCsv = (entity: EntityId, value: string) => {
    setCsvText((s) => ({ ...s, [entity]: value }));
  };

  const planStale = hasInput && !refs && !previewLoading && !planError;
  const derivedStep = running || result ? 2 : plan && refs ? 1 : 0;
  const [step, setStep] = useState(derivedStep);
  useEffect(() => {
    setStep(derivedStep);
  }, [derivedStep]);
  const totalNew = plan ? ENTITIES.reduce((n, e) => n + (plan.stats[e]?.new ?? 0), 0) : 0;
  const totalUpd = plan ? ENTITIES.reduce((n, e) => n + (plan.stats[e]?.existing ?? 0), 0) : 0;
  const totalErr = plan ? ENTITIES.reduce((n, e) => n + (plan.stats[e]?.errors ?? 0), 0) : 0;
  const totalWarn = plan ? ENTITIES.reduce((n, e) => n + (plan.stats[e]?.warnings ?? 0), 0) : 0;

  if (forcedLoading && !plan) {
    return (
      <>
        <style>{fluticsShellCss(token, 'imp-root')}</style>
        <div className="imp-root inv-root" style={fluticsPageMainStyle(mobile)}>
          <PageHeader title={<AppSwitcherPopover><span style={{ cursor: 'pointer' }}>{t('Import')}</span></AppSwitcherPopover>} />
          <Panel title={t('2 · Analysis')}>
            <Typography.Text>{t('Loading file analysis…')}</Typography.Text>
            <PageSkeleton />
          </Panel>
        </div>
      </>
    );
  }

  return (
    <>
      <style>{fluticsShellCss(token, 'imp-root')}</style>
      <div className="imp-root inv-root" style={fluticsPageMainStyle(mobile)}>
        <PageHeader title={<AppSwitcherPopover><span style={{ cursor: 'pointer' }}>{t('Import')}</span></AppSwitcherPopover>} />

        <Steps
          size="small"
          current={step}
          style={{ marginBottom: 20, maxWidth: '100%' }}
          items={[
            { title: t('Source'), description: mobile ? undefined : t('CSV files') },
            { title: t('Analysis'), description: mobile ? undefined : t('Preview and mapping') },
            { title: t('Import'), description: mobile ? undefined : t('Progress and result') },
          ]}
        />

        {planError && (
          <Alert type="error" showIcon message={planError} style={{ marginBottom: 16 }} closable onClose={() => setPlanError(null)} />
        )}
        {historyWarning && (
          <Alert type="warning" showIcon message={historyWarning} style={{ marginBottom: 16 }} closable onClose={() => setHistoryWarning(null)} />
        )}

        {step === 0 && (
        <Panel title={t('1 · Source and files')} style={{ marginBottom: 16 }}>
          <Space direction="vertical" style={{ width: '100%' }} size="middle">
            <div style={{ maxWidth: 360, minWidth: 0 }}>
              <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 4, fontSize: 13 }}>
                {t('Column preset')}
              </Typography.Text>
              <Select
                style={{ width: '100%' }}
                value={preset}
                disabled={running || previewLoading}
                onChange={setPreset}
                options={[
                  { value: 'dolibarr', label: 'Dolibarr (CSV)' },
                  { value: 'generic', label: t('Generic CSV') },
                ]}
              />
            </div>
            <Typography.Text type="secondary" style={{ display: 'block', fontSize: 13 }}>
              {t('Suggested order: Customers → Contacts → Products → Opening stock → Suppliers → Quotes → Orders → Invoices → Payments → Supplier bills')}
            </Typography.Text>
            <Row gutter={[12, 16]}>
              {ENTITIES.map((entity) => (
                <Col xs={24} md={12} key={entity}>
                  <EntityZone entity={entity} showTemplate={preset === 'dolibarr'} value={csvText[entity]} disabled={running || previewLoading} onChange={(v) => updateCsv(entity, v)} />
                </Col>
              ))}
            </Row>
            {planStale && <Typography.Text type="secondary">{t('Data changed — analyze again before importing.')}</Typography.Text>}
          </Space>
        </Panel>
        )}

        {step === 1 && (previewLoading || plan) && (
          <Panel title={t('2 · Analysis')} style={{ marginBottom: 16 }}>
            {previewLoading ? (
              <PageSkeleton />
            ) : plan ? (
              <>
                <StatGrid>
                  <StatTile label={t('New')} value={totalNew} tone={totalNew ? 'success' : undefined} hint={t('to create')} />
                  <StatTile label={t('Update')} value={totalUpd} tone={totalUpd ? 'primary' : undefined} hint={t('already in the workspace')} />
                  <StatTile label={t('Warnings')} value={totalWarn} tone={totalWarn ? 'warning' : undefined} hint={t('review first')} />
                  <StatTile label={t('Errors')} value={totalErr} tone={totalErr ? 'danger' : undefined} hint={t('block writing')} />
                </StatGrid>
                <Row gutter={[12, 12]} style={{ marginTop: 16 }}>
                  {ENTITIES.map((entity) => {
                    const s = plan.stats[entity];
                    if (!s.new && !s.existing && !s.errors && !s.warnings) return null;
                    return (
                      <Col xs={12} sm={8} md={8} lg={4} key={entity}>
                        <div style={{ border: `1px solid ${token.colorBorderSecondary}`, borderRadius: 10, padding: '10px 12px', minWidth: 0 }}>
                          <Typography.Text strong style={{ fontSize: 13 }}>
                            {ENTITY_LABEL[entity]}
                          </Typography.Text>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginTop: 8, fontSize: 12 }}>
                            <span>
                              {t('New')} <b style={tabular}>{s.new}</b>
                            </span>
                            <span>
                              {t('Upd.')} <b style={tabular}>{s.existing}</b>
                            </span>
                            <span>
                              {t('Warnings')} <b style={tabular}>{s.warnings}</b>
                            </span>
                            <span>
                              {t('Errors')} <b style={tabular}>{s.errors}</b>
                            </span>
                          </div>
                        </div>
                      </Col>
                    );
                  })}
                </Row>

                <Collapse
                  style={{ marginTop: 16 }}
                  items={ENTITIES.flatMap((entity) => {
                    const map = plan.columnMap[entity];
                    if (!map) return [];
                    const headers = tables[entity]?.headers ?? [];
                    const fields = Object.keys(map) as FieldId[];
                    return [
                      {
                        key: entity,
                        label: mappingPanelLabel(entity, map),
                        children: (
                          <Row gutter={[8, 8]}>
                            {fields.map((field) => (
                              <Col xs={24} sm={12} key={field}>
                                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                                  {FIELD_LABEL[field]}
                                </Typography.Text>
                                <Select
                                  style={{ width: '100%' }}
                                  allowClear
                                  disabled={running}
                                  placeholder={t('CSV column')}
                                  value={
                                    overrides[entity]?.[field] !== undefined
                                      ? overrides[entity]![field] || undefined
                                      : (map[field] ?? undefined)
                                  }
                                  onChange={(v) =>
                                    setOverrides((o) => ({
                                      ...o,
                                      [entity]: { ...o[entity], [field]: v ?? '' },
                                    }))
                                  }
                                  options={headers.filter((h) => h !== '').map((h) => ({ value: h, label: h }))}
                                />
                              </Col>
                            ))}
                          </Row>
                        ),
                      },
                    ];
                  })}
                />

                {rowPreview.length > 0 && (
                  <>
                    <Table
                      style={{ marginTop: 16 }}
                      size="small"
                      pagination={{ pageSize: 8 }}
                      scroll={{ x: 'max-content' }}
                      rowKey={(r) => `${r.entity}-${r.line}`}
                      dataSource={rowPreview}
                      columns={[
                        { title: t('Entity'), dataIndex: 'entity', render: (v: EntityId) => ENTITY_LABEL[v] },
                        { title: t('Line'), dataIndex: 'line', width: 64, align: 'right' as const },
                        {
                          title: t('Status'),
                          dataIndex: 'classification',
                          render: (v: string) => {
                            const c = CLASS_LABEL[v] ?? { label: v, tone: 'neutral' as const };
                            return <Pill tone={c.tone}>{c.label}</Pill>;
                          },
                        },
                        {
                          title: t('Messages'),
                          dataIndex: 'messages',
                          render: (msgs: { level: string; text: string }[]) =>
                            msgs.map((m, i) => (
                              <RowMsg key={i} level={m.level} text={m.text} err={token.colorError} warn={token.colorWarning} />
                            )),
                        },
                      ]}
                    />
                    {hiddenMessages > 0 && (
                      <Typography.Text type="secondary">{t('… and {{n}} more row(s) with messages.', { n: hiddenMessages })}</Typography.Text>
                    )}
                  </>
                )}

                {hasProductsInPlan && (
                  <div style={{ marginTop: 16 }}>
                    <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 8, fontSize: 12 }}>
                      {t('Existing stock items (same SKU)')}
                    </Typography.Text>
                    <Radio.Group
                      optionType="button"
                      buttonStyle="solid"
                      size="small"
                      disabled={running}
                      value={itemMode}
                      onChange={(e) => setItemMode(e.target.value)}
                      options={[
                        { label: t('Skip'), value: 'skip' },
                        { label: t('Update'), value: 'update' },
                      ]}
                    />
                  </div>
                )}

                <Space style={{ marginTop: 16 }} wrap>
                  <Button type="primary" disabled={running || !refs || !plan.rows.some((r) => r.classification !== 'error')} onClick={commit}>
                    {t('Import valid rows')}
                  </Button>
                  <Button icon={<ReloadOutlined />} onClick={runPreview} disabled={running}>
                    {t('Refresh analysis')}
                  </Button>
                  {previewErrorCount > 0 && (
                    <Button icon={<DownloadOutlined />} onClick={() => void exportErrorsCsv()}>
                      {t('Export errors (CSV)')}
                    </Button>
                  )}
                </Space>
              </>
            ) : null}
          </Panel>
        )}

        {step === 0 && !plan && !previewLoading && !hasInput && (
          <EmptyState
            icon={<FileTextOutlined />}
            title={t('No files yet')}
            description={t('Add at least one CSV of customers, products, or invoices to start the analysis.')}
          />
        )}

        {step === 2 && (running || result) && (
          <Panel title={t('3 · Import')} style={{ marginBottom: 16 }}>
            {running && <Progress percent={progress} status="active" style={{ marginBottom: 12 }} />}
            {result && (
              <>
                <StatGrid>
                  <StatTile label={t('Created')} value={result.created} tone="success" />
                  <StatTile label={t('Updated')} value={result.updated} tone="primary" />
                  <StatTile label={t('Skipped in preview')} value={result.skipped} />
                  <StatTile label={t('Write failures')} value={result.failed} tone={result.failed ? 'danger' : undefined} />
                </StatGrid>
                {hasProductsInPlan && (
                  <div style={{ marginTop: 8 }}>
                    <StatGrid>
                      <StatTile label={t('Stock · created')} value={result.items.created} tone="success" />
                      <StatTile label={t('Stock · updated')} value={result.items.updated} tone="primary" />
                      <StatTile label={t('Stock · skipped')} value={result.items.skipped} />
                      <StatTile
                        label={t('Stock · failed')}
                        value={result.items.failed}
                        tone={result.items.failed ? 'danger' : undefined}
                      />
                    </StatGrid>
                  </div>
                )}
                <Space style={{ marginTop: 12 }} wrap>
                  <Button icon={<ReloadOutlined />} disabled={running} onClick={startNewImport}>
                    {t('New import')}
                  </Button>
                  {result.errors.length > 0 && (
                    <Button icon={<DownloadOutlined />} onClick={() => void exportErrorsCsv()}>
                      {t('Export errors (CSV)')}
                    </Button>
                  )}
                </Space>
              </>
            )}
          </Panel>
        )}

        <div style={{ marginTop: 16, marginBottom: mobile ? 72 : 16, display: 'flex', gap: 8, justifyContent: 'space-between', ...(mobile ? { position: 'sticky', bottom: 0, padding: '12px 0', background: token.colorBgLayout, zIndex: 5 } : {}) }}>
          <Button disabled={step === 0 || running} onClick={() => setStep((s) => Math.max(0, s - 1))}>
            {t('Back')}
          </Button>
          {step === 0 && (
            <Button type="primary" disabled={!hasInput || previewLoading || running || forcedError} loading={previewLoading} onClick={() => void runPreview()}>
              {t('Continue')}
            </Button>
          )}
          {step === 1 && plan && (
            <Button type="primary" icon={<CloudUploadOutlined />} disabled={running || !refs || !plan.rows.some((r) => r.classification !== 'error')} onClick={commit}>
              {t('Import')}
            </Button>
          )}
        </div>

        <Panel title={t('Recent history')} padded={false} style={{ overflow: 'hidden' }}>
          {history.loading ? (
            <div style={{ padding: 16 }}>
              <PageSkeleton />
            </div>
          ) : history.error ? (
            <ErrorState title={t('Could not load history')} onRetry={() => void history.refetch()} />
          ) : !history.rows.length ? (
            <EmptyState title={t('No imports recorded')} description={t('After you complete an import, the summary appears here.')} />
          ) : (
            <Table
              size="small"
              pagination={false}
              rowKey="id"
              scroll={{ x: 'max-content' }}
              dataSource={history.rows}
              columns={[
                { title: t('When'), dataIndex: 'created_at', render: (v: string) => formatDate(v, { dateStyle: 'short', timeStyle: 'short' }) },
                { title: t('Source'), dataIndex: 'source' },
                {
                  title: t('Status'),
                  dataIndex: 'status',
                  render: (v: string) => <Pill tone={v === 'completed' ? 'success' : 'danger'}>{RUN_STATUS_LABEL[v] ?? v}</Pill>,
                },
                {
                  title: t('Summary'),
                  dataIndex: 'summary_json',
                  align: 'right' as const,
                  render: (v: {
                    created?: number;
                    updated?: number;
                    failed?: number;
                    skipped?: number;
                    items?: { created?: number; updated?: number; skipped?: number; failed?: number };
                  }) =>
                    v ? (
                      <span style={tabular}>
                        {t('{{created}} new · {{updated}} upd. · {{skipped}} skip. · {{failed}} failures', { created: v.created ?? 0, updated: v.updated ?? 0, skipped: v.skipped ?? 0, failed: v.failed ?? 0 })}
                        {v.items &&
                        (v.items.created || v.items.updated || v.items.skipped || v.items.failed) ? (
                          <>
                            <br />
                            {t('stk {{created}} created · {{updated}} upd. · {{skipped}} skip. · {{failed}} failures', { created: v.items.created ?? 0, updated: v.items.updated ?? 0, skipped: v.items.skipped ?? 0, failed: v.items.failed ?? 0 })}
                          </>
                        ) : null}
                      </span>
                    ) : (
                      '—'
                    ),
                },
              ]}
            />
          )}
        </Panel>
      </div>
    </>
  );
}

export default function ImportApp() {
  const locale = useLocale();
  return (
    <ConfigProvider key={locale} locale={antdLocale(locale)} form={{ validateMessages: validateMessages(locale) }}>
      <App>
        <ImportAppBody />
      </App>
    </ConfigProvider>
  );
}

function RowMsg({ level, text, err, warn }: { level: string; text: string; err: string; warn: string }) {
  return <div style={{ color: level === 'error' ? err : warn, fontSize: 12, margin: '2px 0' }}>{text}</div>;
}
