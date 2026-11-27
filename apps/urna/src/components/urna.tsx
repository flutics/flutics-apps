import { theme } from 'antd';
import { mono } from '../flutics-ui';

/** The digit boxes that show the number as it is typed. */
export function NumberBoxes({ digits, total }: { digits: string; total: number }) {
  const { token } = theme.useToken();
  return (
    <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
      {/* Screen readers hear the typed number; the boxes themselves are decorative. */}
      <span aria-live="polite" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}>
        {digits ? `Número digitado: ${digits.split('').join(' ')}` : 'Nenhum número digitado'}
      </span>
      {Array.from({ length: total }).map((_, i) => {
        const ch = digits[i];
        return (
          <span
            key={i}
            aria-hidden
            style={{
              width: 40,
              height: 52,
              display: 'grid',
              placeItems: 'center',
              fontFamily: mono,
              fontSize: 28,
              fontWeight: 700,
              color: token.colorText,
              background: token.colorBgContainer,
              border: `2px solid ${ch ? token.colorText : token.colorBorder}`,
              borderRadius: 8,
            }}
          >
            {ch ?? ''}
          </span>
        );
      })}
    </div>
  );
}

export function Keypad({ onKey, disabled }: { onKey: (d: string) => void; disabled?: boolean }) {
  const { token } = theme.useToken();
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', ''];
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
      {keys.map((k, i) =>
        k ? (
          <button
            key={i}
            type="button"
            disabled={disabled}
            onClick={() => onKey(k)}
            aria-label={`Dígito ${k}`}
            style={{
              padding: 0,
              cursor: disabled ? 'not-allowed' : 'pointer',
              textAlign: 'center',
              height: 56,
              lineHeight: '56px',
              fontFamily: mono,
              fontSize: 24,
              fontWeight: 600,
              color: token.colorText,
              background: token.colorBgContainer,
              border: `1px solid ${token.colorBorder}`,
              borderRadius: 10,
              opacity: disabled ? 0.5 : 1,
            }}
            className="urna-key"
          >
            {k}
          </button>
        ) : (
          <span key={i} />
        ),
      )}
    </div>
  );
}

type ActionProps = {
  onCorrige: () => void;
  onBranco: () => void;
  onConfirma: () => void;
  corrigeEnabled: boolean;
  brancoEnabled: boolean;
  confirmaEnabled: boolean;
};

export function ActionBar({ onCorrige, onBranco, onConfirma, corrigeEnabled, brancoEnabled, confirmaEnabled }: ActionProps) {
  const { token } = theme.useToken();
  const base = {
    height: 54,
    padding: 0,
    border: '1px solid transparent',
    fontFamily: 'inherit',
    fontWeight: 700,
    fontSize: 14,
    letterSpacing: '0.04em',
    borderRadius: 10,
    cursor: 'pointer',
  };
  // Enabled keys carry the urna's own colours in both themes; disabled keys go flat.
  const key = (enabled: boolean, background: string) =>
    enabled ? { background, color: '#111827' } : { background: token.colorFillTertiary, color: token.colorTextTertiary, cursor: 'not-allowed' };
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
      <button type="button" onClick={onBranco} disabled={!brancoEnabled} style={{ ...base, ...key(brancoEnabled, '#FFFFFF'), borderColor: token.colorBorder }}>
        BRANCO
      </button>
      <button type="button" onClick={onCorrige} disabled={!corrigeEnabled} style={{ ...base, ...key(corrigeEnabled, '#F59E0B') }}>
        CORRIGE
      </button>
      <button type="button" onClick={onConfirma} disabled={!confirmaEnabled} style={{ ...base, ...key(confirmaEnabled, '#22C55E') }}>
        CONFIRMA
      </button>
    </div>
  );
}
