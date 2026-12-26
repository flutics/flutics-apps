import { toast } from '@flutics/sdk';

/** Placeholder action handler. The UI is complete; the backend is not wired yet, so every action
 * button confirms itself with a toast instead of calling a @flutics/sdk action. */
export function demo(label: string): () => void {
  return () => toast(`${label} — disponível quando o back-end for ligado.`);
}
