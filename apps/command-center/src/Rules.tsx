import { useState } from 'react';
import { t } from './i18n';
import { Alert, Button, InputNumber, Skeleton, Switch, Table } from 'antd';
import { action, toast, useQuery } from '@flutics/sdk';
import { NODES } from './data';
import { useRules, type RuleRow } from './ruleset';

const area = (slug: string | null) => NODES.find((n) => n.slug === slug)?.label ?? slug ?? '';

/** Runs the save; a failure surfaces as a toast and the table keeps the stored values. */
async function save(args: Record<string, unknown>) {
  try {
    await action('save_rule', args);
    return true;
  } catch (e) {
    toast(e instanceof Error && e.message ? e.message : t('Could not save the rule.'), 'error');
    return false;
  }
}

function Limit({ rule, field, admin, onSaved }: { rule: RuleRow; field: 'warn' | 'crit'; admin: boolean; onSaved: () => unknown }) {
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const label = t('{{level}} for {{area}}', { level: field === 'warn' ? t('Warning') : t('Critical'), area: area(rule.subsystem) });
  if (!admin) return <span>{rule[field]}</span>;
  return (
    <InputNumber size="small" min={1} max={999} precision={0} key={`${rule.id}-${rule.version}-${attempt}`} defaultValue={rule[field] ?? 1} disabled={busy} aria-label={label} style={{ width: 72 }}
      onBlur={async (e) => {
        const next = Number(e.target.value);
        if (!Number.isInteger(next) || next < 1 || next > 999 || next === rule[field]) return;
        setBusy(true);
        try {
          if (await save({ id: rule.id, [field]: next })) await onSaved();
        } finally {
          setBusy(false);
          setAttempt((n) => n + 1); // remount so the field shows the stored value after a failed save
        }
      }}
      onPressEnter={(e) => (e.target as HTMLInputElement).blur()} />
  );
}

export function Rules() {
  const q = useRules();
  const admin = useQuery<{ admin: boolean }>('can_edit_rules', {}).rows[0]?.admin === true;
  const [busyId, setBusyId] = useState<string>();
  if (!q.data) {
    return q.error
      ? <Alert type="error" showIcon message={t('Could not read the rules.')} description={q.error.message} action={<Button size="small" onClick={() => void q.refetch()}>{t('Retry')}</Button>} />
      : <Skeleton active paragraph={{ rows: 8 }} />;
  }
  const of = (scope: RuleRow['scope']) => q.rows.filter((r) => r.scope === scope);
  const toggle = async (r: RuleRow, enabled: boolean) => {
    setBusyId(r.id);
    try {
      if (await save({ id: r.id, enabled })) await q.refetch();
    } finally {
      setBusyId(undefined);
    }
  };
  const empty = t('No rules configured.');

  return (
    <div className="cc-stack">
      {q.error && (
        <Alert
          type="warning"
          showIcon
          message={t('Showing the last reading; the refresh failed.')}
          action={<Button size="small" onClick={() => void q.refetch()}>{t('Retry')}</Button>}
        />
      )}
      <section className="cc-frame" aria-label={t('Central rules')}>
        <div className="cc-fhead">
          <h2>{t('Central rules')}</h2>
          <span className="cc-note">{admin ? t('Items needed for the area to change state. Edit and leave the field to save.') : t('Only administrators adjust the limits.')}</span>
        </div>
        <Table<RuleRow> size="middle" pagination={false} rowKey="id" dataSource={of('central')} scroll={{ x: 640 }} locale={{ emptyText: empty }}
          columns={[
            { title: t('Name'), dataIndex: 'name', render: (v, r) => <span><b>{v}</b><br /><span className="cc-note">{r.description}</span></span> },
            { title: t('Subsystem'), dataIndex: 'subsystem', render: (v) => area(v) },
            { title: t('Warning'), key: 'warn', align: 'right', render: (_, r) => <Limit rule={r} field="warn" admin={admin} onSaved={q.refetch} /> },
            { title: t('Critical'), key: 'crit', align: 'right', render: (_, r) => <Limit rule={r} field="crit" admin={admin} onSaved={q.refetch} /> },
            { title: t('Version'), dataIndex: 'version', align: 'right' },
            { title: t('Active'), key: 'on', align: 'center', render: (_, r) => <Switch checked={r.enabled} disabled={!admin} loading={busyId === r.id} onChange={(v) => void toggle(r, v)} aria-label={r.enabled ? t('Turn off the {{name}} rule', { name: r.name }) : t('Turn on the {{name}} rule', { name: r.name })} /> },
          ]} />
      </section>
      <section className="cc-frame" aria-label={t('App rules')}>
        <div className="cc-fhead"><h2>{t('App rules')}</h2></div>
        <Table<RuleRow> size="middle" pagination={false} rowKey="id" dataSource={of('app')} locale={{ emptyText: empty }}
          columns={[
            { title: t('Name'), dataIndex: 'name', render: (v, r) => <span><b>{v}</b><br /><span className="cc-note">{r.description}</span></span> },
            { title: t('App'), dataIndex: 'app' },
          ]} />
      </section>
      <section className="cc-frame" aria-label={t('Policies')}>
        <div className="cc-fhead"><h2>{t('Policies')}</h2></div>
        {of('policy').length === 0 ? <p className="cc-note">{empty}</p> : (
          <ul className="cc-failures">
            {of('policy').map((r) => <li key={r.id}><div><b>{r.name}</b><br /><span className="cc-note">{r.description}</span></div></li>)}
          </ul>
        )}
      </section>
    </div>
  );
}
