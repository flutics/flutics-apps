const TZ = 'America/Sao_Paulo';
const dayKey = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: TZ });

export type ActivityTab = 'open' | 'today' | 'overdue' | 'done';
type ActivityTimes = { due_at: string | null; done_at: string | null };

export function isOverdue(row: ActivityTimes, now = new Date()): boolean {
  return !row.done_at && !!row.due_at && new Date(row.due_at) < now;
}

/** Tab membership for sales.activities; "today" uses the São Paulo calendar day. */
export function inActivityTab(row: ActivityTimes, tab: ActivityTab, now = new Date()): boolean {
  if (tab === 'done') return !!row.done_at;
  if (row.done_at) return false;
  if (tab === 'open') return true;
  if (tab === 'overdue') return isOverdue(row, now);
  return !!row.due_at && dayKey(new Date(row.due_at)) === dayKey(now);
}
