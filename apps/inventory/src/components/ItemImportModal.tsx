import { useMemo, useRef, useState } from 'react';
import { Button, Modal, Segmented, Select, Space, Steps, Table, Typography, Upload, theme } from 'antd';
import { DownloadOutlined, InboxOutlined } from '@ant-design/icons';
import { action, query, toast } from '@flutics/sdk';
import { Panel, Pill, StatGrid, StatTile, tabular } from './ui';
import { friendlyError, parseCsv, useBreakpoint } from '../flutics-ui';
import { exportCsv } from '../utils/exportCsv';
import {
  ITEM_IMPORT_FIELDS,
  autoMap,
  buildRows,
  chunk,
  mergeImportResults,
  parseActionResult,
  type ItemImportActionResult,
  type ItemImportField,
} from '../utils/itemImport';

type Props = {
  open: boolean;
  onClose: () => void;
  onDone: () => void;
};

const MAX_ROWS = 5000;
type ImportMode = 'skip' | 'update';

export function ItemImportModal({ open, onClose, onDone }: Props) {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(390);
  const [step, setStep] = useState(0);
  const [fileName, setFileName] = useState('');
  const [csvRows, setCsvRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<Record<string, ItemImportField | null>>({});
  const [mode, setMode] = useState<ImportMode>('skip');
  const [running, setRunning] = useState(false);
  const idsRef = useRef<{ sig: string; ids: string[] }>({ sig: '', ids: [] });
  const [result, setResult] = useState<ItemImportActionResult | null>(null);

  const headers = useMemo(() => Object.keys(csvRows[0] ?? {}), [csvRows]);
  const built = useMemo(() => buildRows(csvRows, mapping), [csvRows, mapping]);
  const missing = ITEM_IMPORT_FIELDS.filter((f) => f.required && !Object.values(mapping).includes(f.key));
  const validCount = built.rows.length;
  const errorCount = built.errors.length;

  const reset = () => {
    setStep(0);
    setFileName('');
    setCsvRows([]);
    setMapping({});
    setMode('skip');
    setResult(null);
  };

  const loadFile = (text: string, name: string) => {
    const parsed = parseCsv(text);
    if (!parsed.length) {
      toast('Nenhuma linha encontrada. A primeira linha deve ter os nomes das colunas.', 'error');
      return;
    }
    if (parsed.length > MAX_ROWS) {
      toast(`O arquivo tem ${parsed.length} linhas; o limite é ${MAX_ROWS}.`, 'error');
      return;
    }
    setCsvRows(parsed);
    setMapping(autoMap(Object.keys(parsed[0])));
    setResult(null);
    setFileName(name);
    setStep(1);
  };

  const close = () => {
    if (running) return;
    const done = step === 2 && result;
    reset();
    onClose();
    if (done) onDone();
  };

  const doImport = async () => {
    if (!built.rows.length) return;
    setRunning(true);
    try {
      const batches = chunk(built.rows, 500);
      // Same ids on retry so batches that already committed are not applied twice.
      const sig = JSON.stringify([mode, built.rows]);
      if (idsRef.current.sig !== sig) idsRef.current = { sig, ids: batches.map(() => crypto.randomUUID()) };
      const parts: ItemImportActionResult[] = [];
      for (const [bi, batch] of batches.entries()) {
        const importId = idsRef.current.ids[bi];
        await action('import_items', { import_id: importId, rows: batch, mode });
        const res = await query('item_import_result', { import_id: importId });
        const row = res.rows[0];
        if (!row) {
          throw new Error('Não foi possível ler o resultado da importação. Tente novamente.');
        }
        parts.push(parseActionResult(row));
      }
      setResult(mergeImportResults(parts));
      setStep(2);
    } catch (err) {
      onDone(); // some batches may already be saved; refresh the list
      Modal.error({ title: 'Importação não concluída', content: `${friendlyError(err)} Tentar de novo é seguro: lotes já gravados não são repetidos.` });
    } finally {
      setRunning(false);
    }
  };

  const previewRows = csvRows.slice(0, 5).map((r, i) => ({ key: i, ...r }));

  return (
    <Modal
      open={open}
      title="Importar CSV"
      width={mobile ? '100%' : 960}
      style={mobile ? { top: 8, maxWidth: '100vw', paddingBottom: 0 } : undefined}
      styles={{ body: { maxHeight: mobile ? 'calc(100vh - 120px)' : 'min(75vh, 720px)', overflowY: 'auto' } }}
      onCancel={close}
      closable={!running}
      maskClosable={!running}
      keyboard={!running}
      footer={null}
      destroyOnClose
    >
      <Steps
        size="small"
        current={step}
        direction={mobile ? 'vertical' : 'horizontal'}
        responsive={false}
        style={{ marginBottom: 16, maxWidth: '100%' }}
        items={[{ title: 'Arquivo' }, { title: 'Colunas' }, { title: 'Resultado' }]}
      />

      {step === 0 && (
        <Panel>
          <Upload.Dragger
            accept=".csv,text/csv"
            maxCount={1}
            showUploadList={false}
            beforeUpload={async (file) => {
              loadFile(await file.text(), file.name);
              return false;
            }}
          >
            <p style={{ fontSize: 28, margin: 0, color: token.colorTextSecondary }}>
              <InboxOutlined />
            </p>
            <p style={{ fontWeight: 600, margin: '8px 0 2px' }}>Arraste o CSV ou clique para escolher</p>
            <p style={{ color: token.colorTextSecondary, margin: 0, fontSize: 13 }}>
              Separador ; ou ,, UTF-8, até {MAX_ROWS} linhas. SKU e nome são obrigatórios.
            </p>
          </Upload.Dragger>
          <Button
            type="link"
            icon={<DownloadOutlined />}
            style={{ marginTop: 12, padding: 0 }}
            onClick={() => void exportCsv('modelo-itens.csv', ['sku', 'nome', 'unidade', 'categoria', 'custo'], [])}
          >
            Baixar modelo
          </Button>
        </Panel>
      )}

      {step === 1 && (
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Typography.Text type="secondary">
            {fileName} · {csvRows.length} linha{csvRows.length === 1 ? '' : 's'}
          </Typography.Text>
          {missing.length > 0 && (
            <Typography.Text type="danger">Relacione as colunas obrigatórias: {missing.map((f) => f.label).join(', ')}</Typography.Text>
          )}
          <Table
            rowKey="h"
            size="small"
            pagination={false}
            scroll={{ x: 560 }}
            dataSource={headers.map((h) => ({ h }))}
            columns={[
              { title: 'Coluna', dataIndex: 'h', width: 160 },
              {
                title: 'Importar como',
                render: (_, { h }: { h: string }) => (
                  <Select
                    style={{ width: '100%', maxWidth: 240 }}
                    value={mapping[h] ?? 'ignore'}
                    onChange={(v) => setMapping({ ...mapping, [h]: v === 'ignore' ? null : (v as ItemImportField) })}
                    options={[
                      { value: 'ignore', label: 'Ignorar' },
                      ...ITEM_IMPORT_FIELDS.map((f) => ({
                        value: f.key,
                        label: f.required ? `${f.label} (obrigatório)` : f.label,
                        disabled: Object.entries(mapping).some(([k, val]) => val === f.key && k !== h),
                      })),
                    ]}
                  />
                ),
              },
            ]}
          />
          <Panel title="Prévia (5 primeiras linhas)" padded={false}>
            <Table
              size="small"
              pagination={false}
              scroll={{ x: 'max-content' }}
              dataSource={previewRows}
              columns={headers.map((h) => ({ title: h, dataIndex: h, ellipsis: true }))}
            />
          </Panel>
          <Space wrap>
            <Pill tone="success">Válidas: {validCount}</Pill>
            <Pill tone={errorCount ? 'danger' : 'neutral'}>Com erro: {errorCount}</Pill>
          </Space>
          {errorCount > 0 && (
            <Table
              size="small"
              pagination={false}
              scroll={{ x: 400 }}
              rowKey="row"
              dataSource={built.errors.slice(0, 20)}
              columns={[
                { title: 'Linha', dataIndex: 'row', width: 70, render: (n: number) => <span style={tabular}>{n}</span> },
                { title: 'Mensagem', dataIndex: 'message' },
              ]}
            />
          )}
          <div>
            <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>
              Itens já cadastrados
            </Typography.Text>
            <Segmented<ImportMode>
              value={mode}
              onChange={setMode}
              options={[
                { value: 'skip', label: 'Ignorar existentes' },
                { value: 'update', label: 'Atualizar existentes' },
              ]}
            />
          </div>
          <Space style={{ justifyContent: 'flex-end', width: '100%' }}>
            <Button onClick={() => setStep(0)}>Trocar arquivo</Button>
            <Button type="primary" disabled={missing.length > 0 || validCount === 0 || running} loading={running} onClick={() => void doImport()}>
              Importar
            </Button>
          </Space>
        </Space>
      )}

      {step === 2 && result && (
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <StatGrid min={140}>
            <StatTile label="Importados" value={result.imported} tone="success" />
            <StatTile label="Atualizados" value={result.updated} tone="info" />
            <StatTile label="Ignorados" value={result.skipped} />
            <StatTile label="Erros" value={result.errors.length} tone={result.errors.length ? 'danger' : undefined} />
          </StatGrid>
          {result.errors.length > 0 && (
            <Table
              size="small"
              scroll={{ x: 400 }}
              pagination={result.errors.length > 25 ? { pageSize: 25 } : false}
              rowKey={(r) => `${r.row}-${r.message}`}
              dataSource={result.errors}
              columns={[
                { title: 'Linha', dataIndex: 'row', width: 70, render: (n: number) => <span style={tabular}>{n}</span> },
                { title: 'Mensagem', dataIndex: 'message' },
              ]}
            />
          )}
          <Button type="primary" onClick={close} block={mobile}>
            Fechar
          </Button>
        </Space>
      )}
    </Modal>
  );
}