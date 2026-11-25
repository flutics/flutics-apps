import { describe, expect, it } from 'vitest';
import { buildCsv } from '../src/utils/csv';

describe('buildCsv', () => {
  it('escapes commas and quotes', () => {
    const csv = buildCsv(['a', 'b'], [['x', 'y,z'], ['he said "hi"', 'ok']]);
    expect(csv).toContain('"y,z"');
    expect(csv).toContain('"he said ""hi"""');
  });
});