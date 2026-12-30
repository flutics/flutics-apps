import type { ReactNode } from 'react';
import { t } from '../i18n';
import { Table, theme } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { ErrorState, Panel } from './ui';
import { tabular } from '../flutics-ui';

type QueryLike<T> = { rows: T[]; loading: boolean; error: unknown; refetch: () => unknown };

/** Related list on a detail page: one query, its own loading / error / empty states. */
export function RelatedPanel<T extends object>({
  title,
  extra,
  query,
  columns,
  empty,
  rowKey = 'id',
  narrow = false,
}: {
  title: string;
  extra?: ReactNode;
  query: QueryLike<T>;
  columns: ColumnsType<T>;
  empty: string;
  rowKey?: string | ((row: T) => string);
  /** Side-column panel: fit the column width instead of a 600px table. */
  narrow?: boolean;
}) {
  const { token } = theme.useToken();
  return (
    <Panel
      title={
        <span>
          {title}
          {query.rows.length > 0 && <span style={{ ...tabular, marginLeft: 8, fontWeight: 500, color: token.colorTextTertiary }}>{query.rows.length}</span>}
        </span>
      }
      extra={extra}
      padded={false}
      style={{ overflow: 'hidden' }}
    >
      {query.error ? (
        <ErrorState title={t('Could not load {{title}}', { title: title.toLowerCase() })} onRetry={() => void query.refetch()} />
      ) : (
        <Table<T>
          size="small"
          rowKey={rowKey as never}
          columns={columns}
          dataSource={query.rows}
          loading={query.loading}
          pagination={false}
          // Fits the panel on desktop (long text columns ellipsize); scrolls sideways on phones.
          scroll={narrow ? undefined : { x: 600 }}
          locale={{ emptyText: <div style={{ padding: '18px 0', color: token.colorTextSecondary, fontSize: 13 }}>{empty}</div> }}
        />
      )}
    </Panel>
  );
}
