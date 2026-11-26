import { useState } from 'react';
import { Button, Result, theme } from 'antd';
import { CheckCircleFilled } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { UrnaCandidatoRow, UrnaCargoRow, UrnaLinkRow, UrnaPartidoRow } from '../data/model';
import { resolve } from '../data/resolve';
import { EmptyState, ErrorState, PageSkeleton, mono } from '../flutics-ui';
import { ActionBar, Keypad, NumberBoxes } from '../components/urna';
import { demo } from '../utils/demo';

function CandidatoCard({ c, cargo }: { c: UrnaCandidatoRow; cargo: UrnaCargoRow }) {
  const { token } = theme.useToken();
  const line = (label: string, value: string) => (
    <div style={{ display: 'flex', gap: 8 }}>
      <span style={{ fontSize: 12.5, color: token.colorTextTertiary, width: 64, flexShrink: 0 }}>{label}</span>
      <span style={{ fontSize: 14, fontWeight: 600 }}>{value}</span>
    </div>
  );
  return (
    <div style={{ display: 'flex', gap: 14 }}>
      <div style={{ flex: 1, minWidth: 0, display: 'grid', gap: 6, alignContent: 'center' }}>
        {line('Nome', c.nome)}
        {line('Partido', c.partido)}
        {cargo.possui_vice && c.vice_nome && line('Vice', c.vice_nome)}
      </div>
      {c.foto_data_url ? (
        <img src={c.foto_data_url} alt={c.nome} width={96} height={96} style={{ borderRadius: 12, objectFit: 'cover', flexShrink: 0, border: `1px solid ${token.colorBorderSecondary}` }} />
      ) : (
        <div style={{ width: 96, height: 96, borderRadius: 12, background: token.colorFillSecondary }} />
      )}
    </div>
  );
}

function Banner({ title, tone }: { title: string; tone: 'neutral' | 'danger' }) {
  const { token } = theme.useToken();
  const color = tone === 'danger' ? token.colorError : token.colorTextSecondary;
  return <div style={{ textAlign: 'center', padding: '22px 0', fontSize: 22, fontWeight: 700, letterSpacing: '0.06em', color }}>{title}</div>;
}

function Ballot({ cargos, candidatos, partidos, total, onDone }: { cargos: UrnaCargoRow[]; candidatos: UrnaCandidatoRow[]; partidos: UrnaPartidoRow[]; total: number; onDone: () => void }) {
  const { token } = theme.useToken();
  const [index, setIndex] = useState(0);
  const [digits, setDigits] = useState('');
  const [branco, setBranco] = useState(false);
  const cargo = cargos[index];
  const res = resolve(digits, cargo, candidatos, partidos);

  const press = (d: string) => {
    if (branco) return;
    if (digits.length >= cargo.digitos) return;
    setDigits(digits + d);
  };
  const corrige = () => {
    setDigits('');
    setBranco(false);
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
    <div style={{ background: token.colorBgContainer, border: `1px solid ${token.colorBorderSecondary}`, borderRadius: 16, overflow: 'hidden', boxShadow: '0 8px 24px rgba(16,24,40,0.06)' }}>
      <div style={{ background: token.colorPrimary, color: '#fff', padding: '12px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: 11.5, opacity: 0.85, letterSpacing: '0.08em' }}>SEU VOTO PARA</div>
          <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: '0.04em' }}>{cargo.nome.toUpperCase()}</div>
        </div>
        <div style={{ fontSize: 12, opacity: 0.85, fontFamily: mono }}>{index + 1}/{total}</div>
      </div>

      <div style={{ padding: 18, display: 'grid', gap: 16 }}>
        <NumberBoxes digits={digits} total={cargo.digitos} />

        <div style={{ minHeight: 120, display: 'grid', alignContent: 'center' }} aria-live="polite">
          {branco ? (
            <Banner title="VOTO EM BRANCO" tone="neutral" />
          ) : res.kind === 'candidato' ? (
            <CandidatoCard c={res.candidato} cargo={cargo} />
          ) : res.kind === 'legenda' ? (
            <div style={{ textAlign: 'center', padding: '14px 0' }}>
              <div style={{ fontSize: 13, color: token.colorTextTertiary, letterSpacing: '0.06em' }}>VOTO DE LEGENDA</div>
              <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{res.partido.sigla}</div>
            </div>
          ) : res.kind === 'nulo' ? (
            <Banner title="VOTO NULO" tone="danger" />
          ) : (
            <div style={{ textAlign: 'center', color: token.colorTextTertiary, fontSize: 14 }}>
              {cargo.voto_em_legenda ? 'Digite o número do candidato ou do partido' : 'Digite o número do seu candidato'}
            </div>
          )}
        </div>

        <Keypad onKey={press} disabled={branco} />
        <ActionBar
          onCorrige={corrige}
          onBranco={() => { setDigits(''); setBranco(true); }}
          onConfirma={confirma}
          corrigeEnabled={digits.length > 0 || branco}
          brancoEnabled={digits.length === 0 && !branco}
          confirmaEnabled={confirmaEnabled}
        />
      </div>
    </div>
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

  if (linkQ.error || cargosQ.error) return <ErrorState description="Não foi possível abrir a urna. Tente novamente." onRetry={() => { void linkQ.refetch(); void cargosQ.refetch(); }} />;
  if (linkQ.loading || cargosQ.loading) return <PageSkeleton />;

  const link = linkQ.rows[0];
  const cargos = [...cargosQ.rows].sort((a, b) => a.ordem - b.ordem);

  if (!link || !link.has_link) return <EmptyState title="Link inválido" description="Peça um novo link de votação à mesa receptora." />;
  if (link.used_at) return <EmptyState title="Voto já registrado" description="Este link já foi utilizado." />;

  if (done) {
    return (
      <Result
        icon={<CheckCircleFilled style={{ color: token.colorSuccess }} />}
        title="FIM"
        subTitle="Seu voto foi registrado. Obrigado por participar da simulação."
      />
    );
  }

  if (!started) {
    return (
      <div style={{ textAlign: 'center', padding: '24px 8px', display: 'grid', gap: 16, justifyItems: 'center' }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Pronto para votar</h1>
        <div style={{ fontSize: 15, color: 'inherit' }}>Você vai votar para <strong>{cargos.length}</strong> {cargos.length === 1 ? 'cargo' : 'cargos'}.</div>
        <div style={{ fontSize: 13, opacity: 0.7 }}>{link.label}</div>
        <Button type="primary" size="large" onClick={() => setStarted(true)} style={{ height: 52, paddingInline: 40, fontSize: 16, fontWeight: 600 }}>
          Iniciar votação
        </Button>
      </div>
    );
  }

  return <Ballot cargos={cargos} candidatos={candidatosQ.rows} partidos={partidosQ.rows} total={link.total_cargos} onDone={() => setDone(true)} />;
}
