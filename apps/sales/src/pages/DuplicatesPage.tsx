import { useMemo, useState, type ReactNode } from 'react';
import { Alert, Button, Popconfirm, Space, Typography, theme } from 'antd';
import { CheckCircleFilled, SwapOutlined } from '@ant-design/icons';
import { Link, toast, useQuery } from '@flutics/sdk';
import { DemoNotice } from '../components/DemoNotice';
import { ListSegmentTabs } from '../components/ListSegmentTabs';
import { EmptyState, PageHeader, Panel, Pill, RowCard, queryFallback } from '../components/ui';
import {
  ACCOUNT_MERGE_FIELDS,
  CONTACT_MERGE_FIELDS,
  accountReasons,
  contactReasons,
  defaultPicks,
  duplicateGroups,
  isConflict,
  mergeRecords,
  type MergeField,
  type Pick,
} from '../domain/crmDedupe';
import type { SalesActivityRow, SalesAccountContactRow } from '../flutics-ui';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { ACCOUNT_STATUS_LABEL, SEGMENT_LABEL } from '../utils/labels';

type Rec = { id: string } & Record<string, string | number | null | undefined>;
type Kind = 'contacts' | 'companies';

const KIND = {
  contacts: { noun: 'contato', plural: 'contatos', query: 'contacts_list', fields: CONTACT_MERGE_FIELDS, reasons: contactReasons, name: (r: Rec) => String(r.full_name ?? ''), detail: '/contatos' },
  companies: { noun: 'empresa', plural: 'empresas', query: 'accounts_list', fields: ACCOUNT_MERGE_FIELDS, reasons: accountReasons, name: (r: Rec) => String(r.trade_name || r.legal_name || ''), detail: '/empresas' },
} as const;

const show = (f: MergeField, r: Rec) => {
  const v = r[f.key];
  if (v == null || String(v).trim() === '') return '';
  if (f.key === 'segment') return SEGMENT_LABEL[String(v)] ?? String(v);
  if (f.key === 'status') return ACCOUNT_STATUS_LABEL[String(v)] ?? String(v);
  return String(v);
};

export function DuplicatesPage({ initial = 'contacts' }: { initial?: Kind }) {
  const mobile = useBreakpoint(767);
  const [kind, setKind] = useState<Kind>(initial);
  const [selected, setSelected] = useState(0);
  const [swapped, setSwapped] = useState<Record<string, boolean>>({});
  // Demo state: records removed by a merge and the values the kept record received.
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [patched, setPatched] = useState<Record<string, Record<string, string | null>>>({});
  const [done, setDone] = useState<string | null>(null);
  const contacts = useQuery<Rec>('contacts_list', { limit: 200 });
  const accounts = useQuery<Rec>('accounts_list', { limit: 200 });
  const activities = useQuery<SalesActivityRow>('activities_list', {});
  const links = useQuery<SalesAccountContactRow>('account_contacts', {});

  const cfg = KIND[kind];
  const source = kind === 'contacts' ? contacts : accounts;
  const rows = useMemo(() => source.rows.filter((r) => !gone.has(r.id)).map((r) => ({ ...r, ...patched[r.id] })), [source.rows, gone, patched]);
  const groups = useMemo(() => duplicateGroups<Rec>(rows, cfg.reasons as (a: Rec, b: Rec) => string[]), [rows, cfg]);
  const counts = useMemo(
    () => ({
      contacts: duplicateGroups<Rec>(contacts.rows.filter((r) => !gone.has(r.id)), contactReasons as (a: Rec, b: Rec) => string[]).length,
      companies: duplicateGroups<Rec>(accounts.rows.filter((r) => !gone.has(r.id)), accountReasons as (a: Rec, b: Rec) => string[]).length,
    }),
    [contacts.rows, accounts.rows, gone],
  );

  const fallback = queryFallback(source, 'Duplicados');
  if (fallback) return fallback;

  const group = groups[Math.min(selected, groups.length - 1)];
  const key = group ? group.rows[0].id : '';
  const pair = group ? (swapped[key] ? [group.rows[1], group.rows[0]] : [group.rows[0], group.rows[1]]) : null;
  const tabLabel = (k: Kind, label: string) => (counts[k] ? `${label} · ${counts[k]}` : label);

  const moved = (id: string) =>
    kind === 'contacts'
      ? `${activities.rows.filter((x) => x.contact_id === id).length} atividades e ${links.rows.filter((x) => x.contact_id === id).length} vínculos com empresas`
      : `${activities.rows.filter((x) => x.account_id === id).length} atividades e ${links.rows.filter((x) => x.account_id === id).length} contatos`;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader title="Duplicados" subtitle="Registros que parecem ser a mesma pessoa ou empresa. Escolha o que vale de cada um e mescle." />
      <DemoNotice>A busca de duplicados já usa as listas carregadas. A mesclagem só muda esta tela até o backend existir.</DemoNotice>
      <ListSegmentTabs
        tabs={[{ key: 'contacts', label: tabLabel('contacts', 'Contatos') }, { key: 'companies', label: tabLabel('companies', 'Empresas') }]}
        active={kind}
        onChange={(k) => {
          setKind(k as Kind);
          setSelected(0);
          setDone(null);
        }}
      />
      {done && <Alert type="success" showIcon icon={<CheckCircleFilled />} closable onClose={() => setDone(null)} message={done} />}
      {!group || !pair ? (
        <Panel>
          <EmptyState title={`Nenhum ${cfg.noun} duplicado`} description={`Quando dois ${cfg.plural} tiverem o mesmo e-mail, telefone, documento ou nome, eles aparecem aqui.`} />
        </Panel>
      ) : (
        <div style={{ display: 'grid', gap: 16, gridTemplateColumns: mobile ? '1fr' : '260px minmax(0, 1fr)', alignItems: 'start' }}>
          <div style={{ display: 'grid', gap: 8 }} role="list" aria-label="Grupos de duplicados">
            {groups.map((g, i) => (
              <RowCard key={g.rows[0].id} active={g === group} onClick={() => setSelected(i)}>
                {g.rows.map((r) => (
                  <div key={r.id} style={{ fontWeight: 600 }}>{cfg.name(r)}</div>
                ))}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                  {g.reasons.map((x) => (
                    <Pill key={x} tone="warning" dot={false}>{x}</Pill>
                  ))}
                </div>
              </RowCard>
            ))}
          </div>
          <Compare
            key={`${pair[0].id}:${pair[1].id}`}
            kind={kind}
            a={pair[0]}
            b={pair[1]}
            extra={group.rows.length - 2}
            moved={moved(pair[1].id)}
            onSwap={() => setSwapped({ ...swapped, [key]: !swapped[key] })}
            onMerge={(merged) => {
              setPatched({ ...patched, [pair[0].id]: merged });
              setGone(new Set([...gone, pair[1].id]));
              setDone(`${cfg.name(pair[0])} mesclado. O registro duplicado saiu da lista (demonstração).`);
              toast('Mesclado (demonstração)');
            }}
          />
        </div>
      )}
    </Space>
  );
}

function Compare({ kind, a, b, extra, moved, onSwap, onMerge }: { kind: Kind; a: Rec; b: Rec; extra: number; moved: string; onSwap: () => void; onMerge: (merged: Record<string, string | null>) => void }) {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const cfg = KIND[kind];
  const [picks, setPicks] = useState<Record<string, Pick>>(() => defaultPicks(cfg.fields, a, b));
  const merged = mergeRecords(cfg.fields, a, b, picks);
  const cols = mobile ? '1fr 1fr' : '112px 1fr 1fr 1fr';

  const cell = (f: MergeField, side: Pick, r: Rec) => {
    const text = show(f, r);
    const on = picks[f.key] === side;
    const conflict = isConflict(f, a, b);
    const choosable = !!text && (conflict || (!show(f, a) !== !show(f, b)));
    return (
      <button
        type="button"
        role="radio"
        aria-checked={on}
        aria-label={`${f.label}: ${text || 'vazio'}`}
        disabled={!choosable}
        onClick={() => setPicks({ ...picks, [f.key]: side })}
        style={{
          all: 'unset',
          boxSizing: 'border-box',
          cursor: choosable ? 'pointer' : 'default',
          padding: '8px 8px',
          minHeight: 38,
          borderRadius: 8,
          overflowWrap: 'anywhere',
          fontSize: 13,
          color: text ? token.colorText : token.colorTextQuaternary,
          border: `1.5px solid ${on && choosable ? token.colorPrimary : 'transparent'}`,
          background: on && choosable ? `${token.colorPrimary}12` : conflict ? token.colorFillQuaternary : undefined,
          outline: 'none',
        }}
        className="crm-pick"
      >
        {text || '—'}
      </button>
    );
  };

  return (
    <Panel
      padded={false}
      title={`Mesclar ${cfg.plural === 'contatos' ? 'contatos' : 'empresas'}`}
      extra={
        <Button size="small" icon={<SwapOutlined />} onClick={onSwap}>
          Trocar principal
        </Button>
      }
    >
      <div style={{ padding: 18 }}>
        <div style={{ display: 'grid', gridTemplateColumns: cols, gap: '4px 8px', alignItems: 'center' }}>
          {!mobile && <span />}
          <Head label="Principal" name={cfg.name(a)} id={a.id} to={cfg.detail} />
          <Head label="Duplicado" name={cfg.name(b)} id={b.id} to={cfg.detail} />
          {!mobile && <Head label="Resultado" name="Registro final" />}
          {cfg.fields.map((f) => (
            <FieldRow key={f.key} mobile={mobile} label={f.label} conflict={isConflict(f, a, b)} role={mobile ? undefined : 'radiogroup'}>
              {cell(f, 'a', a)}
              {cell(f, 'b', b)}
              {!mobile && <div style={{ padding: '8px 8px', fontWeight: 600, fontSize: 13, overflowWrap: 'anywhere' }}>{merged[f.key] ? show(f, { id: '', [f.key]: merged[f.key] }) : '—'}</div>}
            </FieldRow>
          ))}
        </div>
        {mobile && (
          <div style={{ marginTop: 14, padding: 12, borderRadius: 10, background: token.colorFillQuaternary }}>
            <div style={{ fontSize: 12, color: token.colorTextTertiary, marginBottom: 6 }}>Resultado</div>
            {cfg.fields.map((f) => (
              <div key={f.key} style={{ fontSize: 13.5 }}>
                <span style={{ color: token.colorTextSecondary }}>{f.label}: </span>
                <strong style={{ fontWeight: 550 }}>{merged[f.key] ? show(f, { id: '', [f.key]: merged[f.key] }) : '—'}</strong>
              </div>
            ))}
          </div>
        )}
        <Typography.Paragraph type="secondary" style={{ margin: '16px 0 0', fontSize: 13 }}>
          Vão para o registro principal: {moved}. {extra > 0 ? `Outros ${extra} ${extra === 1 ? 'registro continua' : 'registros continuam'} neste grupo.` : ''}
        </Typography.Paragraph>
      </div>
      <div style={{ padding: '12px 18px', borderTop: `1px solid ${token.colorBorderSecondary}`, display: 'flex', justifyContent: 'flex-end' }}>
        <Popconfirm
          title="Mesclar e remover o duplicado?"
          description="O registro duplicado deixa de existir. Esta ação não pode ser desfeita."
          okText="Mesclar"
          cancelText="Voltar"
          onConfirm={() => onMerge(merged)}
        >
          <Button type="primary">Mesclar registros</Button>
        </Popconfirm>
      </div>
    </Panel>
  );
}

function Head({ label, name, id, to }: { label: string; name: string; id?: string; to?: string }) {
  const { token } = theme.useToken();
  return (
    <div style={{ padding: '0 10px 6px', minWidth: 0 }}>
      <div style={{ fontSize: 12, color: token.colorTextTertiary }}>{label}</div>
      {id && to ? (
        <Link to={`${to}/${id}`} style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
          {name}
        </Link>
      ) : (
        <div style={{ fontWeight: 600 }}>{name}</div>
      )}
    </div>
  );
}

function FieldRow({ label, conflict, mobile, role, children }: { label: string; conflict: boolean; mobile: boolean; role?: string; children: ReactNode }) {
  const { token } = theme.useToken();
  const kids = Array.isArray(children) ? children : [children];
  return (
    <>
      <div style={{ gridColumn: mobile ? '1 / -1' : undefined, fontSize: 13, color: token.colorTextSecondary, paddingTop: mobile ? 8 : 0, display: 'flex', alignItems: mobile ? 'center' : 'flex-start', flexDirection: mobile ? 'row' : 'column', gap: mobile ? 6 : 2 }}>
        {label}
        {conflict && <Pill tone="warning" dot={false}>diferente</Pill>}
      </div>
      {mobile ? kids : <div role={role} aria-label={label} style={{ display: 'contents' }}>{kids}</div>}
    </>
  );
}
