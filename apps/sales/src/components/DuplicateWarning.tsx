import { Alert } from 'antd';
import { Link, useQuery } from '@flutics/sdk';
import { useDebounced } from '../flutics-ui';

type Found = { id: string; label: string; reasons: string[] };
type Values = Record<string, string | null | undefined>;

/**
 * Inline notice for the contact and company forms: asks the server which saved records look the same
 * as what is being typed. Saving is still allowed; the two can be merged later in Duplicados.
 */
export function DuplicateWarning({ kind, values, excludeId, enabled }: { kind: 'contacts' | 'companies'; values: Values; excludeId?: string; enabled: boolean }) {
  const typed = useDebounced(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v?.trim() || undefined])), 400);
  const any = Object.values(typed).some(Boolean);
  const found = useQuery<Found>(kind === 'contacts' ? 'contacts_match' : 'accounts_match', { ...typed, exclude_id: excludeId }, { enabled: enabled && any });
  const matches = enabled && any ? found.rows : [];
  if (!matches.length) return null;
  const base = kind === 'contacts' ? '/contatos' : '/empresas';
  const noun = kind === 'contacts' ? 'contato' : 'empresa';
  return (
    <Alert
      type="warning"
      showIcon
      style={{ marginBottom: 16 }}
      message={matches.length === 1 ? `Já existe ${kind === 'contacts' ? 'um' : 'uma'} ${noun} parecido` : `Já existem ${matches.length} cadastros parecidos`}
      description={
        <div>
          {matches.slice(0, 3).map((m) => (
            <div key={m.id}>
              <Link to={`${base}/${m.id}`}>{m.label}</Link>: {m.reasons.join(', ')}
            </div>
          ))}
          <div style={{ marginTop: 4 }}>
            Você pode salvar mesmo assim e juntar os dois depois em <Link to={kind === 'contacts' ? '/duplicados' : '/duplicados/empresas'}>Duplicados</Link>.
          </div>
        </div>
      }
    />
  );
}
