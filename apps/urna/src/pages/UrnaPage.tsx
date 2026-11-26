import { theme } from 'antd';
import { mono } from '../flutics-ui';
import { ActionBar, Keypad, NumberBoxes } from '../components/urna';

/** Skeleton (stage 1): the ballot-box panel — header, number boxes, keypad and the CORRIGE / BRANCO /
 * CONFIRMA buttons — laid out but not yet wired to data. */
export function UrnaPage() {
  const { token } = theme.useToken();
  return (
    <div style={{ background: token.colorBgContainer, border: `1px solid ${token.colorBorderSecondary}`, borderRadius: 16, overflow: 'hidden', boxShadow: '0 8px 24px rgba(16,24,40,0.06)' }}>
      <div style={{ background: token.colorPrimary, color: '#fff', padding: '12px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: 11.5, opacity: 0.85, letterSpacing: '0.08em' }}>SEU VOTO PARA</div>
          <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: '0.04em' }}>CARGO</div>
        </div>
        <div style={{ fontSize: 12, opacity: 0.85, fontFamily: mono }}>1/2</div>
      </div>
      <div style={{ padding: 18, display: 'grid', gap: 16 }}>
        <NumberBoxes digits="" total={2} />
        <div style={{ minHeight: 120, display: 'grid', alignContent: 'center', textAlign: 'center', color: token.colorTextTertiary, fontSize: 14 }}>
          Digite o número do seu candidato
        </div>
        <Keypad onKey={() => undefined} disabled />
        <ActionBar onCorrige={() => undefined} onBranco={() => undefined} onConfirma={() => undefined} corrigeEnabled={false} brancoEnabled={false} confirmaEnabled={false} />
      </div>
    </div>
  );
}
