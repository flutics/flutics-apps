import { createContext, useContext, useState, type ReactNode } from 'react';
import { useQuery, useUser } from '@flutics/sdk';
import type { BoardRow, IssueRow, PersonRow, SettingRow, SprintRow } from '../data/model';
import { useRefetchOnChange, useRun } from '../flutics-ui';

export type Editing =
  | { kind: 'issue'; issue?: IssueRow; status?: IssueRow['status'] }
  | { kind: 'board'; board?: BoardRow }
  | { kind: 'sprint'; sprint?: SprintRow };

function useAppState() {
  const user = useUser();
  const boards = useQuery<BoardRow>('list_boards', {});
  const people = useQuery<PersonRow>('list_people', {});
  const settings = useQuery<SettingRow>('get_settings', {});
  useRefetchOnChange(boards, settings);
  const runner = useRun();
  const [chosen, setBoardId] = useState<string>();
  const [editing, setEditing] = useState<Editing | null>(null);
  const defaultId = settings.rows[0]?.default_board_id;
  // Wait for the preference before falling back, so the first board does not flash.
  const board =
    boards.rows.find((b) => b.id === chosen) ??
    (settings.loading ? undefined : (boards.rows.find((b) => b.id === defaultId) ?? boards.rows[0]));
  return { user, boards, people, board, defaultId, setBoardId, editing, edit: setEditing, close: () => setEditing(null), ...runner };
}

const Ctx = createContext<ReturnType<typeof useAppState> | null>(null);

export function useApp() {
  const value = useContext(Ctx);
  if (!value) throw new Error('useApp outside AppProvider');
  return value;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const state = useAppState();
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}
