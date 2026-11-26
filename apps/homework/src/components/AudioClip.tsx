import { Button, theme } from 'antd';
import { PlayCircleFilled } from '@ant-design/icons';
import { duration } from '../utils/time';

/** Static waveform for a recorded audio answer. Playback is wired with the backend; the button is a
 * placeholder affordance here. */
export function AudioClip({ waveform, seconds, onPlay }: { waveform: number[]; seconds: number; onPlay?: () => void }) {
  const { token } = theme.useToken();
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 12px',
        borderRadius: 12,
        border: `1px solid ${token.colorBorderSecondary}`,
        background: token.colorFillQuaternary,
      }}
    >
      <Button type="text" shape="circle" aria-label="Reproduzir áudio" icon={<PlayCircleFilled style={{ fontSize: 30, color: token.colorPrimary }} />} onClick={onPlay} />
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 2, height: 36 }} aria-hidden>
        {waveform.map((v, i) => (
          <span key={i} style={{ flex: 1, height: `${Math.max(12, v * 100)}%`, minWidth: 2, borderRadius: 2, background: `${token.colorPrimary}${i % 2 ? 'aa' : '66'}` }} />
        ))}
      </div>
      <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 13, color: token.colorTextSecondary, minWidth: 34, textAlign: 'right' }}>{duration(seconds)}</span>
    </div>
  );
}
