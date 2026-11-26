/**
 * Row shapes for the Cadastro Eleitoral (election registry) v1 data model. Field names and enums
 * mirror the flutics.yaml tables Composer will add when the backend is wired; `*_nome` / `*_count`
 * are display columns joined by the queries. UI reads these via @flutics/sdk; nothing touches the network.
 */

export type VotoTipo = 'candidato' | 'legenda' | 'branco' | 'nulo';

export type PartidoRow = {
  id: string;
  sigla: string;
  numero: string;
  /** Joined. */
  candidato_count: number;
};

export type CargoRow = {
  id: string;
  nome: string;
  ordem: number;
  /** Number of digits a candidate number has for this cargo. */
  digitos: number;
  possui_vice: boolean;
  voto_em_legenda: boolean;
  /** Joined. */
  candidato_count: number;
};

export type FotoRow = {
  id: string;
  nome: string;
  /** Inline data URL (never a remote fetch). */
  data_url: string;
};

export type CandidatoRow = {
  id: string;
  cargo_id: string;
  numero: string;
  nome: string;
  /** Party sigla. */
  partido: string;
  foto_id: string | null;
  vice_nome: string | null;
  vice_partido: string | null;
  vice_foto_id: string | null;
  /** Joined display columns. */
  cargo_nome: string;
  foto_data_url: string | null;
  vice_foto_data_url: string | null;
};

export type LinkRow = {
  id: string;
  token_hash: string;
  label: string | null;
  used_at: string | null;
};

export type VotoRow = {
  id: string;
  link_hash: string;
  cargo: string;
  tipo: VotoTipo;
  numero: string | null;
};

export type CedulaRow = {
  id: string;
  link_hash: string;
  votos: { cargo: string; tipo: VotoTipo; numero: string | null }[];
};

/** One candidate's tally within a cargo result. */
export type ResultadoEntry = {
  numero: string;
  nome: string;
  partido: string;
  votos: number;
};

/** Apuração per cargo (resultados query). */
export type ResultadoCargo = {
  cargo_id: string;
  cargo_nome: string;
  total: number;
  candidatos: ResultadoEntry[];
  legenda: number;
  branco: number;
  nulo: number;
};
