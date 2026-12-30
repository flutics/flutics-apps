import type { ReactNode } from 'react';
import { Button, Typography, theme } from 'antd';
import { WarningOutlined } from '@ant-design/icons';
import { PageHeader, PageSkeleton, Panel } from '../components';
import { t } from '../i18n';

export function ErrorState({
  title = t('Could not load'),
  description,
  onRetry,
  retryLabel = t('Retry'),
  loading,
}: {
  title?: string;
  description?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  loading?: boolean;
}) {
  const { token } = theme.useToken();
  return (
    <div style={{ padding: '40px 24px', textAlign: 'center' }} role="alert">
      <div
        style={{
          width: 48,
          height: 48,
          margin: '0 auto 14px',
          borderRadius: 14,
          display: 'grid',
          placeItems: 'center',
          fontSize: 20,
          background: `${token.colorError}18`,
          color: token.colorError,
        }}
      >
        <WarningOutlined />
      </div>
      <div style={{ fontWeight: 600, fontSize: 15 }}>{title}</div>
      {description ? (
        <Typography.Paragraph type="secondary" style={{ maxWidth: 380, margin: '6px auto 0', fontSize: 13 }}>
          {description}
        </Typography.Paragraph>
      ) : null}
      {onRetry ? (
        <Button onClick={onRetry} loading={loading} style={{ marginTop: 16 }}>
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
type QueryLike = { loading: boolean; error: unknown; rows: unknown[]; refetch: () => unknown };

/** Page-level fallback for a useQuery result: header + ErrorState on failure, PageSkeleton on first load, else null. */
export function queryFallback(q: QueryLike, title: ReactNode): ReactNode {
  if (q.error) {
    return (
      <>
        <PageHeader title={title} />
        <Panel>
          <ErrorState description={t('Check your connection and try again.')} onRetry={() => void q.refetch()} />
        </Panel>
      </>
    );
  }
  if (q.loading && !q.rows.length) return <PageSkeleton />;
  return null;
}
