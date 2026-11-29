import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STATUS_TRANSITIONS, type IssueStatus } from '../src/data/model';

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
