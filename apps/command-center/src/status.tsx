import { STATUS_LABEL, type Status } from './data';

const SHAPE: Record<Status, string> = {
  healthy: 'M8 1a7 7 0 1 1 0 14A7 7 0 0 1 8 1Z',
  warning: 'M8 .8 15.6 14.4H.4Z',
  critical: 'M5 .8h6L15.2 5v6L11 15.2H5L.8 11V5Z',
  unknown: 'M8 1a7 7 0 1 1 0 14A7 7 0 0 1 8 1Z',
};

const MARK: Record<Status, string> = {
  healthy: 'M4.6 8.3 7 10.6 11.4 5.8',
  warning: 'M8 5.6v4M8 11.7v.4',
  critical: 'M5.4 5.4l5.2 5.2M10.6 5.4l-5.2 5.2',
  unknown: 'M6 6.2c0-2.600 4.200-2.600 4.200 0 0 1.500-2.100 1.500-2.100 3.100M8.1 11.600v.4',
};

/** Shape plus mark carries the state without color. */
export function StatusGlyph({ status, size = 16 }: { status: Status; size?: number }) {
  return (
    <svg className={`cc-glyph cc-${status}`} width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <path d={SHAPE[status]} fill="currentColor" />
      <path d={MARK[status]} fill="none" stroke="var(--cc-glyph-ink)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function StatusText({ status }: { status: Status }) {
  return (
    <span className="cc-status">
      <StatusGlyph status={status} />
      {STATUS_LABEL[status]}
    </span>
  );
}
