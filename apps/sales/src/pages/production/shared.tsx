import { Pill, type Tone } from '../../components/ui';
import { WO_STATUS, woStatusLabel, type WoStatus } from './model';

export const WO_TONE: Record<WoStatus, Tone> = { planned: 'neutral', released: 'info', in_production: 'primary', qc: 'warning', done: 'success' };
export const WoPill = ({ status }: { status: WoStatus }) => <Pill tone={WO_TONE[status]}>{woStatusLabel(status)}</Pill>;
export const STATUS_KEYS = WO_STATUS.map((s) => s.key);
export const workOrderPath = (id: string) => `/producao/ordens/${id}`;
/** dd/mm for a bare YYYY-MM-DD; formatDateShort would apply the shop timezone and show the day before. */
export const dm = (d: string | null) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '—');
