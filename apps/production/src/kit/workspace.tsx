// Shared department workspace: shell, configurable board/list, detail drawer, personalization.
import { t } from '../i18n';
import { currentLocale } from '../flutics-ui';
// Copied into each department app (apps cannot import across app boundaries); keep copies identical.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  App, Avatar, Button, ColorPicker, DatePicker, Descriptions, Drawer, Dropdown, Empty, Form, Input, InputNumber,
  Modal, Popconfirm, Progress, Segmented, Select, Steps, Switch, Table, Tag, Timeline, Tooltip,
} from 'antd';
import {
  AppstoreOutlined, ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, PlusOutlined, SearchOutlined, SwapOutlined, UnorderedListOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { Link, navigateApp, useQuery } from '@flutics/sdk';
import { brl } from './charts';
import { type Board, type HistoryRow } from './backend';

export interface Stage { id?: string; key: string; label: string; color: string; wip?: number; done?: boolean }
export interface Item {
  id: string; title: string; sub?: string; stage: string; owner?: string; ownerId?: string; due?: string; amount?: number; qty?: number; progress?: number;
  tags?: string[]; flag?: 'high' | 'low'; fields?: Record<string, string | number>; custom?: Record<string, string>;
}
export interface CustomField { id?: string; key: string; label: string; type: 'text' | 'number' | 'date' }
export interface Config { widgets: Record<string, boolean>; density: 'comfortable' | 'compact'; stages: Stage[]; fields: CustomField[] }

export const day = (offset: number) => dayjs().add(offset, 'day').format('YYYY-MM-DD');
export const fmtDate = (d?: string) => (d ? dayjs(d).format('DD/MM/YY') : '—');
// dayjs locale files do not bundle here, so month names come from Intl.
export const monthShort = (d: dayjs.Dayjs) => new Intl.DateTimeFormat(currentLocale(), { month: 'short' }).format(d.toDate()).replace('.', '');
export const initials = (n = '') => n.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

export function usePhone() {
  const q = '(max-width: 767px)';
  const [phone, setPhone] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const f = () => setPhone(mq.matches);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);
  return phone;
}

export interface Tab { path: string; label: string; icon: ReactNode; badge?: number }

export function Shell({ title, demo = false, tabs, current, phone, children }: {
  title: string; demo?: boolean; tabs: Tab[]; current: string; phone: boolean; children: ReactNode;
}) {
  const nav = (
    <nav className={phone ? 'k-tabbar' : 'k-tabs'} aria-label={t('Sections')}>
      {tabs.map((tab) => (
        <Link key={tab.path} to={tab.path} className={tab.path === current ? 'k-tab k-on' : 'k-tab'}>
          <span aria-current={tab.path === current ? 'page' : undefined}>
            {phone && <span className="k-tabicon" aria-hidden="true">{tab.icon}</span>}
            <span>{tab.label}</span>
            {!!tab.badge && <span className="k-count" aria-label={t('{{n}} pending', { n: tab.badge })}>{tab.badge}</span>}
          </span>
        </Link>
      ))}
    </nav>
  );
  return (
    <div className="k-root">
      <header className="k-header">
        <div className="k-title"><h1>{title}</h1>{demo && <span className="k-demo">{t('Demo data')}</span>}</div>
        {!phone && nav}
      </header>
      <main className="k-main" key={current}>{children}</main>
      {phone && nav}
    </div>
  );
}

export function Panel({ title, extra, children, wide, className }: { title?: ReactNode; extra?: ReactNode; children: ReactNode; wide?: boolean; className?: string }) {
  return (
    <section className={`k-panel${wide ? ' k-wide' : ''}${className ? ` ${className}` : ''}`}>
      {(title || extra) && <header><h2>{title}</h2>{extra}</header>}
      {children}
    </section>
  );
}

const ownerTag = (name?: string) => name
  ? <span className="k-owner"><Avatar size={22} style={{ background: 'var(--k-accent)', fontSize: 11 }}>{initials(name)}</Avatar><span>{name.split(' ')[0]}</span></span>
  : <span className="k-muted">{t('Unassigned')}</span>;

function Due({ date, done }: { date?: string; done?: boolean }) {
  if (!date) return <span className="k-muted">—</span>;
  const late = !done && dayjs(date).isBefore(dayjs(), 'day');
  return <span className={late ? 'k-late' : 'k-due'} title={late ? t('Overdue') : undefined}>{fmtDate(date)}{late && <small> {t('overdue')}</small>}</span>;
}

export interface Noun { one: string; many: string; add: string; gender?: 'm' | 'f'; amount?: string; qty?: string }

const noneLabel = (noun: Noun, found: boolean) =>
  found ? t('No {{item}} found', { item: noun.one }) : t('No {{item}} yet.', { item: noun.one });

export function Collection({ store, config, noun, phone, doneStage, extra, toolbar, onOpen, initialOpen, initialView = 'board' }: {
  store: Board; config: Config; noun: Noun; phone: boolean; doneStage?: string; initialView?: 'board' | 'list';
  extra?: (item: Item) => ReactNode; toolbar?: (shown: Item[]) => ReactNode; onOpen?: (item: Item | null) => void; initialOpen?: string;
}) {
  const { items, move, add, patch, people } = store;
  const owners = useMemo(() => people.map((p) => p.name), [people]);
  const [view, setView] = useState<'board' | 'list'>(initialView);
  const [q, setQ] = useState('');
  const [owner, setOwner] = useState<string | undefined>();
  const [openId, setOpenId] = useState<string | null>(initialOpen ?? null);
  const [creating, setCreating] = useState(false);
  const [overStage, setOverStage] = useState<string | null>(null);
  const stages = config.stages;
  const byStage = useMemo(() => Object.fromEntries(stages.map((s) => [s.key, s])), [stages]);

  const shown = useMemo(() => items.filter((i) =>
    (!owner || i.owner === owner) &&
    (!q || `${i.title} ${i.sub ?? ''} ${i.tags?.join(' ') ?? ''}`.toLowerCase().includes(q.toLowerCase()))), [items, q, owner]);
  const open = items.find((i) => i.id === openId) ?? null;
  const select = (id: string | null) => { setOpenId(id); onOpen?.(items.find((i) => i.id === id) ?? null); };

  const moveMenu = (i: Item) => ({
    items: stages.filter((s) => s.key !== i.stage).map((s) => ({ key: s.key, label: s.label, icon: <i className="k-swatch" style={{ background: s.color }} /> })),
    onClick: ({ key, domEvent }: { key: string; domEvent: { stopPropagation: () => void } }) => { domEvent.stopPropagation(); move(i.id, key, byStage[key].label); },
  });

  const card = (i: Item) => {
    const amount = i.amount !== undefined ? brl(i.amount, true) : null;
    return (
      <article
        key={i.id}
        className={`k-card${i.flag ? ` k-flag-${i.flag}` : ''}`}
        draggable
        tabIndex={0}
        onDragStart={(e) => { e.dataTransfer.setData('text/plain', i.id); e.dataTransfer.effectAllowed = 'move'; }}
        onClick={() => select(i.id)}
        onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) select(i.id); }}
        aria-label={`${i.title}, ${byStage[i.stage]?.label}`}
      >
        <div className="k-card-top">
          <b>{i.title}</b>
          <Dropdown menu={moveMenu(i)} trigger={['click']}>
            <Button type="text" size="small" icon={<SwapOutlined />} aria-label={t('Move {{title}}', { title: i.title })} onClick={(e) => e.stopPropagation()} />
          </Dropdown>
        </div>
        {i.sub && <p>{i.sub}</p>}
        {i.tags && <div className="k-tags">{i.tags.map((t) => <Tag key={t} bordered={false}>{t}</Tag>)}</div>}
        {i.progress !== undefined && <Progress percent={i.progress} size="small" showInfo={false} strokeColor="var(--k-accent)" />}
        <footer>
          {ownerTag(i.owner)}
          <span className="k-card-meta">{amount && <b>{amount}</b>}<Due date={i.due} done={i.stage === doneStage} /></span>
        </footer>
      </article>
    );
  };

  if (store.error) return <Empty description={t('Could not load the data.')} />;
  if (!stages.length) {
    return (
      <Empty description={store.loading ? t('Loading…') : t('No stages configured yet.')}>
        {!store.loading && <Button type="primary" onClick={() => navigateApp('/customize')}>{t('Customize stages')}</Button>}
      </Empty>
    );
  }
  const bare = !store.loading && !items.length && !q && !owner;
  if (bare) {
    return (
      <div className={`k-coll k-${config.density}`}>
        <Empty description={noneLabel(noun, false)}>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>{noun.add}</Button>
        </Empty>
        <NewModal open={creating} onClose={() => setCreating(false)} noun={noun} stages={stages} owners={owners} onCreate={add} />
      </div>
    );
  }
  const showBarPrimary = !(phone && items.length > 0);
  return (
    <div className={`k-coll k-${config.density}`}>
      <div className="k-bar">
        <Input allowClear prefix={<SearchOutlined />} placeholder={t('Search {{items}}', { items: noun.many })} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('Search {{items}}', { items: noun.many })} />
        <Select allowClear placeholder={t('Owner')} value={owner} onChange={setOwner} options={owners.map((o) => ({ value: o, label: o }))} style={{ minWidth: 160 }} aria-label={t('Filter by owner')} />
        <Segmented value={view} onChange={(v) => setView(v as 'board' | 'list')}
          options={[{ value: 'board', icon: <AppstoreOutlined />, label: phone ? undefined : t('Board') }, { value: 'list', icon: <UnorderedListOutlined />, label: phone ? undefined : t('List') }]} />
        {toolbar?.(shown)}
        {showBarPrimary && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>{noun.add}</Button>
        )}
      </div>

      {view === 'board' ? (
        <div className="k-board" role="list">
          {stages.map((s) => {
            const col = shown.filter((i) => i.stage === s.key);
            const total = col.reduce((a, i) => a + (i.amount ?? 0), 0);
            const over = !!s.wip && col.length > s.wip;
            return (
              <section
                key={s.key}
                role="listitem"
                className={`k-col${overStage === s.key ? ' k-over' : ''}`}
                aria-label={s.label}
                onDragOver={(e) => { e.preventDefault(); setOverStage(s.key); }}
                onDragLeave={() => setOverStage((c) => (c === s.key ? null : c))}
                onDrop={(e) => { e.preventDefault(); setOverStage(null); const id = e.dataTransfer.getData('text/plain'); if (id) move(id, s.key, s.label); }}
              >
                <header style={{ '--c': s.color } as React.CSSProperties}>
                  <i className="k-swatch" style={{ background: s.color }} />
                  <h3>{s.label}</h3>
                  <Tooltip title={s.wip ? t('Limit of {{n}} in progress', { n: s.wip }) : undefined}>
                    <span className={over ? 'k-n k-n-over' : 'k-n'}>{col.length}{s.wip ? `/${s.wip}` : ''}</span>
                  </Tooltip>
                  {total > 0 && <small>{brl(total, true)}</small>}
                </header>
                <div className="k-col-body">{col.map(card)}</div>
              </section>
            );
          })}
        </div>
      ) : (
        <Table<Item>
          className="k-table"
          rowKey="id"
          size={config.density === 'compact' ? 'small' : 'middle'}
          pagination={false}
          dataSource={shown}
          scroll={{ x: 720 }}
          locale={{ emptyText: <Empty description={noneLabel(noun, !!(q || owner))} /> }}
          onRow={(r) => ({ onClick: () => select(r.id), style: { cursor: 'pointer' } })}
          columns={[
            { title: noun.one[0].toUpperCase() + noun.one.slice(1), dataIndex: 'title', render: (_, r) => <div className="k-t"><b>{r.title}</b>{r.sub && <small>{r.sub}</small>}</div>, sorter: (a, b) => a.title.localeCompare(b.title) },
            { title: t('Stage'), dataIndex: 'stage', width: 150, render: (v: string) => <Tag color={byStage[v]?.color} bordered={false} style={{ color: '#fff' }}>{byStage[v]?.label ?? v}</Tag>, filters: stages.map((s) => ({ text: s.label, value: s.key })), onFilter: (v, r) => r.stage === v },
            { title: t('Owner'), dataIndex: 'owner', width: 150, render: ownerTag },
            { title: t('Due date'), dataIndex: 'due', width: 130, render: (v, r) => <Due date={v} done={r.stage === doneStage} />, sorter: (a, b) => (a.due ?? '').localeCompare(b.due ?? '') },
            { title: noun.amount ?? t('Amount'), dataIndex: 'amount', width: 130, align: 'right', render: (v?: number) => (v === undefined ? '—' : brl(v)), sorter: (a, b) => (a.amount ?? 0) - (b.amount ?? 0) },
            { title: t('Progress'), dataIndex: 'progress', width: 130, render: (v?: number) => (v === undefined ? '—' : <Progress percent={v} size="small" strokeColor="var(--k-accent)" />) },
          ]}
        />
      )}

      <Drawer
        open={!!open}
        onClose={() => select(null)}
        placement={phone ? 'bottom' : 'right'}
        height={phone ? '90%' : undefined}
        width={phone ? undefined : 520}
        title={open?.title}
        className="k-drawer"
        destroyOnHidden
        extra={open && (
          <Dropdown menu={moveMenu(open)} trigger={['click']}><Button icon={<SwapOutlined />}>{t('Move to…')}</Button></Dropdown>
        )}
      >
        {open && (
          <div className="k-detail">
            {open.sub && <p className="k-sub">{open.sub}</p>}
            <Steps
              size="small"
              direction={phone ? 'vertical' : 'horizontal'}
              current={Math.max(0, stages.findIndex((s) => s.key === open.stage))}
              onChange={(n) => move(open.id, stages[n].key, stages[n].label)}
              items={stages.map((s) => ({ title: s.label }))}
              className="k-steps"
            />
            <Descriptions column={1} size="small" bordered className="k-desc" items={[
              { key: 'o', label: t('Owner'), children: <Select size="small" variant="borderless" value={open.owner} onChange={(v) => patch(open.id, { owner: v })} options={owners.map((o) => ({ value: o, label: o }))} style={{ minWidth: 200 }} /> },
              { key: 'd', label: t('Due date'), children: <DatePicker size="small" variant="borderless" format="DD/MM/YYYY" allowClear={false} value={open.due ? dayjs(open.due) : null} onChange={(v) => v && patch(open.id, { due: v.format('YYYY-MM-DD') })} /> },
              ...(open.amount !== undefined ? [{ key: 'a', label: noun.amount ?? t('Amount'), children: brl(open.amount) }] : []),
              ...Object.entries(open.fields ?? {}).map(([k, v]) => ({ key: k, label: k, children: String(v) })),
              ...config.fields.map((f) => ({
                key: f.key, label: f.label,
                children: <Input size="small" variant="borderless" placeholder={t('Fill in')} type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'}
                  value={open.custom?.[f.key] ?? ''} onChange={(e) => patch(open.id, { custom: { ...open.custom, [f.key]: e.target.value } })} />,
              })),
            ]} />
            {extra?.(open)}
            {store.api.events && <History query={store.api.events.query} idArg={store.api.events.idArg} id={open.id} stages={stages} />}
          </div>
        )}
      </Drawer>

      {phone && items.length > 0 && (
        <div className="k-fab">
          <Button type="primary" size="large" icon={<PlusOutlined />} onClick={() => setCreating(true)}>{noun.add}</Button>
        </div>
      )}
      <NewModal open={creating} onClose={() => setCreating(false)} noun={noun} stages={stages} owners={owners} onCreate={add} />
    </div>
  );
}

function History({ query, idArg, id, stages }: { query: string; idArg: string; id: string; stages: Stage[] }) {
  const { rows, loading } = useQuery<HistoryRow>(query, { [idArg]: id });
  const label = (k?: string | null) => stages.find((s) => s.key === k)?.label ?? k ?? '';
  return (
    <>
      <h4>{t('History')}</h4>
      {!loading && !rows.length && <span className="k-muted">{t('No records yet.')}</span>}
      <Timeline items={rows.map((r) => ({
        children: <><b>{r.kind === 'moved' ? t('Moved to {{stage}}', { stage: label(r.text) }) : r.kind === 'created' ? t('Created') : r.text}</b>
          <small className="k-muted"> · {dayjs(r.at).format('DD/MM HH:mm')}{r.by_name ? ` · ${r.by_name}` : ''}</small></>,
      }))} />
    </>
  );
}

function NewModal({ open, onClose, noun, stages, owners, onCreate }: {
  open: boolean; onClose: () => void; noun: Noun; stages: Stage[]; owners: string[]; onCreate: (i: Item) => void;
}) {
  const [form] = Form.useForm();
  const { message } = App.useApp();
  return (
    <Modal
      open={open} title={noun.add} okText={t('Create')} cancelText={t('Cancel')} onCancel={onClose} destroyOnHidden centered
      onOk={() => form.validateFields().then((v) => {
        onCreate({ id: `n-${Date.now()}`, title: v.title.trim(), stage: v.stage, owner: v.owner, due: v.due?.format('YYYY-MM-DD'), amount: v.amount !== undefined ? Math.round(v.amount * 100) : undefined, qty: v.qty });
        form.resetFields(); onClose();
      }).catch(() => message.warning(noun.qty ? t('Fill in the title and quantity') : t('Fill in the title')))}
    >
      <Form form={form} layout="vertical" initialValues={{ stage: stages[0]?.key }} requiredMark={false}>
        <Form.Item name="title" label={t('Title')} rules={[{ required: true, whitespace: true, message: t('Enter a title') }]}><Input maxLength={120} autoFocus /></Form.Item>
        <Form.Item name="stage" label={t('Stage')}><Select options={stages.map((s) => ({ value: s.key, label: s.label }))} /></Form.Item>
        <Form.Item name="owner" label={t('Owner')}><Select allowClear options={owners.map((o) => ({ value: o, label: o }))} /></Form.Item>
        <Form.Item name="due" label={t('Due date')}><DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} /></Form.Item>
        {noun.qty && <Form.Item name="qty" label={noun.qty} rules={[{ required: true, type: 'number', min: 1, message: t('Enter the quantity') }]}><InputNumber min={1} precision={0} style={{ width: '100%' }} /></Form.Item>}
        {noun.amount && <Form.Item name="amount" label={`${noun.amount} (R$)`}><InputNumber min={0} style={{ width: '100%' }} /></Form.Item>}
      </Form>
    </Modal>
  );
}

export function Personalize({ config, update, reset, widgets, counts, noun }: {
  config: Config; update: (c: Config) => void; reset: () => void; widgets: { key: string; label: string; hint: string }[]; counts: Record<string, number>; noun: Noun;
}) {
  const setStage = (i: number, p: Partial<Stage>) => update({ ...config, stages: config.stages.map((s, j) => (j === i ? { ...s, ...p } : s)) });
  const shift = (i: number, d: number) => {
    const s = [...config.stages]; const [x] = s.splice(i, 1); s.splice(i + d, 0, x); update({ ...config, stages: s });
  };
  const [fl, setFl] = useState(''); const [ft, setFt] = useState<CustomField['type']>('text');
  return (
    <div className="k-pers">
      <Panel title={t('Overview panels')}>
        <ul className="k-switches">
          {widgets.map((w) => (
            <li key={w.key}>
              <span><b>{w.label}</b><small>{w.hint}</small></span>
              <Switch checked={config.widgets[w.key] !== false} onChange={(v) => update({ ...config, widgets: { ...config.widgets, [w.key]: v } })} aria-label={w.label} />
            </li>
          ))}
          <li>
            <span><b>{t('Density')}</b><small>{t('Board and list spacing')}</small></span>
            <Segmented value={config.density} onChange={(v) => update({ ...config, density: v as Config['density'] })} options={[{ value: 'comfortable', label: t('Comfortable') }, { value: 'compact', label: t('Compact') }]} />
          </li>
        </ul>
      </Panel>
      <Panel title={t('Board stages')} extra={<Button icon={<PlusOutlined />} onClick={() => update({ ...config, stages: [...config.stages, { id: crypto.randomUUID(), key: `etapa_${Date.now().toString(36)}`, label: t('New stage'), color: '#8B95A5' }] })}>{t('Add stage')}</Button>}>
        <ol className="k-stage-list">
          {config.stages.map((s, i) => {
            const used = counts[s.key] ?? 0;
            return (
              <li key={s.key}>
                <ColorPicker size="small" value={s.color} onChangeComplete={(c) => setStage(i, { color: c.toHexString() })} disabledAlpha />
                <Input value={s.label} onChange={(e) => setStage(i, { label: e.target.value })} aria-label={t('Stage {{n}} name', { n: i + 1 })} maxLength={32} />
                <InputNumber min={0} max={99} placeholder={t('Limit')} value={s.wip} onChange={(v) => setStage(i, { wip: v || undefined })} aria-label={t('Limit for {{stage}}', { stage: s.label })} style={{ width: 90 }} />
                <span className="k-btns">
                  <Button type="text" size="small" icon={<ArrowUpOutlined />} disabled={i === 0} onClick={() => shift(i, -1)} aria-label={t('Move up')} />
                  <Button type="text" size="small" icon={<ArrowDownOutlined />} disabled={i === config.stages.length - 1} onClick={() => shift(i, 1)} aria-label={t('Move down')} />
                  <Tooltip title={used ? t('{{n}} {{items}} in this stage', { n: used, items: noun.many }) : undefined}>
                    <Popconfirm title={t('Remove stage?')} okText={t('Remove')} cancelText={t('Cancel')} disabled={used > 0} onConfirm={() => update({ ...config, stages: config.stages.filter((_, j) => j !== i) })}>
                      <Button type="text" size="small" danger icon={<DeleteOutlined />} disabled={used > 0 || config.stages.length <= 2} aria-label={t('Remove {{stage}}', { stage: s.label })} />
                    </Popconfirm>
                  </Tooltip>
                </span>
              </li>
            );
          })}
        </ol>
      </Panel>
      <Panel title={t('Custom fields')} extra={<Popconfirm title={t('Restore the default layout?')} okText={t('Restore')} cancelText={t('Cancel')} onConfirm={reset}><Button>{t('Restore defaults')}</Button></Popconfirm>}>
        <div className="k-fields">
          {config.fields.map((f) => (
            <Tag key={f.key} closable onClose={() => update({ ...config, fields: config.fields.filter((x) => x.key !== f.key) })}>{f.label} · {{ text: t('text'), number: t('number'), date: t('date') }[f.type]}</Tag>
          ))}
          {!config.fields.length && <span className="k-muted">{t('No extra fields. Created fields appear in each {{item}} detail.', { item: noun.one })}</span>}
        </div>
        <form className="k-addfield" onSubmit={(e) => { e.preventDefault(); const l = fl.trim(); if (!l) return; update({ ...config, fields: [...config.fields, { id: crypto.randomUUID(), key: `f_${Date.now().toString(36)}`, label: l, type: ft }] }); setFl(''); }}>
          <Input value={fl} onChange={(e) => setFl(e.target.value)} placeholder={t('Field name')} maxLength={40} aria-label={t('Field name')} />
          <Select value={ft} onChange={setFt} options={[{ value: 'text', label: t('Text') }, { value: 'number', label: t('Number') }, { value: 'date', label: t('Date') }]} style={{ width: 120 }} aria-label={t('Field type')} />
          <Button htmlType="submit" type="primary" icon={<PlusOutlined />}>{t('Add field')}</Button>
        </form>
      </Panel>
    </div>
  );
}
