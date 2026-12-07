// Demo leads for the Leads screen. Not read from the backend yet.
export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'converted' | 'discarded';
export type Lead = {
  id: string;
  company: string;
  contact_role: string;
  source: string;
  status: LeadStatus;
  interest: string;
  est_value_minor: number;
  score: number;
  received_days_ago: number;
  next_step: string;
};

export const DEMO_LEADS: Lead[] = [
  { id: 'l1', company: 'Estúdio Alvorada Arquitetura', contact_role: 'Responsável de compras', source: 'web', status: 'new', interest: 'Projeto de iluminação para loja de 300 m²', est_value_minor: 4200000, score: 82, received_days_ago: 0, next_step: 'Ligar hoje' },
  { id: 'l2', company: 'Distribuidora Costa Leste', contact_role: 'Gerente comercial', source: 'referral', status: 'new', interest: 'Reposição de linha pendente, 400 peças', est_value_minor: 9800000, score: 91, received_days_ago: 1, next_step: 'Enviar catálogo' },
  { id: 'l3', company: 'Construtora Pedra Viva', contact_role: 'Engenheira de obra', source: 'trade_show', status: 'contacted', interest: 'Luminárias para 3 obras em andamento', est_value_minor: 15600000, score: 74, received_days_ago: 4, next_step: 'Visita à obra na quinta' },
  { id: 'l4', company: 'Hotel Mar Aberto', contact_role: 'Diretoria', source: 'inbox', status: 'contacted', interest: 'Troca de iluminação do lobby e corredores', est_value_minor: 7300000, score: 68, received_days_ago: 6, next_step: 'Aguardar planta' },
  { id: 'l5', company: 'Restaurante Cais 12', contact_role: 'Proprietário', source: 'visit', status: 'qualified', interest: 'Pendentes para salão e varanda', est_value_minor: 1850000, score: 77, received_days_ago: 9, next_step: 'Converter em oportunidade' },
  { id: 'l6', company: 'Condomínio Parque das Flores', contact_role: 'Síndico', source: 'referral', status: 'qualified', interest: 'Iluminação de áreas comuns, 6 blocos', est_value_minor: 5400000, score: 85, received_days_ago: 12, next_step: 'Converter em oportunidade' },
  { id: 'l7', company: 'Loja Ponto de Luz', contact_role: 'Compras', source: 'web', status: 'converted', interest: 'Compra recorrente mensal', est_value_minor: 2600000, score: 88, received_days_ago: 20, next_step: 'Oportunidade criada' },
  { id: 'l8', company: 'Oficina Mecânica Rota 66', contact_role: 'Proprietário', source: 'web', status: 'discarded', interest: 'Pediu preço de lâmpada avulsa', est_value_minor: 30000, score: 12, received_days_ago: 15, next_step: 'Fora do perfil' },
];

export const STATUS_LABEL: Record<LeadStatus, string> = { new: 'Novo', contacted: 'Em contato', qualified: 'Qualificado', converted: 'Convertido', discarded: 'Descartado' };
export const STATUS_TONE: Record<LeadStatus, 'info' | 'primary' | 'warning' | 'success' | 'neutral'> = { new: 'info', contacted: 'primary', qualified: 'warning', converted: 'success', discarded: 'neutral' };
