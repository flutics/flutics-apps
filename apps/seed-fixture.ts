// One coherent demo company (Lumina Bronze, lighting maker, pt-BR) shared by every app's demo seed.
// scripts/gen-seeds.ts turns this into the seed SQL inside each apps/<app>/flutics.yaml, so ids, order numbers,
// SKUs and dates cannot drift between apps. Days are offsets from the day the seed runs (negative = past).
// Money is in centavos. Causal order per deal: lead -> opportunity -> quote -> order -> confirmed -> work order -> shipment -> invoice -> payment.

export const uid = (prefix: string, n: number) => `${prefix}0000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const SEED_VERSION = 2;
// Billing added aging rows without changing the other apps' demo data.
export const BILLING_SEED_VERSION = 3;

// ---------- Sales master data ----------
export type Account = { n: number; legal: string; trade: string; segment: string; status: string; terms: string; taxId: string; city: string; uf: string; street: string; cep: string };
export const accounts: Account[] = [
  { n: 1, legal: 'Hotel Serra Azul Ltda', trade: 'Hotel Serra Azul', segment: 'end_customer', status: 'active', terms: '30/60/90', taxId: '12.345.678/0001-90', city: 'Foz do Iguaçu', uf: 'PR', street: 'Av. das Cataratas, 1200', cep: '85853-000' },
  { n: 2, legal: 'Distribuidora Lumen Sul Ltda', trade: 'Lumen Sul', segment: 'distributor', status: 'active', terms: '28DDL', taxId: '98.765.432/0001-10', city: 'Porto Alegre', uf: 'RS', street: 'Rua dos Andradas, 880', cep: '90020-004' },
  { n: 3, legal: 'Studio Arquitetura Vereda', trade: 'Studio Vereda', segment: 'architect', status: 'active', terms: 'à vista', taxId: '23.456.789/0001-01', city: 'São Paulo', uf: 'SP', street: 'Rua Harmonia, 412', cep: '05435-000' },
  { n: 4, legal: 'Loja Aurora Decoração Ltda', trade: 'Loja Aurora', segment: 'retail', status: 'active', terms: '28DDL', taxId: '34.567.890/0001-12', city: 'Curitiba', uf: 'PR', street: 'Rua Mateus Leme, 1500', cep: '80510-190' },
  { n: 5, legal: 'Casa Brisa Interiores Ltda', trade: 'Casa Brisa', segment: 'retail', status: 'active', terms: '30/60', taxId: '45.678.901/0001-23', city: 'Florianópolis', uf: 'SC', street: 'Av. Hercílio Luz, 640', cep: '88020-000' },
  { n: 6, legal: 'Pousada Ventos do Sul Ltda', trade: 'Pousada Ventos do Sul', segment: 'end_customer', status: 'active', terms: '30/60', taxId: '56.789.012/0001-34', city: 'Gramado', uf: 'RS', street: 'Rua Garibaldi, 77', cep: '95670-000' },
  { n: 7, legal: 'Restaurante Sabor do Vale Ltda', trade: 'Sabor do Vale', segment: 'food_service', status: 'active', terms: 'à vista', taxId: '67.890.123/0001-45', city: 'Campinas', uf: 'SP', street: 'Av. Norte-Sul, 305', cep: '13013-000' },
  { n: 8, legal: 'Costa & Nunes Advogados Associados', trade: 'Costa & Nunes', segment: 'services', status: 'active', terms: '30DDL', taxId: '78.901.234/0001-56', city: 'São Paulo', uf: 'SP', street: 'Av. Paulista, 1842', cep: '01310-200' },
];
export const accId = (n: number) => uid('a001', n);

export type Contact = { n: number; name: string; email: string; phone: string; title: string; insta: string | null; links: [account: number, role: string, primary: boolean][] };
export const contacts: Contact[] = [
  { n: 1, name: 'Contato Compras', email: 'compras@example.com', phone: '+55 45 98888-2100', title: 'Gerente de compras', insta: null, links: [[1, 'buyer', true]] },
  { n: 2, name: 'Fábio Teixeira', email: 'fabio.teixeira@example.com', phone: '+55 51 97777-3300', title: 'Comprador', insta: null, links: [[2, 'buyer', true]] },
  { n: 3, name: 'Marcelo Penteado', email: 'marcelo.penteado@example.com', phone: '+55 11 97777-3301', title: 'Arquiteto sócio', insta: 'marcelopenteado.arq', links: [[3, 'architect', true]] },
  { n: 4, name: 'Camila Duarte', email: 'camila.duarte@example.com', phone: '+55 41 96666-4400', title: 'Proprietária', insta: 'loja.aurora', links: [[4, 'buyer', true]] },
  { n: 5, name: 'Bruno Hoffmann', email: 'bruno.hoffmann@example.com', phone: '+55 48 95555-5500', title: 'Gerente de loja', insta: 'casabrisa.interiores', links: [[5, 'buyer', true]] },
  { n: 6, name: 'Larissa Weber', email: 'larissa.weber@example.com', phone: '+55 54 94444-6600', title: 'Gerente geral', insta: null, links: [[6, 'buyer', true]] },
  { n: 7, name: 'Henrique Alves', email: 'henrique.alves@example.com', phone: '+55 19 93333-7700', title: 'Sócio', insta: null, links: [[7, 'buyer', true]] },
  { n: 8, name: 'Patrícia Nunes', email: 'patricia.nunes@example.com', phone: '+55 11 92222-8800', title: 'Gestora administrativa', insta: null, links: [[8, 'buyer', true]] },
  { n: 9, name: 'Rodrigo Maia', email: 'rodrigo.maia@example.com', phone: '+55 51 97777-3302', title: 'Financeiro', insta: null, links: [[2, 'finance', false]] },
  { n: 10, name: 'Silvia Prates', email: 'silvia.prates@example.com', phone: '+55 11 97777-3303', title: 'Especificadora', insta: 'silviaprates.luz', links: [[3, 'other', false], [1, 'architect', false]] },
];
export const contactId = (n: number) => uid('c001', n);

// Products and Inventory items share the SKU. 'make' products consume components through the BOM; 'resell' products are bought finished.
export type Product = { n: number; code: string; name: string; family: string; finish: string | null; policy: 'make' | 'resell'; price: number; leadDays: number };
export const products: Product[] = [
  { n: 1, code: 'PD-AUR-40', name: 'Pendente Aurora Ø40', family: 'Pendentes', finish: 'Bronze escovado', policy: 'make', price: 289000, leadDays: 20 },
  { n: 2, code: 'PD-AUR-60', name: 'Pendente Aurora Ø60', family: 'Pendentes', finish: 'Bronze escovado', policy: 'make', price: 398000, leadDays: 25 },
  { n: 3, code: 'AR-LIS', name: 'Arandela Lis', family: 'Arandelas', finish: 'Bronze envelhecido', policy: 'make', price: 124000, leadDays: 15 },
  { n: 4, code: 'AR-PRI', name: 'Arandela Prisma', family: 'Arandelas', finish: 'Latão polido', policy: 'make', price: 96000, leadDays: 15 },
  { n: 5, code: 'PL-LUN-30', name: 'Plafon Lunar 30', family: 'Plafons', finish: 'Branco fosco', policy: 'make', price: 168000, leadDays: 12 },
  { n: 6, code: 'LU-ORB-8L', name: 'Lustre Órbita 8L', family: 'Lustres', finish: 'Bronze escovado', policy: 'make', price: 1900000, leadDays: 35 },
  { n: 7, code: 'LM-ARC', name: 'Luminária de mesa Arco', family: 'Mesa', finish: 'Preto fosco', policy: 'make', price: 140000, leadDays: 10 },
  { n: 8, code: 'SP-TRI-12', name: 'Spot Trilho 12W', family: 'Spots', finish: 'Preto fosco', policy: 'make', price: 50000, leadDays: 10 },
  { n: 9, code: 'PD-CUP', name: 'Pendente Cúpula', family: 'Pendentes', finish: 'Vidro opalino', policy: 'make', price: 300000, leadDays: 20 },
  { n: 10, code: 'LP-TOR', name: 'Luminária de piso Torre', family: 'Piso', finish: 'Bronze escovado', policy: 'make', price: 520000, leadDays: 30 },
  { n: 11, code: 'KIT-LED-12W', name: 'Kit LED 12W revenda', family: 'Acessórios', finish: null, policy: 'resell', price: 8900, leadDays: 5 },
  { n: 12, code: 'KIT-DRV-20', name: 'Driver LED 20W dimável revenda', family: 'Acessórios', finish: null, policy: 'resell', price: 15900, leadDays: 5 },
];
export const productId = (n: number) => uid('d001', n);
export const product = (code: string) => products.find((p) => p.code === code)!;

// Inventory items: 12 finished goods (same SKU as the products) plus the components the BOMs consume.
export type Item = { n: number; sku: string; name: string; kind: string; uom: string; category: string; min: number; reorder: number; supplier: 1 | 2 | 3 | null; onHand: number; cost: number | null };
const fg = (p: Product, n: number): Item => ({ n, sku: p.code, name: p.name, kind: 'finished_good', uom: 'un', category: 'Acabados', min: 0, reorder: 0, supplier: null, onHand: 0, cost: p.policy === 'resell' ? Math.round(p.price * 0.55) : Math.round(p.price * 0.48) });
export const components: Item[] = [
  { n: 1, sku: 'LG-CUSN10', name: 'Lingote bronze CuSn10', kind: 'raw_material', uom: 'kg', category: 'Ligas', min: 500, reorder: 250, supplier: 2, onHand: 412, cost: 8900 },
  { n: 2, sku: 'BR-FUND', name: 'Bronze fundido 5kg barra', kind: 'raw_material', uom: 'un', category: 'Ligas', min: 40, reorder: 40, supplier: 2, onHand: 80, cost: 42000 },
  { n: 3, sku: 'DV-LIS', name: 'Difusor vidro opalino Lis', kind: 'component', uom: 'un', category: 'Óptica', min: 40, reorder: 60, supplier: 1, onHand: 100, cost: 2500 },
  { n: 4, sku: 'DV-ANT', name: 'Difusor vidro antiquado', kind: 'component', uom: 'un', category: 'Óptica', min: 30, reorder: 45, supplier: 1, onHand: 24, cost: 2500 },
  { n: 5, sku: 'AR-MONT', name: 'Armação latão usinada', kind: 'component', uom: 'un', category: 'Mecânica', min: 25, reorder: 30, supplier: 2, onHand: 160, cost: 42000 },
  { n: 6, sku: 'DR-LED20', name: 'Driver LED 20W dimável', kind: 'component', uom: 'un', category: 'Elétrica', min: 50, reorder: 80, supplier: 3, onHand: 80, cost: 12500 },
  { n: 7, sku: 'MOD-12W', name: 'Módulo LED 12W quente', kind: 'component', uom: 'un', category: 'Elétrica', min: 60, reorder: 100, supplier: 3, onHand: 150, cost: 12500 },
  { n: 8, sku: 'CX-EXP', name: 'Caixa exportação LUM', kind: 'packaging', uom: 'un', category: 'Embalagem', min: 100, reorder: 150, supplier: null, onHand: 90, cost: 1800 },
  { n: 9, sku: 'ETQ-BR', name: 'Etiqueta bronze patinado', kind: 'consumable', uom: 'un', category: 'Consumíveis', min: 200, reorder: 300, supplier: null, onHand: 400, cost: 90 },
];
// Finished goods get n 11..22 so item ids never collide with the components.
export const items: Item[] = [...components, ...products.map((p) => fg(p, 10 + p.n))];
export const itemId = (n: number) => uid('e001', n);
export const itemBySku = (sku: string) => items.find((i) => i.sku === sku)!;
// Stock of the resold kits (finished goods on hand).
itemBySku('KIT-LED-12W').onHand = 1200;
itemBySku('KIT-DRV-20').onHand = 400;
itemBySku('PL-LUN-30').onHand = 40; // finished for PV-0004 line 1, waiting for pickup

export const suppliers = [
  { n: 1, name: 'Vidraria Horizonte', trade: 'Horizonte Vidros', category: 'Vidros e difusores', city: 'Joinville', email: 'pedidos@example.com', terms: '30 dias boleto', lead: 28, min: 150000, rating: 4, contact: ['Contato Comercial', 'comercial@example.com', 'sales'] },
  { n: 2, name: 'Fundição Vale do Bronze', trade: 'FVB', category: 'Metais não ferrosos', city: 'São Leopoldo', email: 'compras@example.com', terms: '45 dias', lead: 21, min: 80000, rating: 5, contact: ['Ricardo Paiva', 'ricardo@example.com', 'sales'] },
  { n: 3, name: 'Eletro Lâmpadas Sul', trade: 'EL Sul', category: 'LED e drivers', city: 'Curitiba', email: 'vendas@example.com', terms: '28 ddl', lead: 14, min: 60000, rating: 4, contact: ['Fernanda Lima', 'fernanda@example.com', 'logistics'] },
] as const;

// BOM per make product: [component sku, qty per unit, scrap %]. Revision 1 everywhere.
export const bom: Record<string, [string, number, number][]> = {
  'PD-AUR-40': [['BR-FUND', 1, 5], ['DV-ANT', 1, 0], ['DR-LED20', 1, 0]],
  'PD-AUR-60': [['BR-FUND', 2, 5], ['DV-ANT', 1, 0], ['DR-LED20', 1, 0]],
  'AR-LIS': [['DV-LIS', 1, 2], ['AR-MONT', 1, 0], ['MOD-12W', 1, 0]],
  'AR-PRI': [['AR-MONT', 1, 0], ['MOD-12W', 1, 0], ['ETQ-BR', 1, 0]],
  'PL-LUN-30': [['DV-LIS', 1, 2], ['AR-MONT', 1, 0], ['MOD-12W', 1, 0]],
  'LU-ORB-8L': [['BR-FUND', 4, 5], ['DV-ANT', 8, 0], ['MOD-12W', 8, 0]],
  'LM-ARC': [['AR-MONT', 1, 0], ['MOD-12W', 1, 0]],
  'SP-TRI-12': [['MOD-12W', 1, 0], ['AR-MONT', 1, 0]],
  'PD-CUP': [['DV-LIS', 1, 2], ['DR-LED20', 1, 0], ['BR-FUND', 1, 5]],
  'LP-TOR': [['BR-FUND', 3, 5], ['DR-LED20', 1, 0], ['MOD-12W', 2, 0]],
};
// Required quantity as Sales' confirm trigger computes it: qty * qty_per * (1 + scrap/100), 4 decimals.
export const required = (qty: number, perUnit: number, scrap: number) => Math.round(qty * perUnit * (100 + scrap) * 100) / 10000;

// ---------- Marketing ----------
export type Campaign = { n: number; title: string; stage: string; budget: number; flag: string; channel: string; start: number; end: number; spent: number };
export const campaigns: Campaign[] = [
  { n: 1, title: 'Coleção Aurora · lançamento', stage: 'no_ar', budget: 1800000, flag: 'normal', channel: 'instagram', start: -75, end: 15, spent: 1240000 },
  { n: 2, title: 'Pendentes para arquitetos', stage: 'no_ar', budget: 3200000, flag: 'normal', channel: 'google', start: -100, end: 20, spent: 1980000 },
  { n: 3, title: 'Newsletter · projetos do mês', stage: 'no_ar', budget: 420000, flag: 'normal', channel: 'email', start: -60, end: 30, spent: 96000 },
  { n: 4, title: 'Catálogo no WhatsApp', stage: 'producao', budget: 650000, flag: 'high', channel: 'whatsapp', start: 6, end: 40, spent: 0 },
  { n: 5, title: 'Feira de revestimentos', stage: 'producao', budget: 4800000, flag: 'high', channel: 'feira', start: 22, end: 26, spent: 0 },
  { n: 6, title: 'Remarketing · carrinho de orçamento', stage: 'aprovacao', budget: 900000, flag: 'normal', channel: 'google', start: 12, end: 52, spent: 0 },
  { n: 7, title: 'Bastidores da fábrica', stage: 'briefing', budget: 520000, flag: 'normal', channel: 'instagram', start: 30, end: 62, spent: 0 },
  { n: 8, title: 'Reativação de clientes inativos', stage: 'ideia', budget: 280000, flag: 'normal', channel: 'email', start: 44, end: 68, spent: 0 },
];
export const campaignId = (n: number) => uid('3a7d', n);
// Sales lead source per marketing channel.
export const leadSource: Record<string, string> = { instagram: 'inbox', whatsapp: 'inbox', google: 'web', email: 'web', feira: 'trade_show' };

// ---------- Sales leads ----------
export type Lead = { n: number; company: string; contact: string; role: string; email: string; phone: string; day: number; campaign: number | null; source: string; status: string; interest: string; value: number; score: number; next: string; converted?: number /* account n */ };
export const leads: Lead[] = [
  // Coleção Aurora (instagram)
  { n: 1, company: 'Loja Aurora Decoração Ltda', contact: 'Camila Duarte', role: 'Proprietária', email: 'camila.duarte@example.com', phone: '+55 41 96666-4400', day: -52, campaign: 1, source: 'inbox', status: 'converted', interest: 'Pendentes Aurora e luminárias de mesa para a loja', value: 3100000, score: 85, next: 'Pedido fechado', converted: 4 },
  { n: 2, company: 'Pousada Ventos do Sul Ltda', contact: 'Larissa Weber', role: 'Gerente geral', email: 'larissa.weber@example.com', phone: '+55 54 94444-6600', day: -45, campaign: 1, source: 'inbox', status: 'converted', interest: 'Pendentes e lustre para o salão', value: 8500000, score: 90, next: 'Pedido fechado', converted: 6 },
  { n: 3, company: 'Ateliê Sol Nascente', contact: 'Débora Prado', role: 'Designer de interiores', email: 'debora.prado@example.com', phone: '+55 47 91111-2001', day: -38, campaign: 1, source: 'inbox', status: 'qualified', interest: 'Arandelas para showroom', value: 1200000, score: 70, next: 'Enviar proposta' },
  { n: 4, company: 'Mobiliária Praia Grande', contact: 'Sérgio Lacerda', role: 'Comprador', email: 'sergio.lacerda@example.com', phone: '+55 13 91111-2002', day: -30, campaign: 1, source: 'inbox', status: 'contacted', interest: 'Catálogo Aurora para revenda', value: 2400000, score: 55, next: 'Ligar na quinta' },
  { n: 5, company: 'Casa Lume Decor', contact: 'Tatiane Rios', role: 'Sócia', email: 'tatiane.rios@example.com', phone: '+55 31 91111-2003', day: -20, campaign: 1, source: 'inbox', status: 'new', interest: 'Orçamento de pendentes', value: 900000, score: 45, next: 'Primeiro contato' },
  { n: 6, company: 'Bistrô da Praça', contact: 'Otávio Gentil', role: 'Proprietário', email: 'otavio.gentil@example.com', phone: '+55 41 91111-2004', day: -9, campaign: 1, source: 'inbox', status: 'new', interest: 'Iluminação para salão de 80 lugares', value: 1800000, score: 60, next: 'Primeiro contato' },
  // Pendentes para arquitetos (google)
  { n: 7, company: 'Studio Arquitetura Vereda', contact: 'Marcelo Penteado', role: 'Arquiteto sócio', email: 'marcelo.penteado@example.com', phone: '+55 11 97777-3301', day: -28, campaign: 2, source: 'web', status: 'converted', interest: 'Escritório do 3º andar: lâmpadas e luminárias de mesa', value: 7000000, score: 88, next: 'Pedido fechado', converted: 3 },
  { n: 8, company: 'Costa & Nunes Advogados Associados', contact: 'Patrícia Nunes', role: 'Gestora administrativa', email: 'patricia.nunes@example.com', phone: '+55 11 92222-8800', day: -34, campaign: 2, source: 'web', status: 'converted', interest: 'Spots e plafons para o escritório', value: 7000000, score: 80, next: 'Pedido fechado', converted: 8 },
  { n: 9, company: 'Arq+ Projetos', contact: 'Helena Braga', role: 'Arquiteta', email: 'helena.braga@example.com', phone: '+55 21 91111-2005', day: -17, campaign: 2, source: 'web', status: 'qualified', interest: 'Lustres sob medida', value: 4200000, score: 75, next: 'Agendar reunião' },
  { n: 10, company: 'Oficina do Projeto', contact: 'Caio Ventura', role: 'Arquiteto', email: 'caio.ventura@example.com', phone: '+55 61 91111-2006', day: -6, campaign: 2, source: 'web', status: 'discarded', interest: 'Fora da região de atendimento', value: 0, score: 15, next: 'Descartado' },
  // Newsletter (email)
  { n: 11, company: 'Restaurante Sabor do Vale Ltda', contact: 'Henrique Alves', role: 'Sócio', email: 'henrique.alves@example.com', phone: '+55 19 93333-7700', day: -30, campaign: 3, source: 'web', status: 'converted', interest: 'Pendentes cúpula e luminárias de piso', value: 7500000, score: 82, next: 'Pedido fechado', converted: 7 },
  { n: 12, company: 'Hotel Boutique Marés', contact: 'Isadora Pinheiro', role: 'Diretora', email: 'isadora.pinheiro@example.com', phone: '+55 47 91111-2007', day: -14, campaign: 3, source: 'web', status: 'contacted', interest: 'Reforma de 24 quartos', value: 9000000, score: 78, next: 'Enviar catálogo' },
  { n: 13, company: 'Clínica Equilibre', contact: 'Dr. André Salles', role: 'Sócio', email: 'andre.salles@example.com', phone: '+55 11 91111-2008', day: -3, campaign: 3, source: 'web', status: 'new', interest: 'Recepção e corredores', value: 1500000, score: 50, next: 'Primeiro contato' },
  // Sem campanha
  { n: 14, company: 'Hotel Serra Azul Ltda', contact: 'Contato Compras', role: 'Gerente de compras', email: 'compras@example.com', phone: '+55 45 98888-2100', day: -120, campaign: null, source: 'referral', status: 'converted', interest: 'Lobby e restaurante', value: 11400000, score: 92, next: 'Pedido fechado', converted: 1 },
  { n: 15, company: 'Distribuidora Lumen Sul Ltda', contact: 'Fábio Teixeira', role: 'Comprador', email: 'fabio.teixeira@example.com', phone: '+55 51 97777-3300', day: -98, campaign: null, source: 'visit', status: 'converted', interest: 'Reposição de arandelas e spots', value: 22000000, score: 90, next: 'Pedido fechado', converted: 2 },
  { n: 16, company: 'Casa Brisa Interiores Ltda', contact: 'Bruno Hoffmann', role: 'Gerente de loja', email: 'bruno.hoffmann@example.com', phone: '+55 48 95555-5500', day: -42, campaign: null, source: 'trade_show', status: 'converted', interest: 'Plafons e arandelas para a loja', value: 9200000, score: 80, next: 'Pedido fechado', converted: 5 },
];

// ---------- Opportunities, quotes, orders ----------
export type Line = { code: string; qty: number; discountBp?: number };
export const lineTotal = (l: Line) => Math.round((l.qty * product(l.code).price * (10000 - (l.discountBp ?? 0))) / 10000);
export const sum = (ls: Line[]) => ls.reduce((s, l) => s + lineTotal(l), 0);

export type Opp = { n: number; title: string; acc: number; contact: number; stage: string; day: number; closeDay: number; probability: number; source: string; lost?: string; value: number };
export type Quote = { n: number; opp: number; acc: number; contact: number; status: string; day: number; validDays: number; lines: Line[]; notes?: string };
export type Order = {
  n: number; acc: number; quote: number | null; status: 'draft' | 'confirmed' | 'in_fulfillment' | 'shipped' | 'delivered' | 'closed';
  created: number; confirmed: number | null; promised: number; lines: Line[]; campaign: number | null;
  // reservation outcome: 'none' (not asked yet), 'attempt' (allocate from stock; short lines become shortages)
  reserve: 'none' | 'attempt'; shippedDay?: number; deliveredDay?: number; closedDay?: number;
};

const L = (code: string, qty: number, discountBp = 0): Line => ({ code, qty, discountBp });
export const orders: Order[] = [
  { n: 1, acc: 1, quote: 1, status: 'closed', created: -108, confirmed: -106, promised: -80, campaign: null, reserve: 'none', shippedDay: -84, deliveredDay: -78, closedDay: -5, lines: [L('PD-AUR-40', 24), L('AR-LIS', 36)] },
  { n: 2, acc: 2, quote: 2, status: 'delivered', created: -90, confirmed: -88, promised: -66, campaign: null, reserve: 'none', shippedDay: -68, deliveredDay: -66, lines: [L('AR-PRI', 120, 1000), L('SP-TRI-12', 200, 1000), L('KIT-LED-12W', 300)] },
  { n: 3, acc: 4, quote: 3, status: 'shipped', created: -32, confirmed: -30, promised: 2, campaign: 1, reserve: 'none', shippedDay: -3, lines: [L('PD-AUR-40', 6), L('LM-ARC', 10)] },
  { n: 4, acc: 5, quote: 4, status: 'in_fulfillment', created: -28, confirmed: -26, promised: 14, campaign: null, reserve: 'attempt', lines: [L('PL-LUN-30', 40), L('AR-LIS', 20)] },
  { n: 5, acc: 6, quote: 5, status: 'in_fulfillment', created: -14, confirmed: -12, promised: 28, campaign: 1, reserve: 'attempt', lines: [L('PD-AUR-60', 12), L('LU-ORB-8L', 2)] },
  { n: 6, acc: 7, quote: 6, status: 'confirmed', created: -8, confirmed: -6, promised: 35, campaign: 3, reserve: 'attempt', lines: [L('PD-CUP', 18), L('LP-TOR', 4)] },
  { n: 7, acc: 8, quote: 7, status: 'confirmed', created: -5, confirmed: -3, promised: 30, campaign: 2, reserve: 'attempt', lines: [L('SP-TRI-12', 60), L('PL-LUN-30', 24)] },
  { n: 8, acc: 3, quote: 8, status: 'confirmed', created: -2, confirmed: -1, promised: 40, campaign: 2, reserve: 'none', lines: [L('LM-ARC', 30), L('PD-AUR-40', 10)] },
  { n: 9, acc: 1, quote: 9, status: 'draft', created: -2, confirmed: null, promised: 45, campaign: null, reserve: 'none', lines: [L('AR-LIS', 12), L('KIT-LED-12W', 50)] },
  { n: 10, acc: 2, quote: null, status: 'draft', created: -1, confirmed: null, promised: 50, campaign: null, reserve: 'none', lines: [L('KIT-LED-12W', 500), L('KIT-DRV-20', 200)] },
];
export const orderId = (n: number) => uid('b001', n);
export const orderLineId = (o: number, ln: number) => uid('b002', o * 10 + ln);
export const orderNumber = (n: number, yy: string) => `PV-${yy}-${String(n).padStart(4, '0')}`;
export const orderTotal = (o: Order) => sum(o.lines);
export const isConfirmed = (o: Order) => o.confirmed !== null;

export const opps: Opp[] = [
  { n: 1, title: 'Lobby e restaurante Serra Azul', acc: 1, contact: 1, stage: 'won', day: -118, closeDay: -108, probability: 100, source: 'referral', value: 11400000 },
  { n: 2, title: 'Reposição de arandelas e spots Lumen Sul', acc: 2, contact: 2, stage: 'won', day: -96, closeDay: -90, probability: 100, source: 'visit', value: 22038000 },
  { n: 3, title: 'Coleção Aurora na Loja Aurora', acc: 4, contact: 4, stage: 'won', day: -50, closeDay: -32, probability: 100, source: 'inbox', value: 3134000 },
  { n: 4, title: 'Showroom Casa Brisa', acc: 5, contact: 5, stage: 'won', day: -40, closeDay: -28, probability: 100, source: 'trade_show', value: 9200000 },
  { n: 5, title: 'Salão e recepção Pousada Ventos do Sul', acc: 6, contact: 6, stage: 'won', day: -40, closeDay: -14, probability: 100, source: 'inbox', value: 8576000 },
  { n: 6, title: 'Salão Sabor do Vale', acc: 7, contact: 7, stage: 'won', day: -24, closeDay: -8, probability: 100, source: 'web', value: 7480000 },
  { n: 7, title: 'Escritório Costa & Nunes', acc: 8, contact: 8, stage: 'won', day: -26, closeDay: -5, probability: 100, source: 'web', value: 7032000 },
  { n: 8, title: 'Escritório 3º andar Vereda', acc: 3, contact: 3, stage: 'won', day: -22, closeDay: -2, probability: 100, source: 'web', value: 7090000 },
  { n: 9, title: 'Ampliação de arandelas Serra Azul', acc: 1, contact: 1, stage: 'won', day: -12, closeDay: -2, probability: 100, source: 'referral', value: 1933000 },
  { n: 10, title: 'Reposição de kits LED Lumen Sul', acc: 2, contact: 9, stage: 'negotiation', day: -4, closeDay: 15, probability: 70, source: 'visit', value: 7630000 },
  { n: 11, title: 'Novo restaurante Serra Azul', acc: 1, contact: 10, stage: 'proposal', day: -9, closeDay: 25, probability: 50, source: 'referral', value: 5280000 },
  { n: 12, title: 'Segunda coleção Loja Aurora', acc: 4, contact: 4, stage: 'qualified', day: -6, closeDay: 45, probability: 30, source: 'inbox', value: 2800000 },
  { n: 13, title: 'Showroom Casa Brisa · filial', acc: 5, contact: 5, stage: 'lost', day: -60, closeDay: -15, probability: 0, source: 'trade_show', value: 4000000, lost: 'Fechou com outro fornecedor (preço)' },
];
export const oppId = (n: number) => uid('0a01', n);

export const quotes: Quote[] = [
  { n: 1, opp: 1, acc: 1, contact: 1, status: 'accepted', day: -112, validDays: 15, lines: orders[0].lines },
  { n: 2, opp: 2, acc: 2, contact: 2, status: 'accepted', day: -92, validDays: 15, lines: orders[1].lines },
  { n: 3, opp: 3, acc: 4, contact: 4, status: 'accepted', day: -44, validDays: 15, lines: orders[2].lines },
  { n: 4, opp: 4, acc: 5, contact: 5, status: 'accepted', day: -36, validDays: 15, lines: orders[3].lines },
  { n: 5, opp: 5, acc: 6, contact: 6, status: 'accepted', day: -22, validDays: 15, lines: orders[4].lines },
  { n: 6, opp: 6, acc: 7, contact: 7, status: 'accepted', day: -12, validDays: 15, lines: orders[5].lines },
  { n: 7, opp: 7, acc: 8, contact: 8, status: 'accepted', day: -10, validDays: 15, lines: orders[6].lines },
  { n: 8, opp: 8, acc: 3, contact: 3, status: 'accepted', day: -6, validDays: 15, lines: orders[7].lines },
  { n: 9, opp: 9, acc: 1, contact: 1, status: 'accepted', day: -5, validDays: 15, lines: orders[8].lines },
  { n: 10, opp: 11, acc: 1, contact: 10, status: 'sent', day: -4, validDays: 15, lines: [L('AR-LIS', 30), L('PD-CUP', 10), L('LU-ORB-8L', 1)], notes: 'Proposta do novo restaurante' },
  { n: 11, opp: 13, acc: 5, contact: 5, status: 'declined', day: -50, validDays: 15, lines: [L('PL-LUN-30', 20), L('AR-LIS', 20)] },
];
// A deal's value is what its quote or order says, so Sales totals never disagree with the pipeline.
export const oppValue = (o: Opp) => {
  if (o.n <= 10) return orderTotal(orders[o.n - 1]);
  const q = quotes.find((x) => x.opp === o.n);
  return q ? sum(q.lines) : o.value;
};
export const quoteId = (n: number) => uid('f001', n);
export const quoteLineId = (q: number, ln: number) => uid('f002', q * 10 + ln);
export const quoteNumber = (n: number, yy: string) => `OR-${yy}-${String(n).padStart(4, '0')}`;

// ---------- Inventory: reservations and shortages, allocated in order-number order from the stock above ----------
export type Reservation = { order: number; line: number; sku: string; qty: number; status: 'active' };
export type Shortage = { order: number; line: number; sku: string; qty: number };
export function allocate() {
  const left = new Map(items.map((i) => [i.sku, i.onHand]));
  const reservations: Reservation[] = [];
  const shortages: Shortage[] = [];
  for (const o of orders.filter((x) => x.reserve === 'attempt')) {
    o.lines.forEach((l, idx) => {
      const ln = idx + 1;
      for (const [sku, per, scrap] of bom[l.code] ?? []) {
        const need = required(l.qty, per, scrap);
        const have = Math.max(0, left.get(sku) ?? 0);
        const take = Math.min(need, have);
        left.set(sku, have - take);
        if (take > 0) reservations.push({ order: o.n, line: ln, sku, qty: take, status: 'active' });
        if (need - take > 1e-9) shortages.push({ order: o.n, line: ln, sku, qty: Math.round((need - take) * 10000) / 10000 });
      }
    });
  }
  return { reservations, shortages };
}
export const reservationState = (orderN: number) => {
  const o = orders[orderN - 1];
  if (!isConfirmed(o)) return 'none';
  if (o.reserve === 'none') return ['shipped', 'delivered', 'closed'].includes(o.status) ? 'full' : 'pending';
  return allocate().shortages.some((s) => s.order === orderN) ? 'partial' : 'full';
};
export const reservationId = (i: number) => uid('4d01', i);
export const shortageId = (i: number) => uid('4d02', i);

// Demo purchase orders (Inventory MC-* / Billing three-way match).
export const purchaseDraftId = (n: number) => uid('5b01', n);
export const purchaseLineId = (n: number) => uid('5b02', n);
export const poReceiptQtyBySku: Partial<Record<string, number>> = { 'MOD-12W': 60, 'DV-LIS': 40, 'AR-MONT': 10 };
export const openingBalanceQty = (item: Item) => item.onHand - (poReceiptQtyBySku[item.sku] ?? 0);

export type DemoPoLine = { line: number; sku: string; qty: number; unitPrice: number; reason: string };
export type DemoPoReceipt = { id: string; day: number; qty: number; mv: string };
export type DemoPo = { draft: number; mc: number; supplier: 1 | 2 | 3; lines: DemoPoLine[]; receipt?: DemoPoReceipt };

export const demoPurchaseOrders: DemoPo[] = [
  {
    draft: 1, mc: 31, supplier: 1,
    lines: [
      { line: 1, sku: 'DV-ANT', qty: 45, unitPrice: 2500, reason: 'low_stock' },
      { line: 2, sku: 'DV-LIS', qty: 60, unitPrice: 2500, reason: 'low_stock' },
    ],
  },
  {
    draft: 2, mc: 28, supplier: 3,
    lines: [{ line: 3, sku: 'MOD-12W', qty: 100, unitPrice: 12500, reason: 'low_stock' }],
    receipt: { id: uid('5d01', 1), day: -1, qty: 60, mv: 'MV-DEMO-PO-001' },
  },
  {
    draft: 3, mc: 29, supplier: 1,
    lines: [{ line: 4, sku: 'DV-LIS', qty: 40, unitPrice: 2500, reason: 'manual' }],
    receipt: { id: uid('5d01', 2), day: -9, qty: 40, mv: 'MV-DEMO-PO-002' },
  },
  {
    draft: 4, mc: 30, supplier: 2,
    lines: [{ line: 5, sku: 'AR-MONT', qty: 10, unitPrice: 42000, reason: 'manual' }],
    receipt: { id: uid('5d01', 3), day: -6, qty: 10, mv: 'MV-DEMO-PO-003' },
  },
];

export const poOrderedMinor = (po: DemoPo) => po.lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
export const poReceivedMinor = (po: DemoPo) => {
  if (!po.receipt) return 0;
  const ln = po.lines[0];
  return po.receipt.qty * ln.unitPrice;
};

export const demoCountSessionClientRef = uid('5c01', 1);

// Per line production progress held by Inventory (drives the line stage shown in Sales).
export type Progress = { order: number; line: number; reservedPct: number; reservedDay: number | null; assemblyDay: number | null; finishedQty: number; finishedDay: number | null; shippedQty: number; shippedDay: number | null };

// ---------- Production ----------
export type WorkOrder = { n: number; order: number; line: number; stage: string; progress: number; produced: number; scrap: number; station: string; releaseDay: number | null; startDay: number | null; endDay: number | null; flag?: string };
export const workOrders: WorkOrder[] = [
  { n: 1, order: 1, line: 1, stage: 'concluida', progress: 100, produced: 24, scrap: 1, station: 'Montagem', releaseDay: -104, startDay: -103, endDay: -92 },
  { n: 2, order: 1, line: 2, stage: 'concluida', progress: 100, produced: 36, scrap: 2, station: 'Dobra', releaseDay: -104, startDay: -102, endDay: -88 },
  { n: 3, order: 2, line: 1, stage: 'concluida', progress: 100, produced: 120, scrap: 4, station: 'Dobra', releaseDay: -86, startDay: -85, endDay: -75 },
  { n: 4, order: 2, line: 2, stage: 'concluida', progress: 100, produced: 200, scrap: 6, station: 'Corte a laser', releaseDay: -86, startDay: -85, endDay: -72 },
  { n: 5, order: 3, line: 1, stage: 'concluida', progress: 100, produced: 6, scrap: 0, station: 'Montagem', releaseDay: -28, startDay: -27, endDay: -16 },
  { n: 6, order: 3, line: 2, stage: 'concluida', progress: 100, produced: 10, scrap: 1, station: 'Montagem', releaseDay: -28, startDay: -26, endDay: -14 },
  { n: 7, order: 4, line: 1, stage: 'concluida', progress: 100, produced: 40, scrap: 2, station: 'Banho e pintura', releaseDay: -24, startDay: -23, endDay: -6 },
  { n: 8, order: 4, line: 2, stage: 'producao', progress: 60, produced: 12, scrap: 1, station: 'Dobra', releaseDay: -20, startDay: -4, endDay: null },
  { n: 9, order: 5, line: 1, stage: 'inspecao', progress: 96, produced: 12, scrap: 0, station: 'Qualidade', releaseDay: -10, startDay: -9, endDay: null },
  { n: 10, order: 5, line: 2, stage: 'separacao', progress: 0, produced: 0, scrap: 0, station: 'Solda', releaseDay: -8, startDay: null, endDay: null, flag: 'high' },
  { n: 13, order: 7, line: 1, stage: 'planejada', progress: 0, produced: 0, scrap: 0, station: 'Montagem', releaseDay: null, startDay: null, endDay: null },
  { n: 14, order: 7, line: 2, stage: 'planejada', progress: 0, produced: 0, scrap: 0, station: 'Dobra', releaseDay: null, startDay: null, endDay: null },
  { n: 11, order: 6, line: 1, stage: 'planejada', progress: 0, produced: 0, scrap: 0, station: 'Montagem', releaseDay: null, startDay: null, endDay: null },
  { n: 12, order: 6, line: 2, stage: 'planejada', progress: 0, produced: 0, scrap: 0, station: 'Solda', releaseDay: null, startDay: null, endDay: null },
];
export const workOrderId = (n: number) => uid('6d4f', n);
export const woNumber = (n: number, yy: string) => `OP-${yy}-${String(400 + n).padStart(4, '0')}`;
// Due date of a work order: the order's promised date minus the packing and freight buffer.
export const woDue = (w: WorkOrder) => orders[w.order - 1].promised - 5;

// ---------- Shipping ----------
export type Shipment = { n: number; order: number; lines: [line: number, qty: number][]; carrier: string; stage: string; createdDay: number; shippedDay: number | null; deliveredDay: number | null; code: string | null; dock: string | null; issue?: string };
export const shipments: Shipment[] = [
  { n: 1, order: 1, lines: [[1, 12]], carrier: 'Braspress', stage: 'entregue', createdDay: -86, shippedDay: -84, deliveredDay: -82, code: 'BP7710021' },
  { n: 2, order: 1, lines: [[1, 12], [2, 36]], carrier: 'Braspress', stage: 'entregue', createdDay: -82, shippedDay: -80, deliveredDay: -78, code: 'BP7710544' },
  { n: 3, order: 2, lines: [[1, 120]], carrier: 'Rodonaves', stage: 'entregue', createdDay: -72, shippedDay: -70, deliveredDay: -67, code: 'RD4410872' },
  { n: 4, order: 2, lines: [[2, 200], [3, 300]], carrier: 'Rodonaves', stage: 'entregue', createdDay: -71, shippedDay: -68, deliveredDay: -66, code: 'RD4410903' },
  { n: 5, order: 3, lines: [[1, 6], [2, 10]], carrier: 'Jadlog', stage: 'transito', createdDay: -5, shippedDay: -3, deliveredDay: null, code: 'JD9920471' },
  { n: 6, order: 4, lines: [[1, 40]], carrier: 'Frota própria', stage: 'coleta', createdDay: -5, shippedDay: null, deliveredDay: null, code: null, dock: 'Doca 2' },
];
export const shipmentId = (n: number) => uid('7e4a', n);
export const shipmentNumber = (n: number) => `EX-${2200 + n}`;
export const shipmentWeightG = (s: Shipment) => s.lines.reduce((t, [, q]) => t + q * 1500, 0);
export const carriers = [['Jadlog', 'parcel', 3], ['Braspress', 'road', 4], ['Rodonaves', 'road', 5], ['Frota própria', 'own_fleet', 1], ['Retirada no balcão', 'pickup', 0]] as const;

// ---------- Billing ----------
export type Installment = { due: number; paidDay: number | null };
export type Invoice = { n: number; order: number; issued: number; installments: Installment[]; terms: string };
export const invoices: Invoice[] = [
  { n: 1, order: 1, issued: -78, terms: '30/60/90', installments: [{ due: -48, paidDay: -47 }, { due: -18, paidDay: -17 }, { due: 12, paidDay: -5 }] },
  { n: 2, order: 2, issued: -64, terms: '28DDL', installments: [{ due: -36, paidDay: -35 }, { due: -8, paidDay: null }] },
  { n: 3, order: 3, issued: -3, terms: '28DDL', installments: [{ due: 25, paidDay: null }] },
];
export const invoiceTotal = (i: Invoice) => orderTotal(orders[i.order - 1]);
// Installments split the total evenly; the last one takes the rounding remainder.
export const installmentAmounts = (i: Invoice) => {
  const t = invoiceTotal(i), k = i.installments.length, base = Math.floor(t / k);
  return i.installments.map((_, x) => (x === k - 1 ? t - base * (k - 1) : base));
};

// Older manual invoices (no sales order) keep the demo aging table populated in every bucket.
export type LegacyInvoice = { n: number; client: number; issued: number; code: string; qty: number; installments: Installment[] };
export const legacyInvoices: LegacyInvoice[] = [
  { n: 4, client: 5, issued: -125, code: 'PD-AUR-40', qty: 10, installments: [{ due: -104, paidDay: null }] },
  { n: 5, client: 6, issued: -92, code: 'LU-ORB-8L', qty: 1, installments: [{ due: -71, paidDay: null }] },
  { n: 6, client: 7, issued: -60, code: 'PL-LUN-30', qty: 4, installments: [{ due: -45, paidDay: null }] },
  { n: 7, client: 8, issued: -26, code: 'LM-ARC', qty: 12, installments: [{ due: -12, paidDay: null }, { due: 52, paidDay: null }] },
  { n: 8, client: 4, issued: -18, code: 'AR-LIS', qty: 8, installments: [{ due: 8, paidDay: null }] },
];
export const legacyInvoiceTotal = (i: LegacyInvoice) => lineTotal({ code: i.code, qty: i.qty });
export const legacyInstallmentAmounts = (i: LegacyInvoice) => {
  const t = legacyInvoiceTotal(i), k = i.installments.length, base = Math.floor(t / k);
  return i.installments.map((_, x) => (x === k - 1 ? t - base * (k - 1) : base));
};
export const invoiceStatus = (i: Invoice) => {
  const paid = installmentAmounts(i).filter((_, x) => i.installments[x].paidDay !== null).reduce((s, a) => s + a, 0);
  return paid >= invoiceTotal(i) ? 'paid' : paid > 0 ? 'partial' : 'issued';
};
export const invoiceId = (n: number) => uid('9a01', n);
export const invoiceLineId = (n: number, ln: number) => uid('9a02', n * 10 + ln);
export const installmentId = (n: number, seq: number) => uid('9a03', n * 10 + seq);
export const paymentId = (n: number, seq: number) => uid('9a04', n * 10 + seq);
export const receivableId = (n: number) => uid('9a05', n);
export const clientId = (n: number) => uid('9c01', n);
export const invoiceNumber = (n: number, yy: string) => `NF-${yy}-${String(n).padStart(4, '0')}`;
export const payMethods = ['pix', 'boleto', 'transfer'];
// Receivable per confirmed order: released once the order is delivered.
export const receivableStatus = (o: Order) => (o.status === 'delivered' || o.status === 'closed' ? 'released' : 'open');

export type DemoBill = {
  n: number;
  supplier: string;
  poDraft: number | null;
  amount: number;
  status: 'open' | 'paid';
  approval: 'pending' | 'approved';
  issuedDay: number;
  dueDay: number;
};
// A PO bill takes the key Billing's receipt pull gives its receipt (rcv:<movement id>), so the pull finds it and opens no duplicate.
export const demoBillKey = (b: DemoBill) => {
  const po = b.poDraft ? demoPurchaseOrders.find((p) => p.draft === b.poDraft) : undefined;
  return po?.receipt ? `rcv:${po.receipt.id}` : `demo:bill:${b.n}`;
};
export const demoBills: DemoBill[] = [
  { n: 1, supplier: 'Eletro Lâmpadas Sul', poDraft: 2, amount: 500_000, status: 'open', approval: 'approved', issuedDay: -1, dueDay: 27 },
  { n: 2, supplier: 'Vidraria Horizonte', poDraft: 3, amount: 100_000, status: 'paid', approval: 'approved', issuedDay: -9, dueDay: 21 },
  { n: 3, supplier: 'Fundição Vale do Bronze', poDraft: 4, amount: 462_000, status: 'open', approval: 'pending', issuedDay: -6, dueDay: 39 },
  { n: 4, supplier: 'Copel Distribuição', poDraft: null, amount: 380_000, status: 'open', approval: 'approved', issuedDay: -10, dueDay: 5 },
  { n: 5, supplier: 'Galpões Curitiba Ltda', poDraft: null, amount: 900_000, status: 'open', approval: 'approved', issuedDay: -34, dueDay: -4 },
  { n: 6, supplier: 'Madeireira Curitiba Ltda', poDraft: null, amount: 760_000, status: 'open', approval: 'approved', issuedDay: -75, dueDay: -45 },
  { n: 7, supplier: 'Transportes Serra Ltda', poDraft: null, amount: 320_000, status: 'open', approval: 'approved', issuedDay: -100, dueDay: -70 },
  { n: 8, supplier: 'Manutenção Predial Iguaçu', poDraft: null, amount: 540_000, status: 'open', approval: 'approved', issuedDay: -130, dueDay: -100 },
  { n: 9, supplier: 'Gráfica Central Ltda', poDraft: null, amount: 180_000, status: 'paid', approval: 'approved', issuedDay: -42, dueDay: -12 },
  { n: 10, supplier: 'Papelaria Norte', poDraft: null, amount: 95_000, status: 'paid', approval: 'approved', issuedDay: -70, dueDay: -40 },
  { n: 11, supplier: 'Vidraria Horizonte', poDraft: null, amount: 410_000, status: 'open', approval: 'approved', issuedDay: -5, dueDay: 72 },
];

export const demoCreditNoteClientRef = uid('9b01', 1);
export const invoice3CreditNoteMinor = () => Math.round(invoiceTotal(invoices[2]) * 0.05);
export const invoice3OpenAfterCredit = () => invoiceTotal(invoices[2]) - invoice3CreditNoteMinor();

export type DemoBankTx = { n: number; day: number; amount: number; description: string };
export const demoBankTransactions = (): DemoBankTx[] => [
  { n: 1, day: -3, amount: installmentAmounts(invoices[1])[1], description: 'TED LUMEN SUL PARCELA NF' },
  { n: 2, day: -2, amount: invoice3OpenAfterCredit(), description: 'PIX LOJA AURORA NF' },
  { n: 3, day: -2, amount: -demoBills[3].amount, description: 'DEB COPEL ENERGIA ELETRICA' },
  { n: 4, day: -1, amount: -demoBills[0].amount, description: 'PGTO BOLETO ELETRO LAMPADAS SUL' },
  { n: 5, day: -4, amount: -4990, description: 'TARIFA PACOTE SERVICOS' },
  { n: 6, day: -1, amount: 125_000, description: 'PIX RECEBIDO' },
];

// ---------- Marketing metrics, derived from leads and orders so the scale matches Sales ----------
export type MetricRow = { day: number; channel: string; campaign: number; spend: number; impressions: number; clicks: number; leads: number; orders: number };
export function metrics(): MetricRow[] {
  const rows = new Map<string, MetricRow>();
  const row = (day: number, c: Campaign) => {
    const k = `${day}:${c.n}`;
    if (!rows.has(k)) rows.set(k, { day, channel: c.channel, campaign: c.n, spend: 0, impressions: 0, clicks: 0, leads: 0, orders: 0 });
    return rows.get(k)!;
  };
  for (const c of campaigns.filter((x) => x.spent > 0)) {
    const days = -Math.max(c.start, -120) + 1; // every day from the start to today
    const per = Math.floor(c.spent / days);
    for (let d = Math.max(c.start, -120); d <= 0; d++) {
      const r = row(d, c);
      r.spend = per + (d === 0 ? c.spent - per * days : 0);
      r.impressions = 1200 + ((d * d * 31) % 700);
      r.clicks = Math.round(r.impressions * 0.035);
    }
  }
  for (const l of leads) if (l.campaign) row(l.day, campaigns[l.campaign - 1]).leads += 1;
  for (const o of orders) if (o.campaign && o.confirmed !== null) row(o.confirmed, campaigns[o.campaign - 1]).orders += 1;
  return [...rows.values()].sort((a, b) => a.day - b.day || a.campaign - b.campaign);
}
export const campaignLeads = (n: number) => leads.filter((l) => l.campaign === n).length;

// ---------- Inbox ----------
export type Conversation = { n: number; handle: string; name: string; contact: number; acc: number; opp: number; status: string; priority: string; inboundH: number; outboundH: number | null; messages: [dir: 'inbound' | 'outbound', hoursAgo: number, body: string][] };
export const conversations: Conversation[] = [
  { n: 1, handle: 'loja.aurora', name: 'Loja Aurora', contact: 4, acc: 4, opp: 12, status: 'open', priority: 'high', inboundH: 3, outboundH: null,
    messages: [['inbound', 3, 'Oi! Quando chega o nosso pedido {PV:3}? Já saiu da fábrica?']] },
  { n: 2, handle: 'hotel.serraazul', name: 'Hotel Serra Azul', contact: 1, acc: 1, opp: 11, status: 'pending', priority: 'normal', inboundH: 30, outboundH: 28,
    messages: [['inbound', 30, 'Pode me mandar um orçamento para 30 arandelas Lis e 10 pendentes cúpula?'], ['outbound', 28, 'Enviamos o orçamento {OR:10}; aguardamos a aprovação.']] },
  { n: 3, handle: 'casabrisa.interiores', name: 'Casa Brisa', contact: 5, acc: 5, opp: 13, status: 'closed', priority: 'normal', inboundH: 24 * 15, outboundH: 24 * 15 - 1,
    messages: [['inbound', 24 * 15 + 2, 'Para a filial vamos fechar com outro fornecedor, obrigado.'], ['outbound', 24 * 15 - 1, 'Obrigado pelo retorno! Seguimos à disposição para a próxima.']] },
];

// ---------- HR ----------
export const people = [
  ['Marcos Ferreira', 'Gerente de produção', 'Produção', 'active', 62], ['Juliana Rocha', 'Supervisora de dobra', 'Produção', 'active', 38],
  ['Anderson Lima', 'Soldador', 'Produção', 'vacation', 27], ['Patrícia Gomes', 'Operadora de pintura', 'Produção', 'active', 15],
  ['Camila Barbosa', 'Coordenadora de marketing', 'Marketing', 'active', 29], ['Rafael Souza', 'Analista de mídia', 'Marketing', 'probation', 2],
  ['Thiago Martins', 'Líder de expedição', 'Expedição', 'active', 44], ['Vanessa Cardoso', 'Conferente', 'Expedição', 'leave', 19],
  ['Eduardo Nogueira', 'Executivo de contas', 'Comercial', 'active', 11], ['Beatriz Pires', 'Vendedora interna', 'Comercial', 'probation', 1],
  ['Fernanda Azevedo', 'Analista financeira', 'Financeiro', 'active', 33], ['Rogério Santana', 'Inspetor de qualidade', 'Produção', 'active', 24],
  ['Wellington Dias', 'Soldador', 'Produção', 'offboarded', 40], ['Larissa Moura', 'Vendedora interna', 'Comercial', 'offboarded', 20],
] as const;
export const candidates = [
  ['Gustavo Almeida', 'Operador de dobradeira', 'triagem', 3, 3200, 'normal', 'site', 'Site'], ['Isabela Ferraz', 'Analista financeiro', 'triagem', 4, 5200, 'normal', 'linkedin', 'LinkedIn'],
  ['Leandro Tavares', 'Soldador MIG', 'entrevista', 1, 3800, 'high', 'referral', 'Indicação'], ['Natália Couto', 'Analista de marketing', 'entrevista', 2, 4600, 'normal', 'linkedin', 'LinkedIn'],
  ['Felipe Brandão', 'Vendedor interno', 'entrevista', 5, 3500, 'normal', 'site', 'Site'], ['Aline Machado', 'Conferente de expedição', 'teste', 2, 2900, 'normal', 'referral', 'Indicação'],
  ['Diego Carvalho', 'Soldador MIG', 'proposta', 1, 4000, 'high', 'agency', 'Agência'], ['Priscila Lopes', 'Auxiliar administrativo', 'contratado', -4, 2600, 'normal', 'site', 'Site'],
] as const;
