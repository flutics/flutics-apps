/** Vila Aurora — fictional election-simulation registry. All parties and candidates are invented. */
import type { CandidatoRow, CargoRow, FotoRow, LinkRow, PartidoRow, ResultadoCargo, VotoRow } from '../../src/data/model';

export const NOW = '2026-11-26T15:00:00-03:00';
export const CARGO_PREFEITO = 'cg-pref';

function initials(nome: string): string {
  return nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('');
}
/** Inline SVG avatar as a data URL — stands in for an uploaded candidate photo. */
function foto(nome: string, bg: string): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96'><rect width='96' height='96' rx='12' fill='${bg}'/><text x='48' y='60' font-family='Inter,Arial,sans-serif' font-size='34' font-weight='700' fill='white' text-anchor='middle'>${initials(nome)}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const partidos: PartidoRow[] = [
  { id: 'pt-pva', sigla: 'PVA', numero: '11', candidato_count: 3 },
  { id: 'pt-mur', sigla: 'MUR', numero: '22', candidato_count: 2 },
  { id: 'pt-pfc', sigla: 'PFC', numero: '33', candidato_count: 1 },
  { id: 'pt-nov', sigla: 'NOV', numero: '45', candidato_count: 2 },
  { id: 'pt-uni', sigla: 'UNI', numero: '50', candidato_count: 1 },
];

const cargos: CargoRow[] = [
  { id: 'cg-pref', nome: 'Prefeito', ordem: 1, digitos: 2, possui_vice: true, voto_em_legenda: false, candidato_count: 3 },
  { id: 'cg-ver', nome: 'Vereador', ordem: 2, digitos: 5, possui_vice: false, voto_em_legenda: true, candidato_count: 6 },
];

const COLORS = ['#15803D', '#2563EB', '#B45309', '#7C3AED', '#0e7490', '#BE185D', '#4D7C0F', '#9333EA'];
const fotoFor = (nome: string, i: number): FotoRow => ({ id: `ft-${i}`, nome, data_url: foto(nome, COLORS[i % COLORS.length]) });

type CSeed = { id: string; cargo_id: string; numero: string; nome: string; partido: string; vice_nome?: string; vice_partido?: string };
const seeds: CSeed[] = [
  { id: 'cd-1', cargo_id: 'cg-pref', numero: '11', nome: 'Helena Marinho', partido: 'PVA', vice_nome: 'Otávio Lins', vice_partido: 'MUR' },
  { id: 'cd-2', cargo_id: 'cg-pref', numero: '22', nome: 'Rogério Pacheco', partido: 'MUR', vice_nome: 'Bianca Serra', vice_partido: 'PVA' },
  { id: 'cd-3', cargo_id: 'cg-pref', numero: '45', nome: 'Dulce Andrade', partido: 'NOV', vice_nome: 'Ivo Teixeira', vice_partido: 'NOV' },
  { id: 'cd-4', cargo_id: 'cg-ver', numero: '11123', nome: 'Marcos Vilela', partido: 'PVA' },
  { id: 'cd-5', cargo_id: 'cg-ver', numero: '11456', nome: 'Teresa Fonseca', partido: 'PVA' },
  { id: 'cd-6', cargo_id: 'cg-ver', numero: '22045', nome: 'Jonas Prado', partido: 'MUR' },
  { id: 'cd-7', cargo_id: 'cg-ver', numero: '33200', nome: 'Lúcia Bastos', partido: 'PFC' },
  { id: 'cd-8', cargo_id: 'cg-ver', numero: '45011', nome: 'Caio Rangel', partido: 'NOV' },
  { id: 'cd-9', cargo_id: 'cg-ver', numero: '50077', nome: 'Núbia Castro', partido: 'UNI' },
];

const cargoNome = (id: string) => cargos.find((c) => c.id === id)?.nome ?? '—';
const fotos: FotoRow[] = seeds.map((s, i) => fotoFor(s.nome, i));

const candidatos: CandidatoRow[] = seeds.map((s, i) => {
  const viceFoto = s.vice_nome ? fotoFor(s.vice_nome, i + 20) : null;
  if (viceFoto) fotos.push(viceFoto);
  return {
    id: s.id,
    cargo_id: s.cargo_id,
    numero: s.numero,
    nome: s.nome,
    partido: s.partido,
    foto_id: fotos[i].id,
    vice_nome: s.vice_nome ?? null,
    vice_partido: s.vice_partido ?? null,
    vice_foto_id: viceFoto?.id ?? null,
    cargo_nome: cargoNome(s.cargo_id),
    foto_data_url: fotos[i].data_url,
    vice_foto_data_url: viceFoto?.data_url ?? null,
  };
});

// One single-use link per voter; each used link produced one ballot with a vote per cargo.
const USED = 12;
const links: LinkRow[] = Array.from({ length: 16 }, (_, i) => ({
  id: `lk-${i + 1}`,
  token_hash: `h${i + 1}`,
  label: `Sala ${i < 8 ? 101 : 102}, eleitor ${String((i % 8) + 1).padStart(2, '0')}`,
  used_at: i < USED ? `2026-11-26T${13 + Math.floor(i / 6)}:${String((i % 6) * 9 + 4).padStart(2, '0')}:00-03:00` : null,
}));

// Number typed per voter; 'B' = branco, 'N' = nulo, a party number on Vereador = legenda.
const BALLOTS: Record<string, string[]> = {
  'cg-pref': ['11', '22', '11', 'B', '45', '11', '22', 'N', '11', '45', '22', '11'],
  'cg-ver': ['11123', '50077', '11', '22045', '50077', 'B', '11123', '33200', 'N', '50077', '22045', '11456'],
};

const votos: VotoRow[] = links.slice(0, USED).flatMap((l, i) =>
  cargos.map((c): VotoRow => {
    const n = BALLOTS[c.id][i];
    const tipo = n === 'B' ? 'branco' : n === 'N' ? 'nulo' : n.length < c.digitos ? 'legenda' : 'candidato';
    return { id: `v-${i + 1}-${c.id}`, link_hash: l.token_hash, cargo: c.nome, tipo, numero: tipo === 'branco' || tipo === 'nulo' ? null : n };
  }),
);

const resultados: ResultadoCargo[] = cargos.map((c) => {
  const cast = votos.filter((v) => v.cargo === c.nome);
  const count = (tipo: VotoRow['tipo']) => cast.filter((v) => v.tipo === tipo).length;
  return {
    cargo_id: c.id,
    cargo_nome: c.nome,
    total: cast.length,
    legenda: count('legenda'),
    branco: count('branco'),
    nulo: count('nulo'),
    candidatos: candidatos
      .filter((k) => k.cargo_id === c.id)
      .map((k) => ({ numero: k.numero, nome: k.nome, partido: k.partido, votos: cast.filter((v) => v.numero === k.numero).length })),
  };
});

export const SAMPLE = { partidos, cargos, fotos, candidatos, links, votos, resultados };
