import { describe, expect, it } from 'vitest';
import { SAMPLE } from './fixtures/sampleData';

// The apuração bars divide each tally by cargo.total, so the parts must add up to the total.
describe('resultados', () => {
  it('each cargo total equals the sum of its parts', () => {
    for (const r of SAMPLE.resultados) {
      const sum = r.candidatos.reduce((n, c) => n + c.votos, 0) + r.legenda + r.branco + r.nulo;
      expect(sum).toBe(r.total);
    }
  });

  it('legenda is only tallied where the cargo allows it', () => {
    const allowsLegenda = new Map(SAMPLE.cargos.map((c) => [c.id, c.voto_em_legenda]));
    for (const r of SAMPLE.resultados) {
      if (r.legenda > 0) expect(allowsLegenda.get(r.cargo_id)).toBe(true);
    }
  });
});
