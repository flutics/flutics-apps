import { describe, expect, it } from 'vitest';
import { resolve } from '../src/data/resolve';
import { SAMPLE } from './fixtures/sampleData';

const prefeito = SAMPLE.cargos.find((c) => c.id === 'cg-pref')!;
const vereador = SAMPLE.cargos.find((c) => c.id === 'cg-ver')!;
const r = (digits: string, cargo: typeof prefeito) => resolve(digits, cargo, SAMPLE.candidatos, SAMPLE.partidos);

describe('resolve', () => {
  it('is incompleto until the number is full', () => {
    expect(r('1', prefeito).kind).toBe('incompleto');
    expect(r('111', vereador).kind).toBe('incompleto');
  });

  it('matches a candidate by full number', () => {
    const p = r('11', prefeito);
    expect(p.kind).toBe('candidato');
    if (p.kind === 'candidato') expect(p.candidato.nome).toBe('Helena Marinho');
    expect(r('11123', vereador).kind).toBe('candidato');
  });

  it('is nulo when a full number has no candidate', () => {
    expect(r('99', prefeito).kind).toBe('nulo');
    expect(r('99999', vereador).kind).toBe('nulo');
  });

  it('reads the 2-digit party number as legenda only where the cargo allows it', () => {
    const leg = r('11', vereador);
    expect(leg.kind).toBe('legenda');
    if (leg.kind === 'legenda') expect(leg.partido.sigla).toBe('PVA');
    // Prefeito has digitos = 2 and no legenda, so "11" there is the candidate, not legenda.
    expect(r('11', prefeito).kind).toBe('candidato');
  });
});
