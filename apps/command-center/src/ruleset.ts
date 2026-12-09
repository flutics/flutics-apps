import { useQuery } from '@flutics/sdk';
import type { Rule } from './data';

export type RuleRow = Rule & { id: string; scope: 'central' | 'app' | 'policy'; name: string; app: string | null; description: string | null; version: number };

/** Stored rules. Health falls back to a one-item limit while they load or when the read fails. */
export const useRules = () => useQuery<RuleRow>('rules');
