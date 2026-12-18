import { useState } from 'react';
import { Button, Col, Form, Input, Modal, Rate, Row, Segmented, Select, Table, Tabs, theme } from 'antd';
import { GlobalOutlined, MailOutlined, PhoneOutlined, PlusOutlined, SearchOutlined, ShopOutlined, StarFilled } from '@ant-design/icons';
import { Link, navigateApp, useAppRoute, useQuery } from '@flutics/sdk';
import { Avatar, EmptyState, Field, PageHeader, Panel, Pill, RowCard, Sku, StatGrid, StatTile, queryFallback, tabular } from '../components/ui';
import { useBreakpoint, useDebounced } from '../hooks/useBreakpoint';
import { saveField, useRun } from '../hooks/useRun';
import { InlineField } from '../flutics-ui';
import { SupplierItemModal } from '../components/SupplierItemModal';
import { CONTACT_ROLE, DRAFT_STATUS, SUPPLIER_STATUS, formatQty, relativeTime } from '../utils/labels';
import { formatMinor } from '../utils/money';

type Row = Record<string, unknown>;

export function SuppliersPage() {
  const route = useAppRoute();
  const supplierId = route.path.match(/^\/fornecedores\/([^/]+)/)?.[1];
  return supplierId ? <SupplierDetail id={supplierId} /> : <SupplierList />;
}

function SupplierList() {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const [filter, setFilter] = useState('all');
  const [term, setTerm] = useState('');
  const q = useDebounced(term.trim());
  const [creating, setCreating] = useState(false);
  const list = useQuery<Row>('suppliers_list', { filter, q: q || undefined });
  const [form] = Form.useForm();
  const { run, busy } = useRun();

  const filtered = filter !== 'all' || Boolean(q);
  const clearFilters = () => {
    setFilter('all');
    setTerm('');
  };

  const fallback = queryFallback(list, 'Fornecedores');
  if (fallback) return fallback;

  const create = async () => {
    const v = await form.validateFields();
    const res = await run('save_supplier', { id: crypto.randomUUID(), ...v, name: String(v.name).trim(), status: v.status ?? 'active' }, { success: 'Fornecedor cadastrado', refetch: [list] });
    if (res) {
      form.resetFields();
      setCreating(false);
    }
  };

  const status = (s: unknown) => SUPPLIER_STATUS[String(s ?? 'active')] ?? { label: String(s), tone: 'neutral' as const };

  return (
    <>
      <PageHeader
        eyebrow="Compras"
        title="Fornecedores"
        subtitle="Quem fornece cada item, com prazo, pedido mínimo e minutas em aberto."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
            Novo fornecedor
          </Button>
        }
      />
      <Panel padded={false}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', padding: 14, borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
          <div style={{ overflowX: 'auto', maxWidth: '100%' }}>
            <Segmented
              value={filter}
              onChange={(v) => setFilter(String(v))}
              options={[
                { value: 'all', label: 'Todos' },
                { value: 'open_draft', label: 'Com minuta aberta' },
                { value: 'evaluating', label: 'Em avaliação' },
              ]}
            />
          </div>
          <div style={{ flex: 1 }} />
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
            placeholder="Buscar fornecedor"
            value={term}
            maxLength={80}
            onChange={(e) => setTerm(e.target.value)}
            style={{ width: mobile ? '100%' : 260 }}
          />
        </div>
        {list.rows.length === 0 ? (
          <EmptyState
            icon={<ShopOutlined />}
            title={filtered ? 'Nenhum fornecedor encontrado' : 'Nenhum fornecedor cadastrado'}
            description={filtered ? 'Ajuste a busca ou os filtros.' : 'Cadastre fornecedores e vincule itens para gerar minutas automáticas.'}
            action={filtered ? { label: 'Limpar filtros', onClick: clearFilters } : { label: 'Novo fornecedor', onClick: () => setCreating(true) }}
          />
        ) : mobile ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 10 }}>
            {list.rows.map((s) => (
              <RowCard key={String(s.id)} onClick={() => navigateApp(`/fornecedores/${String(s.id)}`)}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <Avatar name={String(s.name)} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{String(s.name)}</div>
                    <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                      {[s.category, s.city].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                </div>
                <div style={{ ...tabular, display: 'flex', gap: 8, justifyContent: 'space-between', marginTop: 10, fontSize: 12.5, color: token.colorTextSecondary, flexWrap: 'wrap' }}>
                  <span>{Number(s.item_count ?? 0)} itens{s.lead_time_days != null ? ` · ${String(s.lead_time_days)} dias` : ''}</span>
                  {s.open_draft ? <Pill tone="warning">{String(s.open_draft)}</Pill> : <Pill tone={status(s.status).tone}>{status(s.status).label}</Pill>}
                </div>
              </RowCard>
            ))}
          </div>
        ) : (
          <Table<Row>
            className="inv-clickrows"
            rowKey="id"
            loading={list.loading}
            dataSource={list.rows}
            pagination={list.rows.length > 50 ? { pageSize: 50, showSizeChanger: false } : false}
            onRow={(r) => ({ onClick: () => navigateApp(`/fornecedores/${String(r.id)}`) })}
            scroll={mobile ? undefined : { x: 900 }}
            columns={[
              {
                title: 'Fornecedor',
                dataIndex: 'name',
                render: (n, r) => (
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    <Avatar name={String(n)} />
                    <div style={{ minWidth: 0 }}>
                      <Link to={`/fornecedores/${String(r.id)}`} style={{ fontWeight: 600, color: token.colorText }}>{String(n)}</Link>
                      <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>{r.category ? String(r.category) : '—'}</div>
                    </div>
                  </div>
                ),
              },
              { title: 'Cidade', dataIndex: 'city', width: 150, render: (v) => <span style={{ color: token.colorTextSecondary }}>{v ? String(v) : '—'}</span> },
              { title: 'Prazo', dataIndex: 'lead_time_days', align: 'right', width: 90, render: (v) => <span style={tabular}>{v == null ? '—' : `${String(v)} dias`}</span> },
              { title: 'Pedido mín.', dataIndex: 'min_order_minor', align: 'right', width: 130, render: (v, r) => <span style={tabular}>{v == null ? '—' : formatMinor(Number(v), String(r.currency ?? 'BRL'))}</span> },
              { title: 'Itens', dataIndex: 'item_count', align: 'right', width: 70, render: (v) => <span style={tabular}>{Number(v ?? 0)}</span> },
              { title: 'Minuta aberta', dataIndex: 'open_draft', width: 140, render: (v) => (v ? <Pill tone="warning">{String(v)}</Pill> : <span style={{ color: token.colorTextTertiary }}>—</span>) },
              { title: 'Situação', dataIndex: 'status', width: 130, render: (v) => <Pill tone={status(v).tone}>{status(v).label}</Pill> },
            ]}
          />
        )}
      </Panel>

      <Modal open={creating} title="Novo fornecedor" okText="Cadastrar" cancelText="Cancelar" onOk={create} onCancel={() => setCreating(false)} confirmLoading={busy === 'save_supplier'} forceRender>
        <Form form={form} layout="vertical" requiredMark="optional" initialValues={{ status: 'active' }} style={{ marginTop: 16 }}>
          <Form.Item name="name" label="Razão social" rules={[{ required: true, whitespace: true, message: 'Informe o nome' }]}>
            <Input maxLength={160} placeholder="Ex.: Vidraria Horizonte Ltda." />
          </Form.Item>
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item name="trade_name" label="Nome fantasia">
                <Input maxLength={160} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="category" label="Categoria">
                <Input maxLength={80} placeholder="Ex.: Vidros e difusores" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="city" label="Cidade">
                <Input maxLength={80} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="email" label="E-mail" rules={[{ type: 'email', message: 'E-mail inválido' }]}>
                <Input maxLength={160} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="status" label="Situação">
            <Select options={Object.entries(SUPPLIER_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}

function SupplierDetail({ id }: { id: string }) {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const detail = useQuery<Row>('supplier_detail', { supplier_id: id });
  const items = useQuery<Row>('supplier_items_list', { supplier_id: id });
  const contacts = useQuery<Row>('supplier_contacts_list', { supplier_id: id });
  const drafts = useQuery<Row>('supplier_drafts', { supplier_id: id });
  const receipts = useQuery<Row>('supplier_receipts', { supplier_id: id });
  const [linking, setLinking] = useState(false);
  const d = detail.rows[0];

  const fallback = queryFallback(detail, 'Fornecedor');
  if (fallback) return fallback;
  if (!d)
    return (
      <Panel>
        <EmptyState title="Fornecedor não encontrado" action={{ label: 'Ver fornecedores', onClick: () => navigateApp('/fornecedores') }} />
      </Panel>
    );

  const currency = String(d.currency ?? 'BRL');
  const st = SUPPLIER_STATUS[String(d.status ?? 'active')] ?? { label: String(d.status), tone: 'neutral' as const };
  const preferredCount = items.rows.filter((i) => i.preferred).length;

  const contactsPanel = (
    <Panel title={`Contatos · ${contacts.rows.length}`} padded={false}>
      {contacts.rows.length === 0 ? (
        <div style={{ padding: 18, color: token.colorTextTertiary, fontSize: 13 }}>Nenhum contato cadastrado. Minutas só podem ser enviadas a contatos que recebem minutas.</div>
      ) : (
        contacts.rows.map((c, i) => (
          <div key={String(c.id)} style={{ display: 'flex', gap: 12, padding: '14px 18px', borderTop: i ? `1px solid ${token.colorBorderSecondary}` : undefined }}>
            <Avatar name={String(c.full_name)} size={34} tone="info" />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 600 }}>{String(c.full_name)}</span>
                {c.is_primary ? <Pill tone="primary" dot={false}>Principal</Pill> : null}
              </div>
              {c.role ? <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>{CONTACT_ROLE[String(c.role)] ?? String(c.role)}{c.role_note ? ` · ${String(c.role_note)}` : ''}</div> : null}
              {c.email ? (
                <a href={`mailto:${String(c.email)}`} style={{ display: 'block', fontSize: 13, marginTop: 4, overflowWrap: 'anywhere' }}>
                  <MailOutlined style={{ marginRight: 6 }} />
                  {String(c.email)}
                </a>
              ) : null}
              {c.phone ? (
                <div style={{ fontSize: 13, color: token.colorTextSecondary, marginTop: 2 }}>
                  <PhoneOutlined style={{ marginRight: 6 }} />
                  {String(c.phone)}
                </div>
              ) : null}
              <div style={{ fontSize: 12, marginTop: 6, color: c.receives_drafts ? token.colorSuccess : token.colorTextTertiary }}>{c.receives_drafts ? 'Recebe minutas por e-mail' : 'Não recebe minutas'}</div>
            </div>
          </div>
        ))
      )}
    </Panel>
  );

  return (
    <>
      <PageHeader
        back={{ to: '/fornecedores', label: 'Fornecedores' }}
        title={
          <span style={{ display: 'inline-flex', gap: 14, alignItems: 'center' }}>
            <Avatar name={String(d.name)} size={44} />
            <span style={{ minWidth: 0 }}>{String(d.name)}</span>
          </span>
        }
        subtitle={
          <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 4 }}>
            <Pill tone={st.tone}>{st.label}</Pill>
            {[d.trade_name && d.trade_name !== d.name ? d.trade_name : null, d.category, d.city].filter(Boolean).map(String).join(' · ')}
          </span>
        }
        extra={
          <>
            {d.email ? <Button icon={<MailOutlined />} href={`mailto:${String(d.email)}`}>E-mail</Button> : null}
            {d.website ? <Button icon={<GlobalOutlined />} href={String(d.website).startsWith('http') ? String(d.website) : `https://${String(d.website)}`} target="_blank" rel="noopener noreferrer">Site</Button> : null}
          </>
        }
      />

      <StatGrid min={mobile ? 150 : 170}>
        <StatTile label="Prazo médio" value={d.lead_time_days != null ? `${String(d.lead_time_days)} dias` : '—'} hint="da aprovação à entrega" />
        <StatTile label="Pedido mínimo" value={d.min_order_minor != null ? formatMinor(Number(d.min_order_minor), currency) : '—'} hint={currency} />
        <StatTile label="Itens fornecidos" value={items.rows.length} hint={`preferido em ${preferredCount}`} />
        <StatTile
          label="Avaliação"
          value={d.rating != null ? <Rate disabled value={Number(d.rating)} style={{ fontSize: 16 }} /> : '—'}
          hint={d.payment_terms ? `pagamento ${String(d.payment_terms)}` : 'sem condição de pagamento'}
        />
      </StatGrid>

      <Row gutter={[20, 20]}>
        <Col xs={24} xl={16}>
          <Panel padded={false}>
            <Tabs
              tabBarStyle={{ padding: '0 18px', marginBottom: 0 }}
              tabBarExtraContent={<Button size="small" icon={<PlusOutlined />} onClick={() => setLinking(true)}>Vincular item</Button>}
              items={[
                {
                  key: 'items',
                  label: `Itens · ${items.rows.length}`,
                  children: (
                    <Table<Row>
                      rowKey="id"
                      dataSource={items.rows}
                      pagination={false}
                      scroll={mobile ? undefined : { x: 640 }}
                          locale={{ emptyText: 'Nenhum item vinculado a este fornecedor.' }}
                      columns={[
                        {
                          title: 'Item',
                          dataIndex: 'name',
                          render: (n, r) => (
                            <div>
                              <Link to={`/item/${String(r.item_id)}`} style={{ fontWeight: 600, color: token.colorText }}>
                                {r.preferred ? <StarFilled style={{ color: token.colorWarning, marginRight: 6 }} aria-label="Preferido" /> : null}
                                {String(n)}
                              </Link>
                              <div style={{ marginTop: 3, display: 'flex', gap: 6 }}>
                                <Sku>{String(r.sku)}</Sku>
                                {r.supplier_sku ? <span style={{ fontSize: 12, color: token.colorTextTertiary }}>ref. {String(r.supplier_sku)}</span> : null}
                              </div>
                            </div>
                          ),
                        },
                        { title: 'Preço', dataIndex: 'price_minor', align: 'right', render: (v, r) => <span style={tabular}><InlineField kind="money" label={`Preço de ${String(r.name)}`} align="right" currency={String(r.currency ?? currency)} value={v == null ? null : Number(v)} onSave={(price_minor) => saveField('save_supplier_item', { supplier_id: id, item_id: r.item_id, price_minor }, [items])} /></span> },
                        { title: 'Lote mín.', dataIndex: 'moq', align: 'right', responsive: ['sm'], render: (v, r) => <span style={tabular}><InlineField kind="number" label={`Lote mínimo de ${String(r.name)}`} align="right" min={0.0001} required value={v == null ? null : Number(v)} onSave={(moq) => saveField('save_supplier_item', { supplier_id: id, item_id: r.item_id, moq }, [items])} /></span> },
                        { title: 'Embalagem', dataIndex: 'pack_qty', align: 'right', responsive: ['md'], render: (v, r) => <span style={tabular}><InlineField kind="number" label={`Embalagem de ${String(r.name)}`} align="right" min={0.0001} required value={v == null ? null : Number(v)} onSave={(pack_qty) => saveField('save_supplier_item', { supplier_id: id, item_id: r.item_id, pack_qty }, [items])} /></span> },
                        { title: 'Preço válido até', dataIndex: 'price_valid_until', responsive: ['lg'], render: (v, r) => <InlineField kind="date" label={`Validade do preço de ${String(r.name)}`} value={v ? String(v).slice(0, 10) : null} onSave={(price_valid_until) => saveField('save_supplier_item', { supplier_id: id, item_id: r.item_id, price_valid_until }, [items])} /> },
                      ]}
                    />
                  ),
                },
                {
                  key: 'drafts',
                  label: `Minutas · ${drafts.rows.length}`,
                  children: (
                    <Table<Row>
                      rowKey="id"
                      className="inv-clickrows"
                      dataSource={drafts.rows}
                      pagination={false}
                          onRow={(r) => ({ onClick: () => navigateApp(`/minutas/${String(r.id)}`) })}
                      locale={{ emptyText: 'Nenhuma minuta para este fornecedor.' }}
                      columns={[
                        { title: 'Minuta', dataIndex: 'number', render: (n, r) => <Link to={`/minutas/${String(r.id)}`} style={{ fontWeight: 600 }}>{String(n)}</Link> },
                        { title: 'Status', dataIndex: 'status', render: (s: string) => <Pill tone={DRAFT_STATUS[s]?.tone ?? 'neutral'}>{DRAFT_STATUS[s]?.label ?? s}</Pill> },
                        { title: 'Atualizada', dataIndex: 'updated_at', responsive: ['md'], render: (v) => <span style={{ color: token.colorTextSecondary }}>{relativeTime(v)}</span> },
                        { title: 'Total', dataIndex: 'total_minor', align: 'right', render: (v) => <b style={tabular}>{formatMinor(Number(v ?? 0), currency)}</b> },
                      ]}
                    />
                  ),
                },
                {
                  key: 'receipts',
                  label: `Recebimentos · ${receipts.rows.length}`,
                  children: (
                    <Table<Row>
                      rowKey="id"
                      dataSource={receipts.rows}
                      pagination={false}
                          locale={{ emptyText: 'Nenhum recebimento registrado.' }}
                      columns={[
                        { title: 'Quando', dataIndex: 'created_at', render: (v) => <span style={{ color: token.colorTextSecondary }}>{relativeTime(v)}</span> },
                        { title: 'Item', dataIndex: 'sku', render: (v) => <Sku>{String(v)}</Sku> },
                        { title: 'Qtd', dataIndex: 'qty', align: 'right', render: (v) => <b style={tabular}>+{formatQty(Number(v))}</b> },
                        { title: 'Minuta', dataIndex: 'draft_number', render: (v) => String(v ?? '—') },
                        { title: 'Movimento', dataIndex: 'number', responsive: ['md'], render: (v) => <Sku>{String(v)}</Sku> },
                      ]}
                    />
                  ),
                },
              ]}
            />
          </Panel>
        </Col>
        <Col xs={24} xl={8}>
          {contactsPanel}
          {Boolean(d.phone || d.email || d.website) && (
            <Panel title="Dados de contato" style={{ marginTop: 20 }}>
              <div style={{ display: 'grid', gap: 14 }}>
                {d.email ? <Field label="E-mail">{String(d.email)}</Field> : null}
                {d.phone ? <Field label="Telefone">{String(d.phone)}</Field> : null}
                {d.website ? <Field label="Site">{String(d.website)}</Field> : null}
              </div>
            </Panel>
          )}
        </Col>
      </Row>
      <SupplierItemModal open={linking} onClose={() => setLinking(false)} supplierId={id} currency={currency} linked={items.rows.map((i) => String(i.item_id))} refetch={[items, detail]} />
    </>
  );
}
