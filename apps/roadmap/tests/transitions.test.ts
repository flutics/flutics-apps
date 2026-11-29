import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STATUS_TRANSITIONS, type IssueStatus } from '../src/data/model';
import { dropPosition } from '../src/components/useBoardDrag';

describe('STATUS_TRANSITIONS', () => {
  it('matches the map the database enforces', () => {
    const manifest = readFileSync(new URL('../flutics.yaml', import.meta.url), 'utf8');
    const enforced = manifest.match(/allowed jsonb := '(\{.*\})';/)![1];
    expect(JSON.parse(enforced)).toEqual(STATUS_TRANSITIONS);
  });

  it('matches the spec state machine', () => {
    expect(STATUS_TRANSITIONS.backlog).toEqual(['todo', 'canceled', 'duplicate']);
    expect(STATUS_TRANSITIONS.in_progress).toEqual(['in_review', 'todo', 'canceled', 'duplicate']);
    expect(STATUS_TRANSITIONS.in_review).toEqual(['done', 'in_progress', 'canceled', 'duplicate']);
    expect(STATUS_TRANSITIONS.canceled).toEqual(['todo']);
    expect(STATUS_TRANSITIONS.duplicate).toEqual(['todo']);
  });

  it('never lists a status as its own target', () => {
    (Object.keys(STATUS_TRANSITIONS) as IssueStatus[]).forEach((from) => {
      expect(STATUS_TRANSITIONS[from]).not.toContain(from);
    });
  });

  it('only allows backlog to reach todo (not in_progress directly)', () => {
    expect(STATUS_TRANSITIONS.backlog).not.toContain('in_progress');
  });
});

describe('dropPosition', () => {
  const column = [{ id: 'a', position: 1 }, { id: 'b', position: 2 }];
  it('places a card between, above and below its neighbours', () => {
    expect(dropPosition(column, 'b')).toBe(1.5);
    expect(dropPosition(column, 'a')).toBe(0);
    expect(dropPosition(column, null)).toBe(3);
    expect(dropPosition([], null)).toBeNull();
  });
});
