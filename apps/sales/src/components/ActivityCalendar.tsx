import { t } from '../i18n';
import { useMemo, useState } from 'react';
import { Button, Segmented, theme } from 'antd';
import { LeftOutlined, RightOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { useQuery } from '@flutics/sdk';
import { currentLocale, toneColors, useRefetchOnChange, type SalesActivityRow, type Tone } from '../flutics-ui';
import { ActivityKind } from './ActivityKind';
import { isOverdue } from '../domain/activities';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { ACTIVITY_KIND_LABEL } from '../utils/labels';

const TZ = 'America/Sao_Paulo';
const key = (d: Date | Dayjs) => (dayjs.isDayjs(d) ? d.format('YYYY-MM-DD') : d.toLocaleDateString('en-CA', { timeZone: TZ }));
const time = (iso: string) => new Date(iso).toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit', timeZone: TZ });
// Intl, not dayjs locales: embedded apps can only import the bare packages.
const pt = (d: Dayjs, o: Intl.DateTimeFormatOptions) => d.toDate().toLocaleDateString(currentLocale(), o);
const monday = (d: Dayjs) => d.subtract((d.day() + 6) % 7, 'day');
const KIND_TONE: Record<string, Tone> = { call: 'info', visit: 'success', email: 'neutral', note: 'neutral', task: 'primary' };
export type CalendarView = 'week' | 'month';

export function ActivityCalendar({ rows, view, onOpen }: { rows: SalesActivityRow[]; view: CalendarView; onOpen: (r: SalesActivityRow) => void }) {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const now = new Date();
  const today = key(now);
  const [anchor, setAnchor] = useState(() => dayjs(today));
  const [onlyTasks, setOnlyTasks] = useState(false);
  const [picked, setPicked] = useState(today);

  const start = view === 'week' ? monday(anchor) : monday(anchor.startOf('month'));
  const weeks = view === 'week' ? 1 : Math.ceil((anchor.startOf('month').diff(start, 'day') + anchor.daysInMonth()) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => start.add(i, 'day'));
  // Only the visible window is fetched (the server filters by due date); São Paulo has no daylight saving.
  const win = useQuery<SalesActivityRow>('activities_list', {
    due_from: `${days[0].format('YYYY-MM-DD')}T00:00:00-03:00`,
    due_to: `${days[days.length - 1].add(1, 'day').format('YYYY-MM-DD')}T00:00:00-03:00`,
  });
  useRefetchOnChange(win);

  const byDay = useMemo(() => {
    const m = new Map<string, SalesActivityRow[]>();
    for (const r of win.rows) {
      if (!r.due_at || (onlyTasks && r.kind !== 'task')) continue;
      const k = key(new Date(r.due_at));
      m.set(k, [...(m.get(k) ?? []), r]);
    }
    m.forEach((v) => v.sort((x, y) => x.due_at!.localeCompare(y.due_at!)));
    return m;
  }, [win.rows, onlyTasks]);
  const unscheduled = rows.filter((r) => !r.due_at && (!onlyTasks || r.kind === 'task')).length;

  const step = (n: number) => setAnchor(anchor.add(n, view === 'week' ? 'week' : 'month'));
  const title =
    view === 'month'
      ? pt(anchor, { month: 'long', year: 'numeric' })
      : `${pt(start, { day: 'numeric', month: 'short' })} a ${pt(start.add(6, 'day'), { day: 'numeric', month: 'short', year: 'numeric' })}`;

  const chip = (r: SalesActivityRow, compact = false) => {
    const c = toneColors(token, KIND_TONE[r.kind] ?? 'neutral');
    const late = isOverdue(r, now);
    return (
      <button
        key={r.id}
        type="button"
        onClick={() => onOpen(r)}
        title={`${ACTIVITY_KIND_LABEL[r.kind]}: ${r.subject}${r.account_name ? ` · ${r.account_name}` : ''}`}
        style={{
          all: 'unset',
          boxSizing: 'border-box',
          width: '100%',
          cursor: 'pointer',
          display: 'block',
          padding: compact ? '2px 6px' : '5px 8px',
          borderRadius: 6,
          borderLeft: `3px solid ${late ? token.colorError : c.solid}`,
          background: c.bg,
          color: r.done_at ? token.colorTextTertiary : c.fg,
          textDecoration: r.done_at ? 'line-through' : undefined,
          fontSize: 12,
          lineHeight: '16px',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: compact ? 'nowrap' : 'normal',
        }}
        className="crm-chip"
      >
        <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{time(r.due_at!)}</span> {r.subject}
        {!compact && r.account_name && <span style={{ display: 'block', opacity: 0.8 }}>{r.account_name}</span>}
      </button>
    );
  };

  const dayHead = (d: Dayjs, big = false) => {
    const isToday = key(d) === today;
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: token.colorTextSecondary }}>
        {big && <span>{pt(d, { weekday: 'short' })}</span>}
        <span
          style={{
            minWidth: 24,
            height: 24,
            padding: '0 4px',
            borderRadius: 12,
            display: 'inline-grid',
            placeItems: 'center',
            fontWeight: 600,
            fontVariantNumeric: 'tabular-nums',
            background: isToday ? token.colorPrimary : undefined,
            color: isToday ? token.colorTextLightSolid : token.colorText,
          }}
        >
          {d.date()}
        </span>
      </span>
    );
  };

  const agenda = (list: Dayjs[]) => (
    <div style={{ display: 'grid', gap: 10 }}>
      {list.map((d) => {
        const items = byDay.get(key(d)) ?? [];
        if (!items.length && key(d) !== today && view === 'month') return null;
        return (
          <div key={key(d)}>
            <div style={{ marginBottom: 4 }}>
              {pt(d, { weekday: 'long', day: 'numeric', month: 'long' })}
              {key(d) === today && <span style={{ color: token.colorPrimary, fontWeight: 600 }}> {t('· today')}</span>}
            </div>
            <div style={{ display: 'grid', gap: 4 }}>{items.length ? items.map((r) => chip(r)) : <span style={{ color: token.colorTextTertiary, fontSize: 13 }}>{t('No activities')}</span>}</div>
          </div>
        );
      })}
    </div>
  );

  const border = `1px solid ${token.colorBorderSecondary}`;
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
        <Button aria-label={t('Previous')} icon={<LeftOutlined />} onClick={() => step(-1)} />
        <Button aria-label={t('Next')} icon={<RightOutlined />} onClick={() => step(1)} />
        <Button onClick={() => setAnchor(dayjs(today))}>{t('Today')}</Button>
        <strong style={{ fontSize: 16, marginLeft: 4 }}>{title.charAt(0).toUpperCase() + title.slice(1)}</strong>
        <span style={{ flex: 1 }} />
        <Segmented value={onlyTasks ? 'tasks' : 'all'} onChange={(v) => setOnlyTasks(v === 'tasks')} options={[{ value: 'all', label: t('Everything') }, { value: 'tasks', label: t('Tasks only') }]} />
      </div>

      {mobile && view === 'week' ? (
        agenda(days)
      ) : (
        <div style={{ border, borderRadius: 14, overflow: 'hidden', background: token.colorBgContainer }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', background: token.colorFillQuaternary }}>
            {days.slice(0, 7).map((d) => (
              <div key={d.day()} style={{ padding: '8px 8px', fontSize: 12.5, fontWeight: 600, color: token.colorTextSecondary, borderBottom: border }}>
                {pt(d, { weekday: mobile ? 'narrow' : 'short' })}
              </div>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
            {days.map((d, i) => {
              const items = byDay.get(key(d)) ?? [];
              const outside = view === 'month' && d.month() !== anchor.month();
              const weekend = d.day() === 0 || d.day() === 6;
              const limit = view === 'week' ? 12 : 3;
              return (
                <div
                  key={key(d)}
                  onClick={mobile ? () => setPicked(key(d)) : undefined}
                  style={{
                    minHeight: mobile ? 56 : view === 'week' ? 320 : 112,
                    padding: mobile ? 4 : 8,
                    borderLeft: i % 7 ? border : undefined,
                    borderTop: i >= 7 ? border : undefined,
                    background: key(d) === picked && mobile ? `${token.colorPrimary}12` : weekend ? token.colorFillQuaternary : undefined,
                    opacity: outside ? 0.45 : 1,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  {dayHead(d)}
                  {mobile ? (
                    <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                      {items.slice(0, 4).map((r) => (
                        <span key={r.id} style={{ width: 6, height: 6, borderRadius: 3, background: isOverdue(r, now) ? token.colorError : toneColors(token, KIND_TONE[r.kind] ?? 'neutral').solid }} />
                      ))}
                    </div>
                  ) : (
                    <>
                      {items.slice(0, limit).map((r) => chip(r, view === 'month'))}
                      {items.length > limit && <span style={{ fontSize: 12, color: token.colorTextSecondary }}>{t('+{{n}} more', { n: items.length - limit })}</span>}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {mobile && view === 'month' && <div style={{ marginTop: 14 }}>{agenda([dayjs(picked)])}</div>}

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 12, fontSize: 12.5, color: token.colorTextSecondary }}>
        {Object.keys(ACTIVITY_KIND_LABEL).map((k) => (
          <ActivityKind key={k} kind={k} />
        ))}
        {unscheduled > 0 && <span>{t('{{n}} without a due date (outside the calendar)', { n: unscheduled })}</span>}
      </div>
    </div>
  );
}
