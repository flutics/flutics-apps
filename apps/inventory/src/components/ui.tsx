import { queryFallback as baseQueryFallback } from '../flutics-ui';

export {
  Avatar,
  EmptyState,
  ErrorState,
  Field,
  Meter,
  PageHeader,
  PageSkeleton,
  Panel,
  Pill,
  RowCard,
  Sku,
  StatGrid,
  StatTile,
  isDarkToken,
  mono,
  tabular,
  toneColors,
  type Tone,
} from '../flutics-ui';

type FallbackQuery = Parameters<typeof baseQueryFallback>[0] & { data?: unknown };

/** Skeleton and error only before the first response, so refetching with a new search term keeps the page (and input focus) mounted. */
export const queryFallback = (q: FallbackQuery, title: Parameters<typeof baseQueryFallback>[1]) =>
  baseQueryFallback({ ...q, loading: q.loading && !q.data, error: q.data ? null : q.error }, title);
