import type { UrnaCandidatoRow, UrnaCargoRow, UrnaPartidoRow } from './model';

export type Resolution =
  | { kind: 'incompleto' }
  | { kind: 'candidato'; candidato: UrnaCandidatoRow }
  | { kind: 'legenda'; partido: UrnaPartidoRow }
  | { kind: 'nulo' };

/**
 * Resolve the typed digits for a cargo, the way an urna does: a full-length entry is a candidate (or
 * null if no one has that number); for cargos that allow it, the 2-digit party number alone is a
 * legenda vote; anything shorter is still being typed.
 */
export function resolve(digits: string, cargo: UrnaCargoRow, candidatos: UrnaCandidatoRow[], partidos: UrnaPartidoRow[]): Resolution {
  if (digits.length === cargo.digitos) {
    const c = candidatos.find((x) => x.cargo_id === cargo.id && x.numero === digits);
    return c ? { kind: 'candidato', candidato: c } : { kind: 'nulo' };
  }
  if (cargo.voto_em_legenda && cargo.digitos > 2 && digits.length === 2) {
    const p = partidos.find((x) => x.numero === digits);
    if (p) return { kind: 'legenda', partido: p };
  }
  return { kind: 'incompleto' };
}
