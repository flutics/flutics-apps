import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Button, Col, Form, Input, InputNumber, Row, Select, theme } from 'antd';
import { ArrowDownOutlined, ArrowUpOutlined, CheckCircleFilled, ControlOutlined, NumberOutlined, SwapOutlined } from '@ant-design/icons';
import { Link, useAppRoute, useQuery } from '@flutics/sdk';
import { FirstLocation } from '../components/FirstLocation';
import { LotSelect } from '../components/LotSelect';
import { EmptyState, PageHeader, Panel, Pill, Sku, queryFallback, tabular, toneColors } from '../components/ui';
import { useBreakpoint, useDebounced } from '../hooks/useBreakpoint';
import { useRun } from '../hooks/useRun';
import { MOVEMENT_KIND, SITUATION, formatQty, relativeTime } from '../utils/labels';

type StockRow = { id: string; sku: string; name: string; uom: string; available: number; on_hand: number; situation: string };
type Loc = { id: string; name: string; code: string };

const KINDS = [
  { value: 'receipt', icon: <ArrowDownOutlined />, hint: 'Chegada de material', from: false, to: true },
  { value: 'issue', icon: <ArrowUpOutlined />, hint: 'Baixa para uso ou perda', from: true, to: false },
  { value: 'transfer', icon: <SwapOutlined />, hint: 'Entre dois locais', from: true, to: true },
  { value: 'adjustment', icon: <ControlOutlined />, hint: 'Acrescenta ao saldo', from: false, to: true },
  { value: 'count', icon: <NumberOutlined />, hint: 'Define o saldo contado', from: false, to: true },
] as const;

export function MovePage() {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const route = useAppRoute();
  const preset = new URLSearchParams(route.search).get('item') ?? undefined;
  const [form] = Form.useForm();
  const kind: string = Form.useWatch('kind', form) ?? 'receipt';
  const itemId: string | undefined = Form.useWatch('item_id', form);
  const [term, setTerm] = useState('');
  const itemRef = useRef<ComponentRef<typeof Select>>(null);
  const q = useDebounced(term.trim());
  const [picked, setPicked] = useState<StockRow | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const items = useQuery<StockRow>('stock_list', { q: q || undefined, limit: 20 });
  const locations = useQuery<Loc>('locations_list');
  // The form mounts only after locations load, so focus then.
  useEffect(() => { if (!locations.loading) itemRef.current?.focus(); }, [locations.loading]);
  const recent = useQuery<Record<string, unknown>>('movements_recent', { limit: 12 });
  const presetItem = useQuery<{ id: string; sku: string; name: string; uom: string }>('item_detail', { item_id: preset }, { enabled: Boolean(preset) });
  const { run, busy } = useRun();

  const meta = KINDS.find((k) => k.value === kind) ?? KINDS[0];
  const locOptions = locations.rows.map((l) => ({ value: l.id, label: l.name }));
  const options = useMemo(() => {
    const rows = [...items.rows];
    if (picked && !rows.some((r) => r.id === picked.id)) rows.unshift(picked);
    return rows;
  }, [items.rows, picked]);
  const item = options.find((r) => r.id === itemId) ?? (picked?.id === itemId ? picked : null);

  useEffect(() => {
    if (!preset || itemId) return;
    const d = presetItem.rows[0];
    if (!d) return;
    const hit = items.rows.find((r) => r.id === d.id);
    setPicked(hit ?? { id: d.id, sku: d.sku, name: d.name, uom: d.uom, available: NaN, on_hand: NaN, situation: '' });
    form.setFieldsValue({ kind: 'receipt', item_id: d.id });
  }, [preset, presetItem.rows, items.rows, itemId, form]);

  const pick = (id: string) => {
    const hit = options.find((r) => r.id === id) ?? null;
    setPicked(hit);
    form.setFieldsValue({ item_id: id, lot_id: undefined });
  };

  const fallback = queryFallback(locations, 'Movimentar');
  if (fallback) return fallback;
  if (!locations.rows.length) {
    return (
      <>
        <PageHeader title="Movimentar" subtitle="Entradas, saídas, transferências e contagens entram no histórico do item." />
        <FirstLocation locations={locations} />
      </>
    );
  }

  const onFinish = async (v: Record<string, unknown>) => {
    const payload: Record<string, unknown> = {
      kind: v.kind,
      item_id: v.item_id,
      from_location_id: meta.from ? v.from_location_id : undefined,
      to_location_id: meta.to ? v.to_location_id : undefined,
      qty: v.qty,
      reason: v.reason ? String(v.reason).trim() : undefined,
      client_ref: crypto.randomUUID(),
    };
    if (v.lot_id) payload.lot_id = v.lot_id;
    const res = await run(
      'post_movement',
      payload,
      { success: 'Movimentação registrada', flushAlerts: true, refetch: [recent, items] },
    );
    if (res) {
      setLast(`${MOVEMENT_KIND[String(v.kind)]?.label ?? ''} de ${formatQty(Number(v.qty), item?.uom)} · ${item?.sku ?? ''}`);
      form.setFieldsValue({ qty: undefined, reason: undefined, lot_id: undefined });
    }
  };

  return (
    <>
      <PageHeader title="Movimentar" subtitle="Entradas, saídas, transferências e contagens entram no histórico do item." />
      <Row gutter={[20, 20]}>
        <Col xs={24} lg={14}>
          <Panel>
            <Form form={form} layout="vertical" requiredMark={false} initialValues={{ kind: 'receipt' }} onFinish={onFinish}>
              <Form.Item name="kind" hidden>
                <Input />
              </Form.Item>
              <Form.Item label="Tipo de movimentação">
                <div role="radiogroup" style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${mobile ? 96 : 108}px, 1fr))`, gap: 8 }}>
                  {KINDS.map((k) => {
                    const on = kind === k.value;
                    const c = toneColors(token, MOVEMENT_KIND[k.value].tone);
                    return (
                      <button
                        key={k.value}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => form.setFieldValue('kind', k.value)}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: 12,
                          cursor: 'pointer',
                          font: 'inherit',
                          color: token.colorText,
                          border: `1px solid ${on ? token.colorPrimary : token.colorBorderSecondary}`,
                          background: on ? `${token.colorPrimary}12` : token.colorBgContainer,
                          boxShadow: on ? `0 0 0 3px ${token.colorPrimary}1f` : undefined,
                        }}
                      >
                        <span style={{ width: 26, height: 26, borderRadius: 8, display: 'grid', placeItems: 'center', background: c.bg, color: c.fg, marginBottom: mobile ? 6 : 8 }}>{k.icon}</span>
                        <div style={{ fontWeight: 600, fontSize: 13.5 }}>{MOVEMENT_KIND[k.value].label}</div>
                        {!mobile && <div style={{ fontSize: 11.5, color: token.colorTextTertiary, lineHeight: 1.35 }}>{k.hint}</div>}
                      </button>
                    );
                  })}
                </div>
              </Form.Item>

              <Form.Item name="item_id" label="Item" rules={[{ required: true, message: 'Escolha o item' }]}>
                <Select
                  ref={itemRef}
                  showSearch
                  size="large"
                  placeholder="Escaneie ou digite SKU / nome"
                  filterOption={false}
                  onSearch={setTerm}
                  onChange={pick}
                  onInputKeyDown={(e) => {
                    if (e.key !== 'Enter') return;
                    const exact = items.rows.find((r) => r.sku.toLowerCase() === term.trim().toLowerCase());
                    if (exact) pick(exact.id);
                  }}
                  loading={items.loading}
                  notFoundContent={items.loading ? 'Buscando…' : 'Nenhum item com esse SKU ou nome'}
                  optionLabelProp="label"
                  options={options.map((r) => ({
                    value: r.id,
                    label: `${r.sku} · ${r.name}`,
                    title: r.name,
                  }))}
                  optionRender={(o) => {
                    const r = options.find((x) => x.id === o.value);
                    if (!r) return o.label;
                    return (
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
                        <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          <Sku>{r.sku}</Sku> <span style={{ marginLeft: 6 }}>{r.name}</span>
                        </span>
                        <span style={{ ...tabular, fontSize: 12, color: token.colorTextSecondary, flexShrink: 0 }}>disp. {formatQty(r.available, r.uom)}</span>
                      </div>
                    );
                  }}
                />
              </Form.Item>

              {item && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', padding: '10px 12px', margin: '-8px 0 20px', borderRadius: 10, background: token.colorFillQuaternary, fontSize: 13 }}>
                  <Link to={`/item/${item.id}`} style={{ fontWeight: 600 }}>{item.name}</Link>
                  {Number.isFinite(item.on_hand) && (
                  <span style={{ ...tabular, color: token.colorTextSecondary, display: 'inline-flex', gap: 10, alignItems: 'center' }}>
                    em estoque {formatQty(item.on_hand, item.uom)} · disp. {formatQty(item.available, item.uom)}
                    {SITUATION[item.situation] && <Pill tone={SITUATION[item.situation].tone}>{SITUATION[item.situation].label}</Pill>}
                  </span>
                  )}
                </div>
              )}

              <Row gutter={12}>
                {meta.from && (
                  <Col xs={24} sm={meta.to ? 12 : 24}>
                    <Form.Item name="from_location_id" label="Local de saída" rules={[{ required: true, message: 'Escolha o local de saída' }]}>
                      <Select placeholder="Selecione" options={locOptions} />
                    </Form.Item>
                  </Col>
                )}
                {meta.to && (
                  <Col xs={24} sm={meta.from ? 12 : 24}>
                    <Form.Item
                      name="to_location_id"
                      label={kind === 'adjustment' || kind === 'count' ? 'Local' : 'Local de entrada'}
                      dependencies={['from_location_id']}
                      rules={[
                        { required: true, message: 'Escolha o local' },
                        ({ getFieldValue }) => ({
                          validator: (_, val) =>
                            kind === 'transfer' && val && val === getFieldValue('from_location_id') ? Promise.reject(new Error('Escolha um local diferente do de saída')) : Promise.resolve(),
                        }),
                      ]}
                    >
                      <Select placeholder="Selecione" options={locOptions} />
                    </Form.Item>
                  </Col>
                )}
              </Row>

              <Form.Item name="lot_id" label="Lote (opcional)">
                <LotSelect itemId={itemId} uom={item?.uom} />
              </Form.Item>

              <Row gutter={12}>
                <Col xs={24} sm={10}>
                  <Form.Item
                    name="qty"
                    label={kind === 'count' ? 'Quantidade contada' : 'Quantidade'}
                    extra={kind === 'adjustment' ? 'Para reduzir o saldo, use Saída ou Contagem.' : kind === 'count' ? 'Para zerar o saldo, registre uma Saída.' : undefined}
                    rules={[
                      { required: true, message: 'Informe a quantidade' },
                      {
                        validator: (_, v) => (v == null || v > 0 ? Promise.resolve() : Promise.reject(new Error('A quantidade deve ser maior que zero'))),
                      },
                    ]}
                  >
                    <InputNumber size="large" style={{ width: '100%' }} suffix={item?.uom || undefined} decimalSeparator="," />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={14}>
                  <Form.Item name="reason" label={kind === 'adjustment' || kind === 'count' ? 'Motivo' : 'Motivo (opcional)'} rules={kind === 'adjustment' || kind === 'count' ? [{ required: true, whitespace: true, message: 'Informe o motivo' }] : []}>
                    <Input size="large" maxLength={400} placeholder="Ex.: NF 4471, quebra no transporte…" />
                  </Form.Item>
                </Col>
              </Row>

              <Button type="primary" htmlType="submit" loading={busy === 'post_movement'} block size="large">
                Registrar {MOVEMENT_KIND[kind]?.label.toLowerCase()}
              </Button>
              {last && (
                <div style={{ marginTop: 12, fontSize: 13, color: toneColors(token, 'success').fg, display: 'flex', gap: 8, alignItems: 'center' }}>
                  <CheckCircleFilled /> {last} registrada.
                </div>
              )}
            </Form>
          </Panel>
        </Col>

        <Col xs={24} lg={10}>
          <Panel title="Movimentações recentes" padded={false}>
            {recent.rows.length === 0 ? (
              <EmptyState title="Nada por aqui ainda" description="As últimas movimentações do workspace aparecem aqui." />
            ) : (
              <div>
                {recent.rows.map((m, i) => {
                  const k = MOVEMENT_KIND[String(m.kind)];
                  return (
                    <div key={String(m.id)} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '12px 18px', borderTop: i ? `1px solid ${token.colorBorderSecondary}` : undefined }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                          <Sku>{String(m.sku)}</Sku>
                          <Pill tone={k?.tone ?? 'neutral'}>{k?.label ?? String(m.kind)}</Pill>
                        </div>
                        <div style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {relativeTime(m.created_at)} · {String(m.number)}
                          {m.reason ? ` · ${String(m.reason)}` : ''}
                        </div>
                      </div>
                      <b style={{ ...tabular, whiteSpace: 'nowrap' }}>
                        {k?.sign === 1 ? '+' : k?.sign === -1 ? '−' : ''}
                        {formatQty(Math.abs(Number(m.qty)))}
                      </b>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        </Col>
      </Row>
    </>
  );
}
