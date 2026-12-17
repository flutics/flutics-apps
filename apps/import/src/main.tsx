import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  ConfigProvider,
  Empty,
  Input,
  Modal,
  Progress,
  Row,
  Select,
  Space,
  Spin,
  Statistic,
  Table,
  Tag,
  theme,
  Typography,
} from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import { action, query, saveFile, useQuery, type FluticsError } from '@flutics/sdk';
import { ptBR } from './locale';
import {
  buildPlan,
  errorsToCsv,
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

const ENTITY_LABEL: Record<EntityId, string> = {
  customers: 'Clientes',
  contacts: 'Contatos',
  products: 'Produtos',
  invoices: 'Faturas',
  payments: 'Pagamentos',
};

const ENTITIES: EntityId[] = ['customers', 'contacts', 'products', 'invoices', 'payments'];

const RUN_STATUS_LABEL: Record<string, string> = {
  completed: 'Concluída',
  failed: 'Com falhas',
};

const MESSAGE_PREVIEW_LIMIT = 80;

const css = (t: ReturnType<typeof theme.useToken>['token']) => `
.imp-root{max-width:960px;margin:0 auto;padding:12px 16px 32px;font-family:system-ui,sans-serif;color:${t.colorText}}
.imp-title{margin:0 0 4px;font-size:1.35rem;font-weight:600}
.imp-sub{color:${t.colorTextSecondary};margin:0 0 16px;font-size:0.9rem}
.imp-card{margin-bottom:12px}
.imp-row-label{font-size:0.85rem;color:${t.colorTextSecondary};margin-bottom:4px}
.imp-msg{font-size:0.8rem;margin:2px 0}
@media (max-width:390px){.imp-root{padding:8px 10px 24px}}
`;

async function readFileText(file: File): Promise<string> {
  return decodeCsv(await file.arrayBuffer());
}

export default function ImportApp() {
  const { token } = theme.useToken();
  const [preset, setPreset] = useState<PresetId>('dolibarr');
  const [csvText, setCsvText] = useState<Record<EntityId, string>>({
    customers: '',
    contacts: '',
    products: '',
    invoices: '',
    payments: '',
  });
  const [overrides, setOverrides] = useState<ColumnOverrides>({});
  const [refs, setRefs] = useState<RefBundle | null>(null);
  const refsGeneration = useRef(0);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [historyWarning, setHistoryWarning] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);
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
    setResult(null);
    setPlanError(null);
  }, []);

  useEffect(() => {
    setOverrides({});
    invalidatePreview();
  }, [csvText, preset, invalidatePreview]);

  const runPreview = useCallback(async () => {
    setPreviewLoading(true);
    setPlanError(null);
    setResult(null);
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
      setPlanError((e as FluticsError).message ?? 'Não foi possível analisar os arquivos.');
    } finally {
      setPreviewLoading(false);
    }
  }, []);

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
      );
      setResult(res);
      try {
        const runStatus = res.failed || res.skipped ? 'failed' : 'completed';
        await action('record_import_run', {
          source: preset === 'dolibarr' ? 'dolibarr' : 'generic',
          status: runStatus,
          summary_json: { created: res.created, updated: res.updated, failed: res.failed, skipped: res.skipped },
          errors_json: res.errors,
        });
        setHistoryWarning(null);
        history.refetch();
      } catch {
        setHistoryWarning('A importação terminou, mas o histórico não foi gravado.');
      }
      if (hasInput) {
        const loaded = await fetchAllRefs({
          action: (id, args) => action(id, args),
          query: (id, args) => query(id, args),
        });
        setRefs(loaded);
      }
    } catch (e) {
      setPlanError((e as Error).message ?? 'Falha na importação.');
    } finally {
      setRunning(false);
    }
  }, [plan, preset, history, refs, hasInput]);

  const commit = useCallback(() => {
    if (!plan) return;
    Modal.confirm({
      title: 'Importar agora?',
      content: 'Os registros válidos serão gravados em Vendas, Faturamento e Estoque.',
      okText: 'Importar',
      cancelText: 'Cancelar',
      onOk: () => {
        void doImport();
      },
    });
  }, [plan, doImport]);

  const downloadErrors = useCallback(async () => {
    if (!result?.errors.length) return;
    const bytes = new TextEncoder().encode(`\uFEFF${errorsToCsv(result.errors)}`);
    await saveFile(bytes, { filename: 'erros-importacao.csv', contentType: 'text/csv;charset=utf-8' });
  }, [result]);

  const messageRows = plan?.rows.filter((r) => r.messages.length > 0) ?? [];
  const rowPreview = messageRows.slice(0, MESSAGE_PREVIEW_LIMIT);
  const hiddenMessages = Math.max(0, messageRows.length - MESSAGE_PREVIEW_LIMIT);

  const updateCsv = (entity: EntityId, value: string) => {
    setCsvText((s) => ({ ...s, [entity]: value }));
  };

  const planStale = hasInput && !refs && !previewLoading && !planError;

  return (
    <ConfigProvider locale={ptBR}>
      <style>{css(token)}</style>
      <div className="imp-root">
        <h1 className="imp-title">Importação</h1>
        <p className="imp-sub">CSV do Dolibarr ou colunas genéricas para clientes, contatos, produtos, faturas e pagamentos.</p>

        <Card size="small" className="imp-card" title="Origem">
          <Space direction="vertical" style={{ width: '100%' }} size="middle">
            <div>
              <div className="imp-row-label">Preset de colunas</div>
              <Select
                style={{ width: '100%', maxWidth: 320 }}
                value={preset}
                disabled={running || previewLoading}
                onChange={setPreset}
                options={[
                  { value: 'dolibarr', label: 'Dolibarr (CSV)' },
                  { value: 'generic', label: 'CSV genérico' },
                ]}
              />
            </div>
            {ENTITIES.map((entity) => (
              <div key={entity}>
                <div className="imp-row-label">{ENTITY_LABEL[entity]}</div>
                <Input.TextArea
                  rows={3}
                  value={csvText[entity]}
                  disabled={running || previewLoading}
                  onChange={(e) => updateCsv(entity, e.target.value)}
                  placeholder="Cole o CSV ou use o botão abaixo"
                />
                <Button
                  icon={<UploadOutlined />}
                  size="small"
                  style={{ marginTop: 6 }}
                  disabled={running || previewLoading}
                  onClick={() => {
                    const input = document.createElement('input');
                    input.type = 'file';
                    input.accept = '.csv,text/csv';
                    input.onchange = () => {
                      const file = input.files?.[0];
                      if (!file) return;
                      void readFileText(file).then((text) => updateCsv(entity, text));
                    };
                    input.click();
                  }}
                >
                  Arquivo
                </Button>
              </div>
            ))}
            <Button
              type="primary"
              disabled={!hasInput || previewLoading || running}
              loading={previewLoading}
              onClick={runPreview}
            >
              Simular importação
            </Button>
            {planStale && (
              <Typography.Text type="secondary">Dados alterados — simule de novo antes de importar.</Typography.Text>
            )}
          </Space>
        </Card>

        {planError && (
          <Alert type="error" showIcon message={planError} className="imp-card" closable onClose={() => setPlanError(null)} />
        )}
        {historyWarning && (
          <Alert type="warning" showIcon message={historyWarning} className="imp-card" closable onClose={() => setHistoryWarning(null)} />
        )}

        {previewLoading && (
          <div className="imp-card" style={{ textAlign: 'center', padding: 24 }}>
            <Spin />
          </div>
        )}

        {plan && !previewLoading && (
          <Card size="small" className="imp-card" title="Prévia (nada foi gravado)">
            <Row gutter={[8, 8]}>
              {ENTITIES.map((entity) => {
                const s = plan.stats[entity];
                if (!s.new && !s.existing && !s.errors && !s.warnings) return null;
                return (
                  <Col xs={12} sm={8} key={entity}>
                    <Card size="small">
                      <Typography.Text strong>{ENTITY_LABEL[entity]}</Typography.Text>
                      <Row gutter={4} style={{ marginTop: 8 }}>
                        <Col span={12}>
                          <Statistic title="Novos" value={s.new} valueStyle={{ fontSize: 16 }} />
                        </Col>
                        <Col span={12}>
                          <Statistic title="Atualizar" value={s.existing} valueStyle={{ fontSize: 16 }} />
                        </Col>
                        <Col span={12}>
                          <Statistic title="Avisos" value={s.warnings} valueStyle={{ fontSize: 14 }} />
                        </Col>
                        <Col span={12}>
                          <Statistic title="Erros" value={s.errors} valueStyle={{ fontSize: 14 }} />
                        </Col>
                      </Row>
                    </Card>
                  </Col>
                );
              })}
            </Row>

            {ENTITIES.map((entity) => {
              const map = plan.columnMap[entity];
              if (!map) return null;
              const headers = tables[entity]?.headers ?? [];
              const fields = Object.keys(map) as FieldId[];
              return (
                <div key={entity} style={{ marginTop: 12 }}>
                  <Typography.Text type="secondary">Mapeamento — {ENTITY_LABEL[entity]}</Typography.Text>
                  <Row gutter={[8, 8]} style={{ marginTop: 6 }}>
                    {fields.map((field) => (
                      <Col xs={24} sm={12} key={field}>
                        <div className="imp-row-label">{FIELD_LABEL[field]}</div>
                        <Select
                          style={{ width: '100%' }}
                          allowClear
                          disabled={running}
                          placeholder="Coluna do CSV"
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
                </div>
              );
            })}

            {rowPreview.length > 0 && (
              <>
                <Table
                  style={{ marginTop: 16 }}
                  size="small"
                  pagination={{ pageSize: 8 }}
                  rowKey={(r) => `${r.entity}-${r.line}`}
                  dataSource={rowPreview}
                  columns={[
                    { title: 'Entidade', dataIndex: 'entity', render: (v: EntityId) => ENTITY_LABEL[v] },
                    { title: 'Linha', dataIndex: 'line', width: 64 },
                    {
                      title: 'Situação',
                      dataIndex: 'classification',
                      render: (v: string) => (
                        <Tag color={v === 'error' ? 'error' : v === 'existing' ? 'blue' : 'green'}>
                          {v === 'error' ? 'Erro' : v === 'existing' ? 'Existente' : 'Novo'}
                        </Tag>
                      ),
                    },
                    {
                      title: 'Mensagens',
                      dataIndex: 'messages',
                      render: (msgs: { level: string; text: string }[]) =>
                        msgs.map((m, i) => (
                          <div key={i} className="imp-msg" style={{ color: m.level === 'error' ? token.colorError : token.colorWarning }}>
                            {m.text}
                          </div>
                        )),
                    },
                  ]}
                />
                {hiddenMessages > 0 && (
                  <Typography.Text type="secondary">… e mais {hiddenMessages} linha(s) com mensagens.</Typography.Text>
                )}
              </>
            )}

            <Space style={{ marginTop: 16 }} wrap>
              <Button
                type="primary"
                disabled={running || !refs || !plan.rows.some((r) => r.classification !== 'error')}
                onClick={commit}
              >
                Importar
              </Button>
              <Button onClick={runPreview} disabled={running}>
                Atualizar prévia
              </Button>
            </Space>
          </Card>
        )}

        {running && (
          <Card size="small" className="imp-card">
            <Progress percent={progress} status="active" />
          </Card>
        )}

        {result && (
          <Card size="small" className="imp-card" title="Resultado">
            <p>
              Criados: {result.created} · Atualizados: {result.updated} · Ignorados na prévia: {result.skipped} · Falhas na
              gravação: {result.failed}
            </p>
            {result.errors.length > 0 && (
              <Button size="small" onClick={downloadErrors}>
                Baixar CSV de erros
              </Button>
            )}
          </Card>
        )}

        <Card size="small" className="imp-card" title="Histórico">
          {history.loading && <Spin />}
          {history.error && <Alert type="error" message={history.error.message} />}
          {!history.loading && !history.rows.length && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />}
          {history.rows.length > 0 && (
            <Table
              size="small"
              pagination={false}
              rowKey="id"
              dataSource={history.rows}
              columns={[
                { title: 'Quando', dataIndex: 'created_at', render: (v: string) => new Date(v).toLocaleString('pt-BR') },
                { title: 'Origem', dataIndex: 'source' },
                {
                  title: 'Status',
                  dataIndex: 'status',
                  render: (v: string) => RUN_STATUS_LABEL[v] ?? v,
                },
                {
                  title: 'Resumo',
                  dataIndex: 'summary_json',
                  render: (v: { created?: number; updated?: number; failed?: number; skipped?: number }) =>
                    v
                      ? `${v.created ?? 0} novos, ${v.updated ?? 0} atualizados, ${v.skipped ?? 0} ignorados, ${v.failed ?? 0} falhas`
                      : '—',
                },
              ]}
            />
          )}
        </Card>
      </div>
    </ConfigProvider>
  );
}