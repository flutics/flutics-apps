import { Alert } from 'antd';
import { Link } from '@flutics/sdk';
import type { Match } from '../domain/crmDedupe';

type Named = { id?: string; full_name?: string | null; legal_name?: string | null; trade_name?: string | null };

/** Inline notice for the contact and company forms: saving is still allowed, merging comes later. */
export function DuplicateWarning<T extends Named>({ matches, kind }: { matches: Match<T>[]; kind: 'contacts' | 'companies' }) {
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
            <div key={m.row.id}>
              <Link to={`${base}/${m.row.id}`}>{m.row.full_name || m.row.trade_name || m.row.legal_name}</Link>: {m.reasons.join(', ')}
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
