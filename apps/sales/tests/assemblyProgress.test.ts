import { describe, expect, it } from 'vitest';
import { assemblyUnitsInProgress } from '../src/domain/assemblyProgress';

describe('assemblyUnitsInProgress', () => {
  it('uses the limiting component', () => {
    const n = assemblyUnitsInProgress(24, 0, [
      { item_id: 'a', qty_required: 24, consumed_movement: 8 },
      { item_id: 'b', qty_required: 24, consumed_movement: 16 },
    ]);
    expect(n).toBe(8);
  });
});