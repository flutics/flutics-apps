/** Vila Aurora — fictional data imported from the Cadastro app (same invented election). */
import type { UrnaCandidatoRow, UrnaCargoRow, UrnaFotoRow, UrnaLinkRow, UrnaPartidoRow } from '../../src/data/model';

export const NOW = '2026-11-26T15:00:00-03:00';

function initials(nome: string): string {
  return nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('');
}
function foto(nome: string, bg: string): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96'><rect width='96' height='96' rx='12' fill='${bg}'/><text x='48' y='60' font-family='Inter,Arial,sans-serif' font-size='34' font-weight='700' fill='white' text-anchor='middle'>${initials(nome)}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const cargos: UrnaCargoRow[] = [
  { id: 'cg-pref', nome: 'Prefeito', ordem: 1, digitos: 2, possui_vice: true, voto_em_legenda: false },
  { id: 'cg-ver', nome: 'Vereador', ordem: 2, digitos: 5, possui_vice: false, voto_em_legenda: true },
];

const partidos: UrnaPartidoRow[] = [
  { sigla: 'PVA', numero: '11' },
  { sigla: 'MUR', numero: '22' },
  { sigla: 'PFC', numero: '33' },
  { sigla: 'NOV', numero: '45' },
  { sigla: 'UNI', numero: '50' },
];

const COLORS = ['#1E3A8A', '#15803D', '#B45309', '#7C3AED', '#0e7490', '#BE185D', '#4D7C0F', '#9333EA'];

type Seed = { cargo_id: string; numero: string; nome: string; partido: string; vice_nome?: string; vice_partido?: string };
const seeds: Seed[] = [
  { cargo_id: 'cg-pref', numero: '11', nome: 'Helena Marinho', partido: 'PVA', vice_nome: 'Otávio Lins', vice_partido: 'MUR' },
  { cargo_id: 'cg-pref', numero: '22', nome: 'Rogério Pacheco', partido: 'MUR', vice_nome: 'Bianca Serra', vice_partido: 'PVA' },
  { cargo_id: 'cg-pref', numero: '45', nome: 'Dulce Andrade', partido: 'NOV', vice_nome: 'Ivo Teixeira', vice_partido: 'NOV' },
  { cargo_id: 'cg-ver', numero: '11123', nome: 'Marcos Vilela', partido: 'PVA' },
  { cargo_id: 'cg-ver', numero: '11456', nome: 'Teresa Fonseca', partido: 'PVA' },
  { cargo_id: 'cg-ver', numero: '22045', nome: 'Jonas Prado', partido: 'MUR' },
  { cargo_id: 'cg-ver', numero: '33200', nome: 'Lúcia Bastos', partido: 'PFC' },
  { cargo_id: 'cg-ver', numero: '45011', nome: 'Caio Rangel', partido: 'NOV' },
  { cargo_id: 'cg-ver', numero: '50077', nome: 'Núbia Castro', partido: 'UNI' },
];

const fotos: UrnaFotoRow[] = [];
const candidatos: UrnaCandidatoRow[] = seeds.map((s, i) => {
  const f = { id: `ft-${i}`, nome: s.nome, data_url: foto(s.nome, COLORS[i % COLORS.length]) };
  fotos.push(f);
  const vf = s.vice_nome ? { id: `ft-v${i}`, nome: s.vice_nome, data_url: foto(s.vice_nome, COLORS[(i + 3) % COLORS.length]) } : null;
  if (vf) fotos.push(vf);
  return {
    cargo_id: s.cargo_id,
    numero: s.numero,
    nome: s.nome,
    partido: s.partido,
    foto_data_url: f.data_url,
    vice_nome: s.vice_nome ?? null,
    vice_partido: s.vice_partido ?? null,
    vice_foto_data_url: vf?.data_url ?? null,
  };
});

const link: UrnaLinkRow = { label: 'Sala 102, eleitor 05', used_at: null, total_cargos: cargos.length, has_link: true };

export const SAMPLE = { cargos, partidos, candidatos, fotos, link };
