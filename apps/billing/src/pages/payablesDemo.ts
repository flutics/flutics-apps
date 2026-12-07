// Demo bills for the Contas a pagar screen. Not read from the backend yet.
export type Bill = { id: string; supplier: string; document: string; category: string; due: string; amount_minor: number; paid_on: string | null };

const day = (offset: number) => {
  // Same calendar as the page: Brasília date, not UTC.
  const d = new Date(`${new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

export const DEMO_BILLS: Bill[] = [
  { id: 'b1', supplier: 'Metalúrgica Horizonte', document: 'NF 48213', category: 'Matéria-prima', due: day(-9), amount_minor: 1842000, paid_on: null },
  { id: 'b2', supplier: 'Embalagens Norte', document: 'NF 7731', category: 'Embalagem', due: day(-3), amount_minor: 386450, paid_on: null },
  { id: 'b3', supplier: 'Transportes Serra Azul', document: 'CT-e 5520', category: 'Frete', due: day(0), amount_minor: 124900, paid_on: null },
  { id: 'b4', supplier: 'Energia Vale Verde', document: 'Fatura 11/2026', category: 'Utilidades', due: day(2), amount_minor: 962310, paid_on: null },
  { id: 'b5', supplier: 'Componentes Eletrônicos Aurora', document: 'NF 90417', category: 'Matéria-prima', due: day(5), amount_minor: 2754000, paid_on: null },
  { id: 'b6', supplier: 'Contabilidade Prisma', document: 'Honorários 12/2026', category: 'Serviços', due: day(9), amount_minor: 450000, paid_on: null },
  { id: 'b7', supplier: 'Aluguel Galpão Industrial', document: 'Recibo 12/2026', category: 'Aluguel', due: day(14), amount_minor: 1800000, paid_on: null },
  { id: 'b8', supplier: 'Plásticos Litoral', document: 'NF 30188', category: 'Matéria-prima', due: day(21), amount_minor: 1219700, paid_on: null },
  { id: 'b9', supplier: 'Manutenção Industrial Delta', document: 'OS 2214', category: 'Manutenção', due: day(-6), amount_minor: 318000, paid_on: day(-5) },
  { id: 'b10', supplier: 'Seguros Atlântica', document: 'Apólice 0457', category: 'Seguros', due: day(-12), amount_minor: 540000, paid_on: day(-12) },
];
