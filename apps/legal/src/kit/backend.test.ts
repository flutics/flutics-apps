import { describe, expect, it } from 'vitest';
import { diffConfig } from './backend';
import type { Config } from './workspace';

const base: Config = {
  widgets: {}, density: 'comfortable',
  stages: [{ id: 's1', key: 'a', label: 'A', color: '#111' }, { id: 's2', key: 'b', label: 'B', color: '#222', wip: 3 }],
  fields: [{ id: 'f1', key: 'g', label: 'Gestor', type: 'text' }],
};

describe('diffConfig', () => {
  it('writes nothing when nothing changed', () => {
    expect(diffConfig(base, structuredClone(base), 'contracts', 'L')).toEqual([]);
  });

  it('saves the layout when widgets or density change', () => {
    const w = diffConfig(base, { ...base, density: 'compact' }, 'contracts', 'L');
    expect(w).toEqual([{ id: 'save_layout', args: { id: 'L', widgets: {}, density: 'compact' } }]);
  });

  it('writes only the renamed stage, keeping its position', () => {
    const next = { ...base, stages: [base.stages[0], { ...base.stages[1], label: 'Revisão' }] };
    const w = diffConfig(base, next, 'contracts', 'L');
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ id: 'save_stage', args: { id: 's2', entity: 'contracts', key: 'b', label: 'Revisão', position: 1, wip_limit: 3 } });
  });

  it('rewrites both stages when they swap places', () => {
    const w = diffConfig(base, { ...base, stages: [base.stages[1], base.stages[0]] }, 'contracts', 'L');
    expect(w.map((x) => [x.args.id, x.args.position])).toEqual([['s2', 0], ['s1', 1]]);
  });

  it('sends a cleared work-in-progress limit as 0', () => {
    const next = { ...base, stages: [base.stages[0], { ...base.stages[1], wip: undefined }] };
    expect(diffConfig(base, next, 'contracts', 'L')[0].args.wip_limit).toBe(0);
  });

  it('deletes removed stages and fields, and creates new ones', () => {
    const next: Config = {
      ...base, stages: [base.stages[0], { id: 's3', key: 'c', label: 'C', color: '#333' }], fields: [],
    };
    const ids = diffConfig(base, next, 'contracts', 'L').map((x) => `${x.id}:${x.args.id}`);
    expect(ids).toEqual(['save_stage:s3', 'delete_stage:s2', 'delete_custom_field:f1']);
  });
});
