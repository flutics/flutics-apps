import { useState } from 'react';
import { Button, DatePicker, Form, Input, Modal, Popconfirm, Table, Tabs, Tooltip, theme } from 'antd';
import dayjs from 'dayjs';
import { RollbackOutlined, StarFilled, StarOutlined, SwapOutlined } from '@ant-design/icons';
import { Link, navigateApp, useQuery } from '@flutics/sdk';
import { EmptyState, Meter, PageHeader, Panel, Pill, Sku, StatGrid, StatTile, queryFallback, tabular } from '../components/ui';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { saveField, useRun } from '../hooks/useRun';
import { InlineField } from '../flutics-ui';
import { ITEM_KIND, MOVEMENT_KIND, RESERVATION_STATUS, formatQty, relativeTime, type Tone } from '../utils/labels';
import { formatMinor } from '../utils/money';

type Row = Record<string, unknown>;

export function ItemPage({ itemId }: { itemId: string }) {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const detail = useQuery<Row>('item_detail', { item_id: itemId });
  const balances = useQuery<Row>('item_balances', { item_id: itemId });
  const movements = useQuery<Row>('item_movements', { item_id: itemId });
  const reservations = useQuery<Row>('item_reservations', { item_id: itemId });
  const suppliers = useQuery<Row>('item_suppliers', { item_id: itemId });
  const lots = useQuery<Row>('lots_list', { item_id: itemId, limit: 200 });
  const { run, busy } = useRun();
  const [lotModal, setLotModal] = useState(false);
  const [lotForm] = Form.useForm();
  const row = detail.rows[0];

  const fallback = queryFallback(detail, 'Item');
  if (fallback) return fallback;
  if (!row)
    return (
      <Panel>
        <EmptyState title="Item não encontrado" description="Ele pode ter sido removido ou o link está incorreto." action={{ label: 'Voltar ao estoque', onClick: () => navigateApp('/') }} />
      </Panel>
    );

  const uom = String(row.uom ?? '');
  const sum = (k: string) => balances.rows.reduce((acc, b) => acc + Number(b[k] ?? 0), 0);
  const onHand = sum('on_hand');
  const reserved = sum('reserved');
  const available = sum('available');
  const min = Number(row.min_qty ?? 0);
  const tone: Tone = available <= 0 && min > 0 ? 'danger' : available < min ? 'warning' : 'success';
  const situation = tone === 'danger' ? 'Sem disponível' : tone === 'warning' ? 'Abaixo do mínimo' : 'Normal';
  const reversed = new Set(movements.rows.map((m) => m.reverses_id).filter(Boolean));
  const activeRes = reservations.rows.filter((r) => r.status === 'active').length;
  const qtyCell = (v: unknown) => <span style={tabular}>{formatQty(Number(v))}</span>;

  const saveLot = async () => {
    const v = await lotForm.validateFields();
    const code = String(v.lot_code).trim();
    if (lots.rows.some((l) => l.lot_code === code)) {
      lotForm.setFields([{ name: 'lot_code', errors: ['Já existe um lote com este código'] }]);
      return;
    }
    const expires = v.expires_on ? (v.expires_on as dayjs.Dayjs).format('YYYY-MM-DD') : undefined;
    const res = await run(
      'save_lot',
      {
        item_id: itemId,
        lot_code: code,
        expires_on: expires ?? null,
        notes: v.notes ? String(v.notes).trim() : null,
      },
      { success: 'Lote salvo', refetch: [lots, balances] },
    );
    if (res) {
      lotForm.resetFields();
      setLotModal(false);
    }
  };

  const lotExpiryPill = (r: Row) => {
    if (r.expired) return <Pill tone="danger">vencido</Pill>;
    if (r.expiring_soon) return <Pill tone="warning">vence em breve</Pill>;
    return null;
  };

  return (
    <>
      <PageHeader
        back={{ to: '/', label: 'Estoque' }}
        title={String(row.name)}
        subtitle={
          <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <Sku>{String(row.sku)}</Sku>
            <span>{ITEM_KIND[String(row.kind)] ?? String(row.kind)}</span>
            {row.category ? <span>· {String(row.category)}</span> : null}
            <Pill tone={tone}>{situation}</Pill>
          </span>
        }
        extra={
          <Button type="primary" icon={<SwapOutlined />} onClick={() => navigateApp('/movimentar', `?item=${encodeURIComponent(itemId)}`)}>
            Movimentar este item
          </Button>
        }
      />

      <StatGrid min={mobile ? 150 : 170}>
        <StatTile label="Em estoque" value={formatQty(onHand, uom)} hint={`${balances.rows.length} ${balances.rows.length === 1 ? 'local' : 'locais'}`} />
        <StatTile label="Reservado" value={formatQty(reserved, uom)} hint={`${activeRes} ${activeRes === 1 ? 'reserva ativa' : 'reservas ativas'}`} />
        <StatTile
          label="Disponível"
          value={formatQty(available, uom)}
          tone={tone === 'success' ? undefined : tone}
          hint={<Meter value={available} min={min} tone={tone} />}
        />
        <StatTile label="Mínimo · recompra" value={formatQty(min, uom)} hint={`lote de recompra ${formatQty(Number(row.reorder_qty ?? 0), uom)}`} />
        {!mobile && (
          <StatTile
            label="Fornecedor preferido"
            value={<span style={{ fontSize: 16, lineHeight: '32px', fontWeight: 600 }}>{row.preferred_supplier ? String(row.preferred_supplier) : '—'}</span>}
            hint={row.std_cost_minor ? `custo padrão ${formatMinor(Number(row.std_cost_minor))}` : 'sem custo padrão'}
          />
        )}
      </StatGrid>

      <Panel
        title="Lotes"
        extra={
          <Button size="small" type="primary" onClick={() => setLotModal(true)} loading={busy === 'save_lot'}>
            Novo lote
          </Button>
        }
      >
        {lots.error ? (
          <EmptyState title="Não foi possível carregar os lotes" description="Tente novamente em instantes." />
        ) : lots.loading && !lots.rows.length ? (
          <div style={{ color: token.colorTextSecondary, fontSize: 13 }}>Carregando…</div>
        ) : lots.rows.length === 0 ? (
          <EmptyState title="Nenhum lote" description="Cadastre um lote para rastrear validade e saldo por código." action={{ label: 'Novo lote', onClick: () => setLotModal(true) }} />
        ) : (
          <Table<Row>
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={lots.rows}
            scroll={mobile ? undefined : { x: 520 }}
            columns={[
              { title: 'Código', dataIndex: 'lot_code', render: (v) => <span style={{ fontWeight: 600 }}>{String(v)}</span> },
              {
                title: 'Validade',
                dataIndex: 'expires_on',
                render: (v, r) => (
                  <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                    {v ? String(v).slice(0, 10).split('-').reverse().join('/') : '—'}
                    {lotExpiryPill(r)}
                  </span>
                ),
              },
              { title: 'Saldo', dataIndex: 'balance', align: 'right', render: (v) => <b style={tabular}>{formatQty(Number(v), uom)}</b> },
              { title: 'Observações', dataIndex: 'notes', responsive: ['md'], ellipsis: true, render: (v) => (v ? String(v) : '—') },
            ]}
          />
        )}
      </Panel>

      <Modal
        open={lotModal}
        title="Novo lote"
        okText="Salvar"
        cancelText="Cancelar"
        onOk={saveLot}
        onCancel={() => { lotForm.resetFields(); setLotModal(false); }}
        confirmLoading={busy === 'save_lot'}
        destroyOnHidden
      >
        <Form form={lotForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="lot_code" label="Código" rules={[{ required: true, whitespace: true, message: 'Informe o código' }]}>
            <Input maxLength={80} placeholder="Ex.: L2025-042" />
          </Form.Item>
          <Form.Item name="expires_on" label="Validade (opcional)">
            <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
          </Form.Item>
          <Form.Item name="notes" label="Observações (opcional)">
            <Input.TextArea maxLength={400} rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Panel padded={false}>
        <Tabs
          tabBarStyle={{ padding: '0 18px', marginBottom: 0 }}
          items={[
            {
              key: 'balances',
              label: `Saldos · ${balances.rows.length}`,
              children: (
                <Table<Row>
                  rowKey="id"
                  dataSource={balances.rows}
                  pagination={false}
                  scroll={mobile ? undefined : { x: 560 }}
                  locale={{ emptyText: 'Sem saldo em nenhum local.' }}
                  columns={[
                    { title: 'Local', dataIndex: 'location_name', render: (v, r) => <span style={{ fontWeight: 550 }}>{String(v)}{r.lot_key ? <span style={{ color: token.colorTextTertiary }}> · lote {String(r.lot_key)}</span> : null}</span> },
                    { title: 'Em estoque', dataIndex: 'on_hand', align: 'right', render: qtyCell },
                    { title: 'Reservado', dataIndex: 'reserved', align: 'right', responsive: ['sm'], render: qtyCell },
                    { title: 'Disponível', dataIndex: 'available', align: 'right', render: (v) => <b style={tabular}>{formatQty(Number(v), uom)}</b> },
                    { title: 'Última mov.', dataIndex: 'last_movement_at', responsive: ['md'], render: (v) => <span style={{ color: token.colorTextSecondary }}>{relativeTime(v)}</span> },
                  ]}
                />
              ),
            },
            {
              key: 'movements',
              label: `Movimentações · ${movements.rows.length}`,
              children: (
                <Table<Row>
                  rowKey="id"
                  dataSource={movements.rows}
                  pagination={movements.rows.length > 20 ? { pageSize: 20, showSizeChanger: false } : false}
                  scroll={mobile ? undefined : { x: 720 }}
                  locale={{ emptyText: 'Nenhuma movimentação registrada.' }}
                  columns={[
                    { title: 'Quando', dataIndex: 'created_at', width: 130, render: (v) => <span style={{ color: token.colorTextSecondary }}>{relativeTime(v)}</span> },
                    {
                      title: 'Tipo',
                      dataIndex: 'kind',
                      render: (k: string, r) => (
                        <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                          <Pill tone={MOVEMENT_KIND[k]?.tone ?? 'neutral'}>{MOVEMENT_KIND[k]?.label ?? k}</Pill>
                          {r.reverses_id ? <Pill tone="neutral" dot={false}>estorno</Pill> : null}
                        </span>
                      ),
                    },
                    {
                      title: 'Qtd',
                      dataIndex: 'qty',
                      align: 'right',
                      render: (v, r) => {
                        const sign = MOVEMENT_KIND[String(r.kind)]?.sign ?? 0;
                        const s = r.reverses_id ? -sign : sign;
                        return <b style={tabular}>{s > 0 ? '+' : s < 0 ? '−' : ''}{formatQty(Math.abs(Number(v)), uom)}</b>;
                      },
                    },
                    { title: 'Origem → destino', key: 'route', responsive: ['md'], render: (_, r) => <span style={{ color: token.colorTextSecondary }}>{[r.from_location, r.to_location].filter(Boolean).join(' → ') || '—'}</span> },
                    { title: 'Nº', dataIndex: 'number', responsive: ['lg'], render: (v) => <Sku>{String(v)}</Sku> },
                    {
                      title: '',
                      key: 'act',
                      align: 'right',
                      width: 110,
                      render: (_, r) =>
                        // reverse_movement swaps from/to and keeps the kind, which only balances for transfers.
                        r.kind === 'transfer' && !r.reverses_id && !reversed.has(r.id) ? (
                          <Popconfirm
                            title="Estornar movimentação?"
                            description="Um lançamento reverso é criado no histórico."
                            okText="Estornar"
                            cancelText="Cancelar"
                            onConfirm={() => run('reverse_movement', { movement_id: r.id }, { success: 'Movimentação estornada', flushAlerts: true, refetch: [movements, balances], key: `rev:${String(r.id)}` })}
                          >
                            <Button size="small" type="text" icon={<RollbackOutlined />} loading={busy === `rev:${String(r.id)}`}>
                              Estornar
                            </Button>
                          </Popconfirm>
                        ) : reversed.has(r.id) ? (
                          <span style={{ fontSize: 12, color: token.colorTextTertiary }}>estornada</span>
                        ) : null,
                    },
                  ]}
                />
              ),
            },
            {
              key: 'reservations',
              label: `Reservas · ${reservations.rows.length}`,
              children: (
                <Table<Row>
                  rowKey="id"
                  dataSource={reservations.rows}
                  pagination={false}
                  locale={{ emptyText: 'Nenhuma reserva para este item.' }}
                  columns={[
                    { title: 'Pedido', dataIndex: 'order_number', render: (v) => <span style={{ fontWeight: 550 }}>{String(v ?? '—')}</span> },
                    { title: 'Qtd', dataIndex: 'qty', align: 'right', render: (v) => <b style={tabular}>{formatQty(Number(v), uom)}</b> },
                    { title: 'Status', dataIndex: 'status', render: (s: string) => <Pill tone={RESERVATION_STATUS[s]?.tone ?? 'neutral'}>{RESERVATION_STATUS[s]?.label ?? s}</Pill> },
                    { title: 'Criada', dataIndex: 'created_at', responsive: ['md'], render: (v) => <span style={{ color: token.colorTextSecondary }}>{relativeTime(v)}</span> },
                  ]}
                />
              ),
            },
            {
              key: 'suppliers',
              label: `Fornecedores · ${suppliers.rows.length}`,
              children: (
                <Table<Row>
                  rowKey="id"
                  dataSource={suppliers.rows}
                  pagination={false}
                  scroll={mobile ? undefined : { x: 620 }}
                  locale={{ emptyText: 'Nenhum fornecedor vinculado. Vincule um fornecedor para gerar minutas automáticas.' }}
                  columns={[
                    {
                      title: 'Fornecedor',
                      dataIndex: 'supplier',
                      render: (n, r) => (
                        <span>
                          <Link to={`/fornecedores/${String(r.supplier_id)}`} style={{ fontWeight: 600 }}>{String(n)}</Link>
                          {r.supplier_sku ? <span style={{ marginLeft: 8 }}><Sku>{String(r.supplier_sku)}</Sku></span> : null}
                        </span>
                      ),
                    },
                    { title: 'Preço', dataIndex: 'price_minor', align: 'right', render: (v, r) => <span style={tabular}><InlineField kind="money" label={`Preço de ${String(r.supplier)}`} align="right" currency={String(r.currency ?? 'BRL')} value={v == null ? null : Number(v)} onSave={(price_minor) => saveField('save_supplier_item', { supplier_id: r.supplier_id, item_id: itemId, price_minor }, [suppliers])} /></span> },
                    { title: 'Lote mín.', dataIndex: 'moq', align: 'right', responsive: ['sm'], render: (v, r) => <span style={tabular}><InlineField kind="number" label={`Lote mínimo de ${String(r.supplier)}`} align="right" min={0.0001} required suffix={uom} value={v == null ? null : Number(v)} onSave={(moq) => saveField('save_supplier_item', { supplier_id: r.supplier_id, item_id: itemId, moq }, [suppliers])} /></span> },
                    { title: 'Prazo (dias)', dataIndex: 'lead_time_days', align: 'right', responsive: ['md'], render: (v, r) => <span style={tabular}><InlineField kind="number" label={`Prazo de ${String(r.supplier)}`} align="right" value={v == null ? null : Number(v)} onSave={(lead_time_days) => saveField('save_supplier_item', { supplier_id: r.supplier_id, item_id: itemId, lead_time_days }, [suppliers])} /></span> },
                    {
                      title: 'Preferido',
                      dataIndex: 'preferred',
                      align: 'center',
                      width: 110,
                      render: (p: boolean, r) =>
                        p ? (
                          <Tooltip title="Fornecedor preferido">
                            <StarFilled style={{ color: token.colorWarning, fontSize: 16 }} aria-label="Preferido" />
                          </Tooltip>
                        ) : (
                          <Button
                            size="small"
                            type="text"
                            icon={<StarOutlined />}
                            loading={busy === `pref:${String(r.id)}`}
                            onClick={() => run('set_preferred_supplier', { item_id: itemId, supplier_item_id: r.id }, { success: 'Fornecedor preferido atualizado', refetch: [suppliers, detail], key: `pref:${String(r.id)}` })}
                          >
                            Preferir
                          </Button>
                        ),
                    },
                  ]}
                />
              ),
            },
          ]}
        />
      </Panel>
    </>
  );
}
