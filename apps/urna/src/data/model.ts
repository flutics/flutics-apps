/**
 * Row shapes the Urna reads. Urna owns no tables; it imports from Cadastro (cargos, partidos,
 * candidatos, fotos) plus a link-status row, and calls the `votar_cedula` action. Field names/enums
 * mirror the Cadastro model. UI reads these via @flutics/sdk; nothing touches the network.
 */

export type VotoTipo = 'candidato' | 'legenda' | 'branco' | 'nulo';

export type UrnaCargoRow = {
  id: string;
  nome: string;
  ordem: number;
  digitos: number;
  possui_vice: boolean;
  voto_em_legenda: boolean;
};

export type UrnaPartidoRow = {
  sigla: string;
  numero: string;
};

export type UrnaCandidatoRow = {
  cargo_id: string;
  numero: string;
  nome: string;
  partido: string;
  foto_data_url: string | null;
  vice_nome: string | null;
  vice_partido: string | null;
  vice_foto_data_url: string | null;
};

export type UrnaFotoRow = {
  id: string;
  nome: string;
  data_url: string;
};

/** Link status for the voter's token: what the urna needs to open and gate the session. */
export type UrnaLinkRow = {
  label: string | null;
  used_at: string | null;
  total_cargos: number;
  has_link: boolean;
};

/** One confirmed vote, built as the voter advances; the cédula is the full set, sent by votar_cedula. */
export type Voto = { cargo_id: string; cargo_nome: string; tipo: VotoTipo; numero: string | null };
