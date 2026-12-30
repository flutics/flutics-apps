import { t } from '../i18n';
import { useMemo, useState, type ReactNode } from 'react';
import { Alert, Button, Popconfirm, Space, Typography, theme } from 'antd';
import { CheckCircleFilled, SwapOutlined } from '@ant-design/icons';
import { Link, useQuery } from '@flutics/sdk';
import { ListSegmentTabs } from '../components/ListSegmentTabs';
import { EmptyState, PageHeader, Panel, Pill, RowCard, queryFallback } from '../components/ui';
import {
  ACCOUNT_MERGE_FIELDS,
  CONTACT_MERGE_FIELDS,
  carryOver,
  defaultPicks,
  groupPairs,
  isConflict,
  mergeRecords,
  pickedFromDuplicate,
  type DuplicatePair,
  type MergeField,
  type Pick,
} from '../domain/crmDedupe';
import { useRefetchOnChange, useRun, type SalesActivityRow, type SalesAccountContactRow } from '../flutics-ui';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { ACCOUNT_STATUS_LABEL, SEGMENT_LABEL } from '../utils/labels';

type Rec = { id: string } & Record<string, string | number | null | undefined>;
type Kind = 'contacts' | 'companies';

const KIND = {
  contacts: { noun: 'contato', plural: 'contatos', pairs: 'contact_duplicate_pairs', action: 'merge_contacts', fields: CONTACT_MERGE_FIELDS, name: (r: Rec) => String(r.full_name ?? ''), detail: '/contatos' },
  companies: { noun: 'empresa', plural: 'empresas', pairs: 'account_duplicate_pairs', action: 'merge_accounts', fields: ACCOUNT_MERGE_FIELDS, name: (r: Rec) => String(r.trade_name || r.legal_name || ''), detail: '/empresas' },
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
  const [done, setDone] = useState<string | null>(null);
  // Rest of a group after a merge, kept on screen while the server no longer lists it.
  const [carry, setCarry] = useState<{ kind: Kind; rows: Rec[] }[]>([]);
  const contacts = useQuery<DuplicatePair<Rec>>('contact_duplicate_pairs');
  const accounts = useQuery<DuplicatePair<Rec>>('account_duplicate_pairs');
  const canMerge = useQuery<{ merge: boolean }>('can_merge');
  const activities = useQuery<SalesActivityRow>('activities_list', {});
  const links = useQuery<SalesAccountContactRow>('account_contacts', {});
  useRefetchOnChange(contacts, accounts, activities, links);
  const { run, busy } = useRun();

  const cfg = KIND[kind];
  const source = kind === 'contacts' ? contacts : accounts;
  const listed = useMemo(() => groupPairs(source.rows), [source.rows]);
  // A carried group stays until the server lists all of its records together again.
  const carried = carry.filter((c) => c.kind === kind && !listed.some((g) => c.rows.every((r) => g.rows.some((x) => x.id === r.id))));
  const groups = [...carried.map((c) => ({ rows: c.rows, reasons: [t('still in the group')] })), ...listed];
  const counts = useMemo(() => ({ contacts: groupPairs(contacts.rows).length, companies: groupPairs(accounts.rows).length }), [contacts.rows, accounts.rows]);

  const fallback = queryFallback(source, t('Duplicates'));
  if (fallback) return fallback;

  const group = groups[Math.min(selected, groups.length - 1)];
  const key = group ? group.rows[0].id : '';
  const pair = group ? (swapped[key] ? [group.rows[1], group.rows[0]] : [group.rows[0], group.rows[1]]) : null;
  const tabLabel = (k: Kind, label: string) => (counts[k] ? `${label} · ${counts[k]}` : label);

  const moved = (id: string) =>
    kind === 'contacts'
      ? t('{{activities}} activities and {{links}} links to companies', {
          activities: activities.rows.filter((x) => x.contact_id === id).length,
          links: links.rows.filter((x) => x.contact_id === id).length,
        })
      : t('{{activities}} activities and {{links}} contacts', {
          activities: activities.rows.filter((x) => x.account_id === id).length,
          links: links.rows.filter((x) => x.account_id === id).length,
        });

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader title={t('Duplicates')} subtitle={t('Records that appear to be the same person or company. Choose what’s worth from each one and mix them together.')} />
      <ListSegmentTabs
        tabs={[{ key: 'contacts', label: tabLabel('contacts', t('Contacts')) }, { key: 'companies', label: tabLabel('companies', t('Companies')) }]}
        active={kind}
        onChange={(k) => {
          setKind(k as Kind);
          setSelected(0);
          setDone(null);
          setCarry([]);
        }}
      />
      {done && <Alert type="success" showIcon icon={<CheckCircleFilled />} closable onClose={() => setDone(null)} message={done} />}
      {!group || !pair ? (
        <Panel>
          <EmptyState title={t('No duplicate records')} description={t('When two records share the same e-mail, phone, document, or name, they appear here.')} />
        </Panel>
      ) : (
        <div style={{ display: 'grid', gap: 16, gridTemplateColumns: mobile ? '1fr' : '260px minmax(0, 1fr)', alignItems: 'start' }}>
          <div style={{ display: 'grid', gap: 8 }} role="list" aria-label={t('Duplicate groups')}>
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
            canMerge={canMerge.rows[0]?.merge === true}
            merging={busy === 'merge'}
            onMerge={async (fields) => {
              const ok = await run(cfg.action, { keep_id: pair[0].id, drop_id: pair[1].id, fields }, undefined, 'merge');
              if (!ok) return;
              const rest = carryOver(group.rows, pair[0], pair[1].id, fields as Partial<Rec>);
              const others = carry.filter((c) => c.kind !== kind || !c.rows.some((r) => r.id === pair[0].id || r.id === pair[1].id));
              setCarry(rest.length ? [{ kind, rows: rest }, ...others] : others);
              setSelected(0);
              setDone(`${t('{{name}} merged. The duplicate record was archived.', { name: cfg.name(pair[0]) })}${rest.length ? ` ${t('The others in the group remain below.')}` : ''}`);
            }}
          />
        </div>
      )}
    </Space>
  );
}

function Compare({ kind, a, b, extra, moved, canMerge, merging, onSwap, onMerge }: { kind: Kind; a: Rec; b: Rec; extra: number; moved: string; canMerge: boolean; merging: boolean; onSwap: () => void; onMerge: (fields: Record<string, string>) => void }) {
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
        aria-label={t('{{field}}: {{value}}', { field: f.label, value: text || t('empty') })}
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
      title={t('Merge {{kind}}', { kind: t(kind === 'contacts' ? 'contacts' : 'companies') })}
      extra={
        <Button size="small" icon={<SwapOutlined />} onClick={onSwap}>
          {t('Swap main record')}
        </Button>
      }
    >
      <div style={{ padding: 18 }}>
        <div style={{ display: 'grid', gridTemplateColumns: cols, gap: '4px 8px', alignItems: 'center' }}>
          {!mobile && <span />}
          <Head label={t('Main')} name={cfg.name(a)} id={a.id} to={cfg.detail} />
          <Head label={t('Duplicate')} name={cfg.name(b)} id={b.id} to={cfg.detail} />
          {!mobile && <Head label={t('Result')} name={t('Final record')} />}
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
            <div style={{ fontSize: 12, color: token.colorTextTertiary, marginBottom: 6 }}>{t('Result')}</div>
            {cfg.fields.map((f) => (
              <div key={f.key} style={{ fontSize: 13.5 }}>
                <span style={{ color: token.colorTextSecondary }}>{f.label}: </span>
                <strong style={{ fontWeight: 550 }}>{merged[f.key] ? show(f, { id: '', [f.key]: merged[f.key] }) : '—'}</strong>
              </div>
            ))}
          </div>
        )}
        <Typography.Paragraph type="secondary" style={{ margin: '16px 0 0', fontSize: 13 }}>
          {t('Go to the main record: {{moved}}.', { moved })} {extra > 0 ? (extra === 1 ? t('{{n}} other record continues in this group.', { n: extra }) : t('{{n}} other records continue in this group.', { n: extra })) : ''}
        </Typography.Paragraph>
      </div>
      <div style={{ padding: '12px 18px', borderTop: `1px solid ${token.colorBorderSecondary}`, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        {!canMerge && <Typography.Text type="secondary">{t('Only sales managers can merge records.')}</Typography.Text>}
        <Popconfirm
          title={t('Merge and archive the duplicate?')}
          description={t('The duplicate record leaves the lists and its history passes to the main one.')}
          okText={t('Merge')}
          cancelText={t('Back')}
          onConfirm={() => onMerge(pickedFromDuplicate(cfg.fields, b, picks))}
        >
          <Button type="primary" disabled={!canMerge} loading={merging}>{t('Merge records')}</Button>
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
        {conflict && <Pill tone="warning" dot={false}>{t('different')}</Pill>}
      </div>
      {mobile ? kids : <div role={role} aria-label={label} style={{ display: 'contents' }}>{kids}</div>}
    </>
  );
}
