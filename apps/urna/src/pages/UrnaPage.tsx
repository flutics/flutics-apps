import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, theme } from 'antd';
import { CheckCircleFilled, CheckOutlined, DisconnectOutlined, ProfileOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { UrnaCandidatoRow, UrnaCargoRow, UrnaLinkRow, UrnaPartidoRow } from '../data/model';
import { resolve } from '../data/resolve';
import { EmptyState, ErrorState, PageSkeleton, mono } from '../flutics-ui';
import { ActionBar, Keypad, NumberBoxes } from '../components/urna';
import { demo } from '../utils/demo';

function Foto({ src, size }: { src: string | null; size: number }) {
  const { token } = theme.useToken();
  const style = { width: size, height: size, borderRadius: 10, objectFit: 'cover' as const, border: `1px solid ${token.colorBorderSecondary}` };
  // The name is always written next to the photo, so the image itself is decorative.
  return src ? <img src={src} alt="" style={style} /> : <div style={{ ...style, background: token.colorFillSecondary }} />;
}

function CandidatoCard({ c, cargo }: { c: UrnaCandidatoRow; cargo: UrnaCargoRow }) {
  const { token } = theme.useToken();
  const vice = cargo.possui_vice && c.vice_nome;
  const line = (label: string, value: string) => (
    <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
      <span style={{ fontSize: 12.5, color: token.colorTextSecondary, width: 56, flexShrink: 0 }}>{label}</span>
      <span style={{ fontSize: 15, fontWeight: 600 }}>{value}</span>
    </div>
  );
  return (
    <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
      <div style={{ flex: 1, minWidth: 0, display: 'grid', gap: 8 }}>
        {line('Nome', c.nome)}
        {line('Partido', c.partido)}
        {vice && line('Vice', `${c.vice_nome}${c.vice_partido ? ` (${c.vice_partido})` : ''}`)}
      </div>
      <div style={{ display: 'grid', gap: 8, justifyItems: 'end', flexShrink: 0 }}>
        <Foto src={c.foto_data_url} size={96} />
        {vice && <Foto src={c.vice_foto_data_url} size={48} />}
      </div>
    </div>
  );
}

function Banner({ title, detail, tone = 'neutral' }: { title: string; detail?: string; tone?: 'neutral' | 'danger' }) {
  const { token } = theme.useToken();
  return (
    <div style={{ textAlign: 'center' }}>
      {detail && <div style={{ fontSize: 14, color: token.colorTextSecondary, marginBottom: 6 }}>{detail}</div>}
      <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: '0.04em', color: tone === 'danger' ? token.colorError : token.colorText }}>{title}</div>
    </div>
  );
}

/** The ballot-box panel that every kiosk screen sits in. */
function Panel({ children }: { children: ReactNode }) {
  const { token } = theme.useToken();
  return (
    <div style={{ background: token.colorBgContainer, border: `1px solid ${token.colorBorderSecondary}`, borderRadius: 16, overflow: 'hidden', boxShadow: '0 8px 24px rgba(16,24,40,0.06)' }}>
      {children}
    </div>
  );
}

// Stable ref: focuses a screen's heading once, when it appears.
const focusOnMount = (el: HTMLElement | null) => el?.focus();

function Ballot({ cargos, candidatos, partidos, onDone }: { cargos: UrnaCargoRow[]; candidatos: UrnaCandidatoRow[]; partidos: UrnaPartidoRow[]; onDone: () => void }) {
  const { token } = theme.useToken();
  const [index, setIndex] = useState(0);
  const [digits, setDigits] = useState('');
  const [branco, setBranco] = useState(false);
  const cargo = cargos[index];
  const res = resolve(digits, cargo, candidatos, partidos);

  // Action keys disable themselves and each cargo replaces the last, so move focus to the heading:
  // keyboard users keep their place and screen readers hear which cargo they are on.
  const heading = useRef<HTMLHeadingElement>(null);
  const focusHeading = () => heading.current?.focus();
  useEffect(focusHeading, [cargo.id]);

  const press = (d: string) => {
    if (branco) return;
    if (digits.length >= cargo.digitos) return;
    setDigits(digits + d);
  };
  const corrige = () => {
    setDigits('');
    setBranco(false);
    focusHeading();
  };
  const confirmaEnabled = branco || res.kind === 'candidato' || res.kind === 'legenda' || res.kind === 'nulo';

  // Backend not wired: a confirmed vote would be appended to the cédula and sent by votar_cedula.
  const confirma = () => {
    if (index + 1 >= cargos.length) {
      demo('Registrar voto')();
      onDone();
      return;
    }
    setIndex(index + 1);
    setDigits('');
    setBranco(false);
  };

  return (
    <Panel>
      <div style={{ background: token.colorPrimary, color: '#fff', padding: '12px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: 11.5, opacity: 0.85, letterSpacing: '0.08em' }}>SEU VOTO PARA</div>
          <h1 ref={heading} tabIndex={-1} style={{ margin: 0, fontSize: 22, fontWeight: 700, letterSpacing: '0.04em' }}>{cargo.nome.toUpperCase()}</h1>
        </div>
        <div style={{ fontSize: 13 }}>Cargo {index + 1} de {cargos.length}</div>
      </div>

      <div style={{ padding: 18, display: 'grid', gap: 16 }}>
        <NumberBoxes digits={digits} total={cargo.digitos} />

        <div style={{ minHeight: 168, display: 'grid', alignContent: 'center' }} aria-live="polite">
          {branco ? (
            <Banner title="VOTO EM BRANCO" />
          ) : res.kind === 'candidato' ? (
            <CandidatoCard c={res.candidato} cargo={cargo} />
          ) : res.kind === 'legenda' ? (
            <Banner title={res.partido.sigla} detail="VOTO DE LEGENDA" />
          ) : res.kind === 'nulo' ? (
            <Banner title="VOTO NULO" detail="NÚMERO ERRADO" tone="danger" />
          ) : (
            <div style={{ textAlign: 'center', color: token.colorTextSecondary, fontSize: 14 }}>
              {cargo.voto_em_legenda ? 'Digite o número do candidato ou do partido' : 'Digite o número do seu candidato'}
            </div>
          )}
        </div>

        <Keypad onKey={press} disabled={branco} />
        <ActionBar
          onCorrige={corrige}
          onBranco={() => { setDigits(''); setBranco(true); focusHeading(); }}
          onConfirma={confirma}
          corrigeEnabled={digits.length > 0 || branco}
          brancoEnabled={digits.length === 0 && !branco}
          confirmaEnabled={confirmaEnabled}
        />
      </div>
    </Panel>
  );
}

export function UrnaPage() {
  const linkQ = useQuery<UrnaLinkRow>('urna_link', {});
  const cargosQ = useQuery<UrnaCargoRow>('urna_cargos', {});
  const candidatosQ = useQuery<UrnaCandidatoRow>('urna_candidatos', {});
  const partidosQ = useQuery<UrnaPartidoRow>('urna_partidos', {});
  const [started, setStarted] = useState(false);
  const [done, setDone] = useState(false);
  const { token } = theme.useToken();

  // The ballot waits for all four: without candidates, a valid number would read as VOTO NULO.
  const queries = [linkQ, cargosQ, candidatosQ, partidosQ];
  if (queries.some((q) => q.error)) {
    return (
      <Panel>
        <ErrorState description="Não foi possível abrir a urna. Tente novamente." onRetry={() => queries.forEach((q) => void q.refetch())} />
      </Panel>
    );
  }
  if (queries.some((q) => q.loading)) return <PageSkeleton />;

  const link = linkQ.rows[0];
  const cargos = [...cargosQ.rows].sort((a, b) => a.ordem - b.ordem);
  const blocked = !link?.has_link
    ? { icon: <DisconnectOutlined />, title: 'Link inválido', description: 'Peça um novo link de votação à mesa receptora.' }
    : link.used_at
      ? { icon: <CheckOutlined />, title: 'Voto já registrado', description: 'Este link já foi usado. Cada link vale para um único voto.' }
      : !cargos.length
        ? { icon: <ProfileOutlined />, title: 'Nenhum cargo em votação', description: 'Avise a mesa receptora.' }
        : null;

  if (blocked) {
    return (
      <Panel>
        <EmptyState {...blocked} />
      </Panel>
    );
  }

  if (done) {
    return (
      <Panel>
        <div style={{ textAlign: 'center', padding: '72px 24px' }}>
          <h1 ref={focusOnMount} tabIndex={-1} aria-describedby="urna-fim" style={{ margin: 0, fontSize: 96, lineHeight: 1, fontWeight: 800, letterSpacing: '0.06em' }}>FIM</h1>
          <div id="urna-fim" style={{ marginTop: 24, fontSize: 18, fontWeight: 600 }}>
            <CheckCircleFilled aria-hidden style={{ color: token.colorSuccess, marginRight: 8 }} />
            Seu voto foi registrado
          </div>
          <div style={{ marginTop: 6, fontSize: 14, color: token.colorTextSecondary }}>Obrigado por participar da simulação.</div>
        </div>
      </Panel>
    );
  }

  if (!started) {
    return (
      <Panel>
        <div style={{ textAlign: 'center', padding: '32px 24px', display: 'grid', gap: 20, justifyItems: 'center' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>Pronto para votar</h1>
            {link.label && <div style={{ marginTop: 4, fontSize: 13.5, color: token.colorTextSecondary }}>{link.label}</div>}
          </div>
          {/* The voting order is a real sequence, so it is numbered. */}
          <ol style={{ margin: 0, padding: 0, listStyle: 'none', alignSelf: 'stretch', justifySelf: 'stretch', textAlign: 'left' }}>
            {cargos.map((c, i) => (
              <li key={c.id} style={{ display: 'flex', alignItems: 'baseline', gap: 12, padding: '12px 4px', borderTop: `1px solid ${token.colorBorderSecondary}` }}>
                <span style={{ fontFamily: mono, fontWeight: 700 }}>{i + 1}</span>
                <span style={{ fontWeight: 600, flex: 1 }}>{c.nome}</span>
                <span style={{ fontSize: 13, color: token.colorTextSecondary }}>{c.digitos} dígitos</span>
              </li>
            ))}
          </ol>
          <Button type="primary" size="large" block onClick={() => setStarted(true)} style={{ height: 52, fontSize: 16, fontWeight: 600 }}>
            Iniciar votação
          </Button>
        </div>
      </Panel>
    );
  }

  return <Ballot cargos={cargos} candidatos={candidatosQ.rows} partidos={partidosQ.rows} onDone={() => setDone(true)} />;
}
