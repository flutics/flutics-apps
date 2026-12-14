// Plain tables for the fictional demo company. No behaviour here: run.mjs walks these
// arrays and only calls app actions. Dates are offsets in days from "today" so the
// history stays fresh; idempotency keys never include a date.

export const company = {
  legalName: 'Helioforma Equipamentos Ltda',
  tradeName: 'Helioforma',
  taxId: '48.731.905/0001-27',
  taxIdType: 'cnpj',
  email: 'contato@example.com',
  phone: '(41) 3322-7180',
  city: 'Curitiba',
  uf: 'PR',
  street: 'Rua das Oficinas, 1480',
  postalCode: '81.250-240',
};

// Two warehouses: the factory floor/store and the parts distribution centre.
export const locations = [
  { key: 'factory', code: 'MATRIZ', name: 'Fábrica — Curitiba', kind: 'warehouse', reservable: true, sort: 1 },
  { key: 'parts', code: 'CD-PECAS', name: 'Centro de peças — São José dos Pinhais', kind: 'warehouse', reservable: true, sort: 2 },
  { key: 'wip', code: 'WIP-MONT', name: 'WIP montagem', kind: 'wip', reservable: false, sort: 3 },
];

export const suppliers = [
  { key: 'lumex', name: 'Luvent Lâmpadas Especiais Ltda', trade: 'Luvent', category: 'Lâmpadas UV', city: 'Joinville', email: 'vendas@example.com', phone: '(47) 3344-1200', terms: '28 dias', lead: 14, rating: 5, contact: ['Renata Fischer', 'renata.fischer@example.com', 'sales'] },
  { key: 'voltera', name: 'Reativa Balastros Industriais Ltda', trade: 'Reativa', category: 'Balastros e reatores', city: 'Campinas', email: 'comercial@example.com', phone: '(19) 3232-4400', terms: '35 dias', lead: 21, rating: 4, contact: ['Paulo Menezes', 'paulo.menezes@example.com', 'sales'] },
  { key: 'acrilar', name: 'Acriform Acrílicos Técnicos Ltda', trade: 'Acriform', category: 'Acrílicos e coberturas', city: 'São Paulo', email: 'atendimento@example.com', phone: '(11) 4002-8922', terms: '28 dias', lead: 18, rating: 4, contact: ['Cristina Yamada', 'cristina.yamada@example.com', 'sales'] },
  { key: 'ferronorte', name: 'Metalúrgica Serra Verde Ltda', trade: 'Serra Verde', category: 'Estruturas metálicas', city: 'Caxias do Sul', email: 'pedidos@example.com', phone: '(54) 3221-7788', terms: '30 dias', lead: 25, rating: 4, contact: ['Igor Bender', 'igor.bender@example.com', 'sales'] },
  { key: 'fibersul', name: 'Composul Compósitos Ltda', trade: 'Composul', category: 'Cascos em fibra', city: 'Joinville', email: 'vendas@example.com', phone: '(47) 3433-2211', terms: '30 dias', lead: 30, rating: 3, contact: ['Márcia Kunz', 'marcia.kunz@example.com', 'sales'] },
  { key: 'eletroparts', name: 'Circuito Componentes Ltda', trade: 'Circuito', category: 'Componentes elétricos', city: 'Contagem', email: 'comercial@example.com', phone: '(31) 3391-5050', terms: '21 dias', lead: 12, rating: 5, contact: ['Sérgio Lemos', 'sergio.lemos@example.com', 'sales'] },
  { key: 'caixaforte', name: 'Embala Sul Embalagens Ltda', trade: 'Embala Sul', category: 'Embalagens de transporte', city: 'Araucária', email: 'vendas@example.com', phone: '(41) 3555-9090', terms: '14 dias', lead: 7, rating: 4, contact: ['Débora Prado', 'debora.prado@example.com', 'sales'] },
  { key: 'inoxfixos', name: 'Fixação Prisma Ferragens Ltda', trade: 'Prisma', category: 'Ferragens e vidros', city: 'Blumenau', email: 'pedidos@example.com', phone: '(47) 3322-1010', terms: '21 dias', lead: 10, rating: 4, contact: ['Ademir Rocha', 'ademir.rocha@example.com', 'sales'] },
];

// kind: component / raw_material / packaging / finished_good. cost is the supplier price in cents.
// stock is the opening balance; loc is where it lands. policy tells Sales how the SKU is sold.
const rawItems = [
  { key: 'h2000', sku: 'HLF-HZ-2000', name: 'Cabine horizontal Helio 2000', kind: 'finished_good', uom: 'un', category: 'Cabines horizontais', cost: 1290000, price: 2490000, policy: 'make', min: 0, reorder: 0, stock: 0, loc: 'factory' },
  { key: 'h2400', sku: 'HLF-HZ-2400', name: 'Cabine horizontal Helio 2400', kind: 'finished_good', uom: 'un', category: 'Cabines horizontais', cost: 1510000, price: 2990000, policy: 'make', min: 0, reorder: 0, stock: 0, loc: 'factory' },
  { key: 'h2600', sku: 'HLF-HZ-2600', name: 'Cabine horizontal Helio 2600', kind: 'finished_good', uom: 'un', category: 'Cabines horizontais', cost: 1760000, price: 3490000, policy: 'make', min: 0, reorder: 0, stock: 0, loc: 'factory' },
  { key: 'v180', sku: 'HLF-VT-180', name: 'Cabine vertical Helio 180', kind: 'finished_good', uom: 'un', category: 'Cabines verticais', cost: 1650000, price: 3290000, policy: 'make', min: 0, reorder: 0, stock: 0, loc: 'factory' },
  { key: 'v220', sku: 'HLF-VT-220', name: 'Cabine vertical Helio 220', kind: 'finished_good', uom: 'un', category: 'Cabines verticais', cost: 1940000, price: 3890000, policy: 'make', min: 0, reorder: 0, stock: 0, loc: 'factory' },
  { key: 'f900', sku: 'HLF-FC-900', name: 'Unidade facial Helio 900', kind: 'finished_good', uom: 'un', category: 'Unidades faciais', cost: 510000, price: 990000, policy: 'make', min: 0, reorder: 0, stock: 0, loc: 'factory' },
  { key: 'f1200', sku: 'HLF-FC-1200', name: 'Unidade facial Helio 1200', kind: 'finished_good', uom: 'un', category: 'Unidades faciais', cost: 670000, price: 1290000, policy: 'make', min: 0, reorder: 0, stock: 0, loc: 'factory' },
  { key: 'heco', sku: 'HLF-HZ-ECO', name: 'Cabine horizontal Helio Eco', kind: 'finished_good', uom: 'un', category: 'Cabines horizontais', cost: 1010000, price: 1990000, policy: 'make', min: 0, reorder: 0, stock: 0, loc: 'factory' },

  { key: 'lamp100', sku: 'LAMP-UV-100W', name: 'Lâmpada UV 100 W', kind: 'component', uom: 'un', category: 'Lâmpadas', cost: 8900, price: 19900, policy: 'buy', min: 120, reorder: 300, stock: 900, loc: 'factory', supplier: 'lumex' },
  { key: 'lamp80', sku: 'LAMP-UV-80W', name: 'Lâmpada UV 80 W', kind: 'component', uom: 'un', category: 'Lâmpadas', cost: 6900, price: 15900, policy: 'buy', min: 30, reorder: 90, stock: 0, loc: 'factory', supplier: 'lumex' },
  { key: 'lamp160', sku: 'LAMP-UV-160W', name: 'Lâmpada UV 160 W', kind: 'component', uom: 'un', category: 'Lâmpadas', cost: 12900, price: 27900, policy: 'buy', min: 80, reorder: 240, stock: 520, loc: 'factory', supplier: 'lumex' },
  { key: 'lampfc', sku: 'LAMP-FC-40W', name: 'Lâmpada facial 40 W', kind: 'component', uom: 'un', category: 'Lâmpadas', cost: 4900, price: 11900, policy: 'buy', min: 100, reorder: 240, stock: 600, loc: 'factory', supplier: 'lumex' },
  { key: 'bal100', sku: 'BAL-230-100', name: 'Balastro 230 V 100 W', kind: 'component', uom: 'un', category: 'Elétrica', cost: 6200, price: 14900, policy: 'buy', min: 100, reorder: 240, stock: 520, loc: 'factory', supplier: 'voltera' },
  { key: 'bal160', sku: 'BAL-230-160', name: 'Balastro 230 V 160 W', kind: 'component', uom: 'un', category: 'Elétrica', cost: 8400, price: 18900, policy: 'buy', min: 300, reorder: 420, stock: 260, loc: 'factory', supplier: 'voltera' },
  { key: 'acrh2000', sku: 'ACR-HZ-2000', name: 'Cobertura acrílica horizontal 2000', kind: 'component', uom: 'un', category: 'Acrílicos', cost: 148000, price: 289000, policy: 'buy', min: 8, reorder: 20, stock: 38, loc: 'factory', supplier: 'acrilar' },
  { key: 'acrh2400', sku: 'ACR-HZ-2400', name: 'Cobertura acrílica horizontal 2400', kind: 'component', uom: 'un', category: 'Acrílicos', cost: 172000, price: 329000, policy: 'buy', min: 8, reorder: 20, stock: 30, loc: 'factory', supplier: 'acrilar' },
  { key: 'acrv180', sku: 'ACR-VT-180', name: 'Cobertura acrílica vertical 180', kind: 'component', uom: 'un', category: 'Acrílicos', cost: 189000, price: 359000, policy: 'buy', min: 6, reorder: 16, stock: 22, loc: 'factory', supplier: 'acrilar' },
  { key: 'acrf900', sku: 'ACR-FC-900', name: 'Cobertura acrílica facial 900', kind: 'component', uom: 'un', category: 'Acrílicos', cost: 61000, price: 129000, policy: 'buy', min: 6, reorder: 20, stock: 26, loc: 'factory', supplier: 'acrilar' },
  { key: 'frm2000', sku: 'FRM-STL-2000', name: 'Estrutura de aço 2000', kind: 'component', uom: 'un', category: 'Estruturas', cost: 142000, price: 279000, policy: 'buy', min: 4, reorder: 12, stock: 18, loc: 'factory', supplier: 'ferronorte' },
  { key: 'frm2400', sku: 'FRM-STL-2400', name: 'Estrutura de aço 2400', kind: 'component', uom: 'un', category: 'Estruturas', cost: 168000, price: 319000, policy: 'buy', min: 4, reorder: 12, stock: 15, loc: 'factory', supplier: 'ferronorte' },
  { key: 'frmeco', sku: 'FRM-STL-ECO', name: 'Estrutura de aço Eco', kind: 'component', uom: 'un', category: 'Estruturas', cost: 112000, price: 219000, policy: 'buy', min: 15, reorder: 40, stock: 12, loc: 'factory', supplier: 'ferronorte' },
  { key: 'shlvt', sku: 'SHL-FBG-VT', name: 'Casco fibra vertical', kind: 'component', uom: 'un', category: 'Fibra de vidro', cost: 310000, price: 589000, policy: 'buy', min: 4, reorder: 12, stock: 20, loc: 'factory', supplier: 'fibersul' },
  { key: 'shlfc', sku: 'SHL-FBG-FC', name: 'Casco fibra facial', kind: 'component', uom: 'un', category: 'Fibra de vidro', cost: 122000, price: 249000, policy: 'buy', min: 40, reorder: 90, stock: 30, loc: 'factory', supplier: 'fibersul' },
  { key: 'fan', sku: 'FAN-AX-120', name: 'Ventilador axial 120 mm', kind: 'component', uom: 'un', category: 'Elétrica', cost: 3900, price: 8900, policy: 'buy', min: 300, reorder: 600, stock: 400, loc: 'factory', supplier: 'eletroparts' },
  { key: 'timer', sku: 'TMR-DIG-01', name: 'Timer digital programável', kind: 'component', uom: 'un', category: 'Elétrica', cost: 7400, price: 16900, policy: 'buy', min: 20, reorder: 60, stock: 78, loc: 'factory', supplier: 'eletroparts' },
  { key: 'wiring', sku: 'WIR-HRN-01', name: 'Chicote elétrico completo', kind: 'component', uom: 'un', category: 'Elétrica', cost: 11800, price: 24900, policy: 'buy', min: 20, reorder: 60, stock: 120, loc: 'factory', supplier: 'eletroparts' },
  { key: 'pkghz', sku: 'PKG-CRT-HZ', name: 'Caixa de transporte horizontal', kind: 'packaging', uom: 'un', category: 'Embalagens', cost: 21500, price: 39000, policy: 'buy', min: 10, reorder: 30, stock: 34, loc: 'factory', supplier: 'caixaforte' },
  { key: 'pkgvt', sku: 'PKG-CRT-VT', name: 'Caixa de transporte vertical', kind: 'packaging', uom: 'un', category: 'Embalagens', cost: 24900, price: 44900, policy: 'buy', min: 50, reorder: 120, stock: 39, loc: 'factory', supplier: 'caixaforte' },
  { key: 'glass', sku: 'GLASS-TOP-2000', name: 'Vidro temperado superior 2000', kind: 'component', uom: 'un', category: 'Vidros', cost: 56000, price: 109000, policy: 'buy', min: 6, reorder: 18, stock: 40, loc: 'factory', supplier: 'inoxfixos' },
  { key: 'hinge', sku: 'HINGE-SS-04', name: 'Dobradiça inox 4"', kind: 'component', uom: 'un', category: 'Ferragens', cost: 1800, price: 4900, policy: 'buy', min: 60, reorder: 200, stock: 280, loc: 'factory', supplier: 'inoxfixos' },
  { key: 'seal', sku: 'SEAL-EPDM-01', name: 'Vedação EPDM', kind: 'component', uom: 'm', category: 'Ferragens', cost: 1200, price: 2900, policy: 'buy', min: 100, reorder: 300, stock: 410, loc: 'factory', supplier: 'inoxfixos' },

  { key: 'kitlampgz', sku: 'KIT-LAMP-HZ', name: 'Kit de lâmpadas horizontal', kind: 'finished_good', uom: 'kit', category: 'Kits e peças', cost: 229000, price: 429000, policy: 'resell', min: 10, reorder: 30, stock: 74, loc: 'parts' },
  { key: 'kitlampvt', sku: 'KIT-LAMP-VT', name: 'Kit de lâmpadas vertical', kind: 'finished_good', uom: 'kit', category: 'Kits e peças', cost: 189000, price: 369000, policy: 'resell', min: 8, reorder: 24, stock: 52, loc: 'parts' },
  { key: 'acrsp2000', sku: 'ACR-SPR-2000', name: 'Acrílico de reposição 2000', kind: 'finished_good', uom: 'un', category: 'Kits e peças', cost: 151000, price: 299000, policy: 'resell', min: 5, reorder: 12, stock: 18, loc: 'parts' },
  { key: 'acrspvt', sku: 'ACR-SPR-VT180', name: 'Acrílico de reposição vertical 180', kind: 'finished_good', uom: 'un', category: 'Kits e peças', cost: 192000, price: 379000, policy: 'resell', min: 4, reorder: 10, stock: 12, loc: 'parts' },
  { key: 'goggles', sku: 'GOG-UV-01', name: 'Óculos de proteção UV', kind: 'finished_good', uom: 'un', category: 'Consumíveis', cost: 3200, price: 7900, policy: 'resell', min: 40, reorder: 120, stock: 320, loc: 'parts' },
  { key: 'sanitizer', sku: 'SAN-CLN-01', name: 'Sanitizante para cabine 1 L', kind: 'consumable', uom: 'un', category: 'Consumíveis', cost: 2100, price: 4900, policy: 'resell', min: 60, reorder: 180, stock: 540, loc: 'parts' },
  { key: 'svcvisit', sku: 'SVC-VISIT-01', name: 'Visita técnica de manutenção', kind: 'finished_good', uom: 'un', category: 'Serviços', cost: 18000, price: 39000, policy: 'resell', min: 0, reorder: 0, stock: 0, loc: 'parts' },
  { key: 'svcinstall', sku: 'SVC-INSTALL-01', name: 'Instalação e treinamento', kind: 'finished_good', uom: 'un', category: 'Serviços', cost: 32000, price: 69000, policy: 'resell', min: 0, reorder: 0, stock: 0, loc: 'parts' },
  { key: 'kitfacial', sku: 'KIT-FACIAL', name: 'Kit facial de reposição', kind: 'finished_good', uom: 'kit', category: 'Kits e peças', cost: 89000, price: 179000, policy: 'resell', min: 8, reorder: 24, stock: 46, loc: 'parts' },
  { key: 'fanrepl', sku: 'FAN-REPL-01', name: 'Kit ventilador de reposição', kind: 'finished_good', uom: 'kit', category: 'Kits e peças', cost: 12900, price: 27900, policy: 'resell', min: 6, reorder: 18, stock: 12, loc: 'parts' },
];

// The raw table above lists bare supplier prices, which made machines look 70% profitable.
// Real unit costs carry freight, scrap, taxes on inputs and shop-floor labour: components cost 2.3x the
// listed price, resold goods and services leave a 38% margin, and a machine costs what its BOM explodes to.
export const items = rawItems.map((it) => {
  if (it.policy === 'buy') {
    const cost = Math.round((it.cost * 2.3) / 100) * 100;
    return { ...it, cost, price: Math.round((cost * 1.55) / 100) * 100 };
  }
  if (it.policy === 'resell') return { ...it, cost: Math.round((it.price * 0.62) / 100) * 100 };
  return it;
});
const bySkuRaw = Object.fromEntries(items.map((i) => [i.sku, i]));

export const itemBySku = Object.fromEntries(items.map((i) => [i.sku, i]));

// BOM of each make-to-order machine: [component SKU, quantity per unit, scrap %].
export const boms = {
  'HLF-HZ-2000': [['LAMP-UV-100W', 24, 2], ['BAL-230-100', 12, 1], ['ACR-HZ-2000', 1, 0], ['FRM-STL-2000', 1, 0], ['GLASS-TOP-2000', 1, 1], ['FAN-AX-120', 4, 0], ['TMR-DIG-01', 1, 0], ['WIR-HRN-01', 1, 0], ['HINGE-SS-04', 4, 2], ['SEAL-EPDM-01', 2, 5], ['PKG-CRT-HZ', 1, 0]],
  'HLF-HZ-2400': [['LAMP-UV-100W', 28, 2], ['BAL-230-100', 14, 1], ['ACR-HZ-2400', 1, 0], ['FRM-STL-2400', 1, 0], ['GLASS-TOP-2000', 1, 1], ['FAN-AX-120', 4, 0], ['TMR-DIG-01', 1, 0], ['WIR-HRN-01', 1, 0], ['HINGE-SS-04', 4, 2], ['SEAL-EPDM-01', 2, 5], ['PKG-CRT-HZ', 1, 0]],
  'HLF-HZ-2600': [['LAMP-UV-160W', 32, 2], ['BAL-230-160', 16, 1], ['ACR-HZ-2400', 1, 0], ['FRM-STL-2400', 1, 0], ['GLASS-TOP-2000', 1, 1], ['FAN-AX-120', 6, 0], ['TMR-DIG-01', 1, 0], ['WIR-HRN-01', 1, 0], ['HINGE-SS-04', 6, 2], ['SEAL-EPDM-01', 3, 5], ['PKG-CRT-HZ', 1, 0]],
  'HLF-VT-180': [['LAMP-UV-100W', 20, 2], ['BAL-230-100', 10, 1], ['ACR-VT-180', 1, 0], ['SHL-FBG-VT', 1, 0], ['FAN-AX-120', 2, 0], ['TMR-DIG-01', 1, 0], ['WIR-HRN-01', 1, 0], ['HINGE-SS-04', 2, 2], ['SEAL-EPDM-01', 2, 5], ['PKG-CRT-VT', 1, 0]],
  'HLF-VT-220': [['LAMP-UV-160W', 24, 2], ['BAL-230-160', 12, 1], ['ACR-VT-180', 1, 0], ['SHL-FBG-VT', 1, 0], ['FAN-AX-120', 3, 0], ['TMR-DIG-01', 1, 0], ['WIR-HRN-01', 1, 0], ['HINGE-SS-04', 2, 2], ['SEAL-EPDM-01', 2, 5], ['PKG-CRT-VT', 1, 0]],
  'HLF-FC-900': [['LAMP-FC-40W', 8, 2], ['BAL-230-100', 4, 1], ['ACR-FC-900', 1, 0], ['SHL-FBG-FC', 1, 0], ['FAN-AX-120', 1, 0], ['TMR-DIG-01', 1, 0], ['WIR-HRN-01', 1, 0], ['PKG-CRT-VT', 1, 0]],
  'HLF-FC-1200': [['LAMP-FC-40W', 12, 2], ['BAL-230-100', 6, 1], ['ACR-FC-900', 1, 0], ['SHL-FBG-FC', 1, 0], ['FAN-AX-120', 2, 0], ['TMR-DIG-01', 1, 0], ['WIR-HRN-01', 1, 0], ['PKG-CRT-VT', 1, 0]],
  'HLF-HZ-ECO': [['LAMP-UV-100W', 16, 2], ['BAL-230-100', 8, 1], ['ACR-HZ-2000', 1, 0], ['FRM-STL-ECO', 1, 0], ['FAN-AX-120', 2, 0], ['TMR-DIG-01', 1, 0], ['WIR-HRN-01', 1, 0], ['PKG-CRT-HZ', 1, 0]],
};

for (const it of items) {
  const bom = boms[it.sku];
  if (bom) it.cost = Math.round(bom.reduce((sum, [c, q, scrap]) => sum + q * (1 + (scrap ?? 0) / 100) * bySkuRaw[c].cost, 0));
}

/** Base of `confirm` installments: sales_build_schedule runs before confirmed_at is stamped, so it is least(promised - 30, today). */
export function orderConfirmedOffset(o) {
  return Math.min(o.promised - 30, 0);
}

/** Expected installment due dates from payment term offsets (matches sales_schedule_of). */
export function expectedInstallmentDues(o, dayFn) {
  const term = paymentTerms.find((t) => t.key === o.term);
  if (!term?.installments?.length) return [];
  const confirmed = orderConfirmedOffset(o);
  return term.installments.map((inst, idx) => {
    const base = inst.from === 'promised' ? o.promised : confirmed;
    return { seq: idx + 1, due_date: dayFn(base + inst.days) };
  });
}

export const paymentTerms = [
  { key: 'entrada5x', name: 'Entrada 30% + 5x', installments: [{ bp: 3000, days: 0, from: 'confirm' }, { bp: 1400, days: 30, from: 'confirm' }, { bp: 1400, days: 60, from: 'confirm' }, { bp: 1400, days: 90, from: 'confirm' }, { bp: 1400, days: 120, from: 'confirm' }, { bp: 1400, days: 150, from: 'confirm' }] },
  { key: 'entrada4x', name: 'Entrada 40% + 4x', installments: [{ bp: 4000, days: 0, from: 'confirm' }, { bp: 1500, days: 30, from: 'confirm' }, { bp: 1500, days: 60, from: 'confirm' }, { bp: 1500, days: 90, from: 'confirm' }, { bp: 1500, days: 120, from: 'confirm' }] },
  { key: 'tresx', name: '3x no prometido', installments: [{ bp: 3334, days: 0, from: 'promised' }, { bp: 3333, days: 30, from: 'promised' }, { bp: 3333, days: 60, from: 'promised' }] },
  { key: 'avista30', name: 'À vista em 30 dias', installments: [{ bp: 10000, days: 30, from: 'promised' }] },
  { key: 'avista15', name: 'À vista em 15 dias', installments: [{ bp: 10000, days: 15, from: 'promised' }] },
  { key: 'sinal50', name: 'Sinal 50% + saldo na entrega', installments: [{ bp: 5000, days: 0, from: 'promised' }, { bp: 5000, days: 45, from: 'promised' }] },
];

export const priceLists = [
  { key: 'revenda', name: 'Tabela revendas 2026', status: 'active', discountBp: 700 },
  { key: 'studio', name: 'Tabela estúdios 2026', status: 'active', discountBp: 300 },
];

// 30 fictional companies: studios, beauty clinics and resellers.
export const accounts = [
  { key: 'sol-nascente', legal: 'Estúdio Sol Nascente Bronzeamento Ltda', trade: 'Sol Nascente', segment: 'retail', city: 'Curitiba', uf: 'PR', cep: '80.420-180', street: 'Rua Padre Anchieta, 1120', terms: 'entrada5x', status: 'active', priceList: 'studio', tag: 'studio' },
  { key: 'bronze-cia', legal: 'Bronze & Cia Estética Ltda', trade: 'Bronze & Cia', segment: 'retail', city: 'Londrina', uf: 'PR', cep: '86.020-000', street: 'Av. Higienópolis, 840', terms: 'entrada5x', status: 'active', priceList: 'studio', tag: 'studio' },
  { key: 'raio-sol', legal: 'Studio Raio de Sol Ltda', trade: 'Raio de Sol', segment: 'retail', city: 'Maringá', uf: 'PR', cep: '87.013-050', street: 'Av. São Paulo, 1330', terms: 'tresx', status: 'active', priceList: 'studio', tag: 'studio' },
  { key: 'bronze-foz', legal: 'Bronze Foz Centro de Estética Ltda', trade: 'Bronze Foz', segment: 'retail', city: 'Foz do Iguaçu', uf: 'PR', cep: '85.851-010', street: 'Rua Pedro Basso, 210', terms: 'entrada4x', status: 'active', priceList: 'studio', tag: 'studio' },
  { key: 'bronze-vida', legal: 'Espaço Bronze Vida Ltda', trade: 'Bronze Vida', segment: 'retail', city: 'Cascavel', uf: 'PR', cep: '85.812-000', street: 'Rua Paraná, 2450', terms: 'entrada4x', status: 'active', priceList: 'studio', tag: 'studio' },
  { key: 'studio-verao', legal: 'Studio Verão Bronzeamento Ltda', trade: 'Studio Verão', segment: 'retail', city: 'Joinville', uf: 'SC', cep: '89.201-100', street: 'Rua Blumenau, 380', terms: 'entrada4x', status: 'active', priceList: 'studio', tag: 'studio' },
  { key: 'bronze-floripa', legal: 'Bronze Floripa Estética Ltda', trade: 'Bronze Floripa', segment: 'retail', city: 'Florianópolis', uf: 'SC', cep: '88.020-400', street: 'Av. Mauro Ramos, 920', terms: 'entrada5x', status: 'active', priceList: 'studio', tag: 'studio' },
  { key: 'pele-dourada', legal: 'Studio Pele Dourada Ltda', trade: 'Pele Dourada', segment: 'retail', city: 'Blumenau', uf: 'SC', cep: '89.012-000', street: 'Rua XV de Novembro, 1400', terms: 'tresx', status: 'active', priceList: 'studio', tag: 'studio' },
  { key: 'bronze-caxias', legal: 'Bronze Caxias Centro de Beleza Ltda', trade: 'Bronze Caxias', segment: 'retail', city: 'Caxias do Sul', uf: 'RS', cep: '95.020-000', street: 'Rua Sinimbu, 670', terms: 'sinal50', status: 'active', priceList: 'studio', tag: 'studio' },
  { key: 'sol-sul', legal: 'Studio Sol do Sul Ltda', trade: 'Sol do Sul', segment: 'retail', city: 'Porto Alegre', uf: 'RS', cep: '90.410-000', street: 'Av. Azenha, 1180', terms: 'avista30', status: 'active', priceList: 'studio', tag: 'studio' },
  { key: 'bronze-pelotas', legal: 'Bronze Pelotas Estética Ltda', trade: 'Bronze Pelotas', segment: 'retail', city: 'Pelotas', uf: 'RS', cep: '96.010-000', street: 'Rua Andrade Neves, 540', terms: 'avista30', status: 'active', priceList: 'studio', tag: 'studio' },
  { key: 'bronze-beleza', legal: 'Studio Bronze & Beleza Ltda', trade: 'Bronze & Beleza', segment: 'retail', city: 'Campo Grande', uf: 'MS', cep: '79.002-000', street: 'Rua 14 de Julho, 890', terms: 'avista30', status: 'active', priceList: 'studio', tag: 'studio' },
  { key: 'bronze-dourados', legal: 'Bronze Dourados Estética Ltda', trade: 'Bronze Dourados', segment: 'retail', city: 'Dourados', uf: 'MS', cep: '79.800-000', street: 'Av. Marcelino Pires, 2200', terms: 'avista15', status: 'active', priceList: 'studio', tag: 'studio' },
  { key: 'sol-interior', legal: 'Studio Sol Interior Ltda', trade: 'Sol Interior', segment: 'retail', city: 'Ribeirão Preto', uf: 'SP', cep: '14.010-000', street: 'Rua São José, 410', terms: 'entrada4x', status: 'active', priceList: 'studio', tag: 'studio' },
  { key: 'bella-pele', legal: 'Clínica Bella Pele Ltda', trade: 'Bella Pele', segment: 'services', city: 'São Paulo', uf: 'SP', cep: '01.420-000', street: 'Rua Haddock Lobo, 760', terms: 'entrada4x', status: 'active', priceList: 'studio', tag: 'clinic' },
  { key: 'lumiere', legal: 'Clínica Estética Lumière Ltda', trade: 'Lumière', segment: 'services', city: 'Campinas', uf: 'SP', cep: '13.020-000', street: 'Av. Barão de Itapura, 1550', terms: 'entrada5x', status: 'active', priceList: 'studio', tag: 'clinic' },
  { key: 'renove', legal: 'Clínica Renove Beleza Ltda', trade: 'Renove Beleza', segment: 'services', city: 'Santos', uf: 'SP', cep: '11.020-000', street: 'Av. Ana Costa, 330', terms: 'entrada4x', status: 'active', priceList: 'studio', tag: 'clinic' },
  { key: 'derma-luz', legal: 'Clínica Derma Luz Ltda', trade: 'Derma Luz', segment: 'services', city: 'Belo Horizonte', uf: 'MG', cep: '30.120-000', street: 'Rua Bahia, 1420', terms: 'entrada5x', status: 'active', priceList: 'studio', tag: 'clinic' },
  { key: 'vitalle', legal: 'Clínica Estética Vitalle Ltda', trade: 'Vitalle', segment: 'services', city: 'Uberlândia', uf: 'MG', cep: '38.400-000', street: 'Av. Rondon Pacheco, 2180', terms: 'tresx', status: 'active', priceList: 'studio', tag: 'clinic' },
  { key: 'pele-saude', legal: 'Clínica Pele & Saúde Ltda', trade: 'Pele & Saúde', segment: 'services', city: 'Goiânia', uf: 'GO', cep: '74.020-000', street: 'Av. T-7, 980', terms: 'sinal50', status: 'active', priceList: 'studio', tag: 'clinic' },
  { key: 'beleza-integral', legal: 'Clínica Beleza Integral Ltda', trade: 'Beleza Integral', segment: 'services', city: 'Brasília', uf: 'DF', cep: '71.020-000', street: 'SQS 315 Bloco C', terms: 'avista30', status: 'active', priceList: 'studio', tag: 'clinic' },
  { key: 'estetica-aurora', legal: 'Clínica Estética Aurora Ltda', trade: 'Estética Aurora', segment: 'services', city: 'Salvador', uf: 'BA', cep: '41.900-000', street: 'Av. Tancredo Neves, 1150', terms: 'avista30', status: 'active', priceList: 'studio', tag: 'clinic' },
  { key: 'derma-sol', legal: 'Clínica Derma Sol Ltda', trade: 'Derma Sol', segment: 'services', city: 'Recife', uf: 'PE', cep: '51.020-000', street: 'Rua Domingos Ferreira, 880', terms: 'entrada5x', status: 'active', priceList: 'studio', tag: 'clinic' },
  { key: 'tropical-bronze', legal: 'Distribuidora Tropical Bronze Ltda', trade: 'Tropical Bronze', segment: 'wholesale', city: 'São José do Rio Preto', uf: 'SP', cep: '15.010-000', street: 'Av. Alberto Andaló, 3300', terms: 'sinal50', status: 'active', priceList: 'revenda', tag: 'reseller' },
  { key: 'sul-equip', legal: 'Revenda Sul Equipamentos Ltda', trade: 'Sul Equipamentos', segment: 'wholesale', city: 'Novo Hamburgo', uf: 'RS', cep: '93.510-000', street: 'Av. Nações Unidas, 2450', terms: 'sinal50', status: 'active', priceList: 'revenda', tag: 'reseller' },
  { key: 'belo-bronze', legal: 'Comercial Belo Bronze Ltda', trade: 'Belo Bronze', segment: 'wholesale', city: 'Contagem', uf: 'MG', cep: '32.010-000', street: 'Av. João César de Oliveira, 2600', terms: 'sinal50', status: 'active', priceList: 'revenda', tag: 'reseller' },
  { key: 'litoral-dist', legal: 'Importadora e Distribuidora Litoral Ltda', trade: 'Litoral Distribuidora', segment: 'distributor', city: 'Itajaí', uf: 'SC', cep: '88.301-000', street: 'Rua Blumenau, 1900', terms: 'entrada4x', status: 'active', priceList: 'revenda', tag: 'reseller' },
  { key: 'central-beauty', legal: 'Revenda Central Beauty Ltda', trade: 'Central Beauty', segment: 'wholesale', city: 'Anápolis', uf: 'GO', cep: '75.020-000', street: 'Av. Brasil, 1250', terms: 'sinal50', status: 'active', priceList: 'revenda', tag: 'reseller' },
  { key: 'bronze-manaus', legal: 'Studio Bronze Manaus Ltda', trade: 'Bronze Manaus', segment: 'retail', city: 'Manaus', uf: 'AM', cep: '69.020-000', street: 'Av. Eduardo Ribeiro, 620', terms: 'entrada4x', status: 'active', priceList: 'studio', tag: 'studio' },
  { key: 'sol-mar', legal: 'Studio Sol & Mar Ltda', trade: 'Sol & Mar', segment: 'retail', city: 'Vitória', uf: 'ES', cep: '29.010-000', street: 'Rua Sete de Setembro, 340', terms: 'entrada5x', status: 'active', priceList: 'studio', tag: 'studio' },
];

const firstNames = ['Ana', 'Bruno', 'Carla', 'Daniel', 'Eduarda', 'Felipe', 'Gabriela', 'Henrique', 'Isabela', 'João', 'Karina', 'Lucas', 'Mariana', 'Nelson', 'Olívia', 'Pedro', 'Queila', 'Rafael', 'Sofia', 'Thiago', 'Ursula', 'Vitor', 'Wagner', 'Yara', 'Zélia', 'Amanda', 'Caio', 'Débora', 'Emerson', 'Fernanda', 'Gustavo', 'Helena', 'Igor', 'Juliana', 'Kleber', 'Larissa', 'Marcelo', 'Natália', 'Otávio', 'Patrícia', 'Rodrigo', 'Simone', 'Tânia', 'Ubiratã', 'Vanessa', 'Wesley', 'Xênia', 'Alex', 'Bianca', 'César', 'Denise', 'Elias', 'Flávia', 'Gilberto', 'Heloísa', 'Ivan', 'Jéssica', 'Leandro', 'Michele', 'Renato'];
const lastNames = ['Almeida', 'Barbosa', 'Cardoso', 'Duarte', 'Esteves', 'Ferreira', 'Gomes', 'Hoffmann', 'Ibrahim', 'Jesus', 'Klein', 'Lima', 'Mendes', 'Nogueira', 'Oliveira', 'Pereira', 'Quirino', 'Ribeiro', 'Santos', 'Teixeira', 'Ulrich', 'Vieira', 'Weber', 'Xavier', 'Yamamoto', 'Zanetti', 'Andrade', 'Bittencourt', 'Castro', 'Dias', 'Farias', 'Gonçalves', 'Horta', 'Iglesias', 'Jorge', 'Kuhn', 'Lopes', 'Machado', 'Neves', 'Ortiz', 'Prado', 'Rezende', 'Silveira', 'Trindade', 'Uchoa', 'Vargas', 'Wendt', 'Xisto', 'Yoshida', 'Zanella', 'Aguiar', 'Bastos', 'Cunha', 'Domingues', 'Espíndola', 'Furtado', 'Guerra', 'Hirsch', 'Inácio', 'Juarez'];
const contactRoles = ['Proprietária', 'Proprietário', 'Financeiro', 'Gerente', 'Comprador', 'Sócia', 'Sócio', 'Administrativo'];

export const contacts = accounts.flatMap((a, i) => {
  const base = i * 2;
  return [0, 1].map((j) => {
    const name = `${firstNames[(base + j) % firstNames.length]} ${lastNames[(base + j * 3) % lastNames.length]}`;
    const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '.');
    return {
      key: `${a.key}-${j}`,
      fullName: name,
      email: `${slug}@example.com`,
      phone: `(${11 + ((i * 7 + j * 3) % 78)}) 9${(1000 + ((i * 53 + j * 17) % 8999))}-${(1000 + ((i * 97 + j * 41) % 8999))}`,
      jobTitle: j === 0 ? contactRoles[i % contactRoles.length] : contactRoles[(i + 3) % contactRoles.length],
      role: j === 0 ? 'buyer' : 'finance',
      primary: j === 0,
      account: a.key,
      instagram: j === 0 ? `@${a.trade.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '')}` : null,
    };
  });
});

export const leads = [
  { key: 'lead-1', company: 'Studio Horizonte Bronze', contact: 'Camila Prado', role: 'Proprietária', email: 'camila.prado@example.com', phone: '(44) 99120-4488', source: 'web', status: 'new', interest: 'Duas cabines horizontais para nova unidade em Umuarama', value: 4980000, score: 62, next: 'Ligar para confirmar metragem do imóvel', created: -4 },
  { key: 'lead-2', company: 'Clínica Vitta Estética', contact: 'Rogério Salles', role: 'Sócio', email: 'rogerio.salles@example.com', phone: '(62) 99331-2201', source: 'referral', status: 'contacted', interest: 'Unidade facial e visita técnica mensal', value: 1380000, score: 58, next: 'Enviar tabela de manutenção', created: -9 },
  { key: 'lead-3', company: 'Bronze Aracaju Centro', contact: 'Lívia Fontes', role: 'Gerente', email: 'livia.fontes@example.com', phone: '(79) 99880-1144', source: 'visit', status: 'qualified', interest: 'Troca de três cabines antigas por Helio Eco', value: 5970000, score: 77, next: 'Agendar demonstração na fábrica', created: -14 },
  { key: 'lead-4', company: 'Distribuidora Norte Beleza', contact: 'André Matos', role: 'Comprador', email: 'andre.matos@example.com', phone: '(92) 99444-7010', source: 'trade_show', status: 'qualified', interest: 'Linha completa para revenda no Amazonas', value: 12800000, score: 81, next: 'Revisar contrato de revenda', created: -20 },
  { key: 'lead-5', company: 'Studio Luz do Vale', contact: 'Michele Zanetti', role: 'Proprietária', email: 'michele.zanetti@example.com', phone: '(51) 99210-6677', source: 'inbox', status: 'new', interest: 'Reposição de lâmpadas e acrílico', value: 890000, score: 45, next: 'Confirmar modelo da cabine', created: -2 },
  { key: 'lead-6', company: 'Clínica Estética Sereno', contact: 'Paulo Henrique', role: 'Administrativo', email: 'paulo.henrique@example.com', phone: '(85) 99771-3320', source: 'web', status: 'discarded', interest: 'Pediu apenas orçamento de sanitizante', value: 180000, score: 22, next: 'Retomar no próximo semestre', created: -33 },
  { key: 'lead-7', company: 'Revenda Litoral Sol', contact: 'Fernanda Klein', role: 'Sócia', email: 'fernanda.klein@example.com', phone: '(48) 99660-8899', source: 'referral', status: 'contacted', interest: 'Quatro cabines verticais para Santa Catarina', value: 15560000, score: 70, next: 'Enviar proposta de exclusividade regional', created: -7 },
  { key: 'lead-8', company: 'Studio Bronze & Vida', contact: 'Tiago Moura', role: 'Proprietário', email: 'tiago.moura@example.com', phone: '(31) 99552-7744', source: 'web', status: 'new', interest: 'Cabine vertical para unidade de Betim', value: 3290000, score: 51, next: 'Qualificar volume de atendimentos', created: -1 },
];

// Commercial activities: done ones carry a done offset, due ones stay open.
export const activities = [
  { key: 'act-1', account: 'sol-nascente', contact: 0, kind: 'call', subject: 'Retorno sobre proposta dos dois Helio 2400', notes: 'Cliente pediu revisão do frete para Foz.', due: -2, done: -2 },
  { key: 'act-2', account: 'bronze-cia', contact: 1, kind: 'visit', subject: 'Visita técnica para medir acesso da cabine', notes: 'Porta de 78 cm; avaliar desmontagem do casco.', due: -1, done: null },
  { key: 'act-3', account: 'lumiere', contact: 0, kind: 'email', subject: 'Enviar contrato de manutenção preventiva', notes: null, due: 1, done: null },
  { key: 'act-4', account: 'derma-luz', contact: 1, kind: 'call', subject: 'Confirmar down payment da compra', notes: null, due: 2, done: null },
  { key: 'act-5', account: 'tropical-bronze', contact: 0, kind: 'visit', subject: 'Apresentar linha Eco ao time de compras', notes: 'Levar amostra de acrílico e catálogo.', due: 4, done: null },
  { key: 'act-6', account: 'vitalle', contact: 0, kind: 'call', subject: 'Checar estoque de kits faciais', notes: null, due: -5, done: null },
  { key: 'act-7', account: 'bronze-floripa', contact: 1, kind: 'email', subject: 'Reenviar boleto da segunda parcela', notes: null, due: -3, done: -3 },
  { key: 'act-8', account: 'renove', contact: 0, kind: 'task', subject: 'Preparar laudo de instalação elétrica', notes: 'Solicitar ART ao eletricista.', due: 3, done: null },
  { key: 'act-9', account: 'sol-sul', contact: 0, kind: 'visit', subject: 'Manutenção preventiva trimestral', notes: 'Troca de 24 lâmpadas e limpeza de acrílico.', due: 0, done: null },
  { key: 'act-10', account: 'belo-bronze', contact: 1, kind: 'call', subject: 'Alinhar pedido de reposição de outubro', notes: null, due: -7, done: -7 },
  { key: 'act-11', account: 'central-beauty', contact: 0, kind: 'note', subject: 'Cliente pediu prazo estendido para 90 dias', notes: 'Encaminhar ao financeiro.', due: 6, done: null },
  { key: 'act-12', account: 'sol-interior', contact: 1, kind: 'call', subject: 'Follow-up do orçamento de unidade facial', notes: null, due: 1, done: null },
  { key: 'act-13', account: 'bronze-manaus', contact: 0, kind: 'email', subject: 'Enviar checklist de instalação', notes: null, due: -4, done: -4 },
  { key: 'act-14', account: 'pele-saude', contact: 1, kind: 'visit', subject: 'Visita de pós-venda e ajuste de timer', notes: null, due: -2, done: null },
  { key: 'act-15', account: 'derma-sol', contact: 0, kind: 'task', subject: 'Montar proposta de contrato anual de peças', notes: null, due: 5, done: null },

  // Technical service visits: some done, some due soon, a few overdue.
  { key: 'vt-1', account: 'sol-nascente', contact: 0, kind: 'visit', subject: 'Visita técnica · troca de lâmpadas do Helio 2600', notes: '24 lâmpadas trocadas e timer recalibrado.', due: -12, done: -12 },
  { key: 'vt-2', account: 'bella-pele', contact: 0, kind: 'visit', subject: 'Visita técnica · alinhamento das unidades faciais', notes: null, due: -6, done: -6 },
  { key: 'vt-3', account: 'derma-luz', contact: 0, kind: 'visit', subject: 'Visita técnica · limpeza de acrílicos', notes: null, due: -20, done: -20 },
  { key: 'vt-4', account: 'bronze-cia', contact: 0, kind: 'visit', subject: 'Visita técnica · ventilador ruidoso', notes: 'Cliente relata ruído no ventilador axial.', due: -2, done: null },
  { key: 'vt-5', account: 'lumiere', contact: 0, kind: 'visit', subject: 'Visita técnica · revisão preventiva trimestral', notes: null, due: 2, done: null },
  { key: 'vt-6', account: 'bronze-floripa', contact: 0, kind: 'visit', subject: 'Visita técnica · ajuste de porta e dobradiças', notes: null, due: -30, done: -30 },
  { key: 'vt-7', account: 'pele-saude', contact: 0, kind: 'visit', subject: 'Visita técnica · balastro sem acionamento', notes: 'Unidade facial 900 parou de acender.', due: -1, done: null },
  { key: 'vt-8', account: 'vitalle', contact: 0, kind: 'visit', subject: 'Visita técnica · instalação de kit facial', notes: null, due: 4, done: null },
  { key: 'vt-9', account: 'sol-sul', contact: 0, kind: 'visit', subject: 'Visita técnica · medição de irradiância', notes: 'Laudo entregue ao cliente.', due: -8, done: -8 },
  { key: 'vt-10', account: 'derma-sol', contact: 0, kind: 'visit', subject: 'Visita técnica · troca de vedação EPDM', notes: null, due: 1, done: null },
  { key: 'vt-11', account: 'studio-verao', contact: 0, kind: 'visit', subject: 'Visita técnica · treinamento de operação', notes: null, due: -15, done: -15 },
  { key: 'vt-12', account: 'bronze-foz', contact: 0, kind: 'visit', subject: 'Visita técnica · acrílico trincado', notes: 'Avaliar troca em garantia.', due: -4, done: null },
  { key: 'vt-13', account: 'sol-interior', contact: 0, kind: 'visit', subject: 'Visita técnica · segunda cabine em obra', notes: null, due: 6, done: null },
  { key: 'vt-14', account: 'tropical-bronze', contact: 0, kind: 'visit', subject: 'Visita técnica · revisão do lote de revenda', notes: null, due: -25, done: -25 },
  { key: 'vt-15', account: 'sul-equip', contact: 0, kind: 'visit', subject: 'Visita técnica · calibração de timers', notes: null, due: 3, done: null },
  { key: 'vt-16', account: 'bronze-manaus', contact: 0, kind: 'visit', subject: 'Visita técnica · pós-instalação em Manaus', notes: null, due: -40, done: -40 },
  { key: 'vt-17', account: 'beleza-integral', contact: 0, kind: 'visit', subject: 'Visita técnica · reposição de lâmpadas faciais', notes: null, due: 8, done: null },

  // Commercial follow-ups across the base.
  { key: 'act-16', account: 'bronze-vida', contact: 0, kind: 'call', subject: 'Confirmar pagamento da segunda parcela · Bronze Vida', notes: null, due: 1, done: null },
  { key: 'act-17', account: 'raio-sol', contact: 0, kind: 'email', subject: 'Enviar orçamento de lâmpadas de reposição · Raio de Sol', notes: null, due: 3, done: null },
  { key: 'act-18', account: 'bronze-dourados', contact: 0, kind: 'call', subject: 'Confirmar recebimento das peças · Bronze Dourados', notes: null, due: -6, done: -6 },
  { key: 'act-19', account: 'sol-mar', contact: 0, kind: 'visit', subject: 'Apresentar cabine vertical · Sol & Mar', notes: 'Levar catálogo e tabela de estúdios.', due: 5, done: null },
  { key: 'act-20', account: 'belo-bronze', contact: 0, kind: 'call', subject: 'Revisar saldo em aberto · Belo Bronze', notes: null, due: 2, done: null },
  { key: 'act-21', account: 'bronze-caxias', contact: 0, kind: 'email', subject: 'Enviar tabela de manutenção · Bronze Caxias', notes: null, due: 4, done: null },
  { key: 'act-22', account: 'sol-nascente', contact: 1, kind: 'task', subject: 'Preparar renovação do contrato · Sol Nascente', notes: 'Contrato vence em oito dias.', due: 7, done: null },
  { key: 'act-23', account: 'derma-luz', contact: 1, kind: 'email', subject: 'Enviar laudo de instalação elétrica · Derma Luz', notes: null, due: -9, done: -9 },
  { key: 'act-24', account: 'lumiere', contact: 1, kind: 'call', subject: 'Alinhar visita de manutenção · Lumière', notes: null, due: 1, done: null },
  { key: 'act-25', account: 'tropical-bronze', contact: 1, kind: 'task', subject: 'Revisar acordo de revenda · Tropical Bronze', notes: null, due: 10, done: null },
  { key: 'act-26', account: 'sul-equip', contact: 1, kind: 'note', subject: 'Cliente pediu exclusividade em Novo Hamburgo', notes: 'Levar ao jurídico.', due: 12, done: null },
  { key: 'act-27', account: 'litoral-dist', contact: 0, kind: 'call', subject: 'Confirmar previsão do lote · Litoral Distribuidora', notes: null, due: 2, done: null },
  { key: 'act-28', account: 'central-beauty', contact: 0, kind: 'email', subject: 'Reenviar proposta de reposição · Central Beauty', notes: null, due: -3, done: -3 },
  { key: 'act-29', account: 'estetica-aurora', contact: 0, kind: 'visit', subject: 'Demonstração de unidade facial · Estética Aurora', notes: null, due: 6, done: null },
  { key: 'act-30', account: 'bronze-pelotas', contact: 0, kind: 'email', subject: 'Cobrar alvará para liberar entrega · Bronze Pelotas', notes: null, due: 8, done: null },
  { key: 'act-31', account: 'sol-interior', contact: 1, kind: 'call', subject: 'Follow-up da segunda unidade · Sol Interior', notes: null, due: -5, done: null },
  { key: 'act-32', account: 'bronze-beleza', contact: 0, kind: 'call', subject: 'Negociar prazo da fatura · Bronze & Beleza', notes: null, due: 3, done: null },
  { key: 'act-33', account: 'pele-dourada', contact: 0, kind: 'email', subject: 'Reenviar proposta vencida · Pele Dourada', notes: null, due: -10, done: -10 },
  { key: 'act-34', account: 'bronze-floripa', contact: 0, kind: 'call', subject: 'Confirmar entrega final · Bronze Floripa', notes: null, due: 1, done: null },
  { key: 'act-35', account: 'bella-pele', contact: 1, kind: 'task', subject: 'Agendar treinamento da equipe · Bella Pele', notes: null, due: 9, done: null },
  { key: 'act-36', account: 'studio-verao', contact: 1, kind: 'email', subject: 'Enviar certificado de garantia · Studio Verão', notes: null, due: 5, done: null },
  { key: 'act-37', account: 'bronze-manaus', contact: 0, kind: 'call', subject: 'Checar instalação em Manaus · Bronze Manaus', notes: null, due: 4, done: null },
  { key: 'act-38', account: 'bronze-cia', contact: 1, kind: 'task', subject: 'Abrir chamado de manutenção · Bronze & Cia', notes: 'Ventilador axial com ruído.', due: -7, done: null },
  { key: 'act-39', account: 'derma-sol', contact: 1, kind: 'email', subject: 'Enviar boleto da terceira parcela · Derma Sol', notes: null, due: 2, done: null },
  { key: 'act-40', account: 'vitalle', contact: 0, kind: 'visit', subject: 'Reunião de expansão · Vitalle', notes: null, due: 11, done: null },
  { key: 'act-41', account: 'sol-sul', contact: 1, kind: 'email', subject: 'Enviar kit de reposição · Sol do Sul', notes: null, due: 6, done: null },
  { key: 'act-42', account: 'sol-nascente', contact: 0, kind: 'call', subject: 'Retorno sobre irradiância · Sol Nascente', notes: null, due: -14, done: -14 },
  { key: 'act-43', account: 'sol-mar', contact: 0, kind: 'email', subject: 'Enviar condições de pagamento · Sol & Mar', notes: null, due: -2, done: -2 },
  { key: 'act-44', account: 'bronze-vida', contact: 1, kind: 'task', subject: 'Conferir notas do pedido · Bronze Vida', notes: null, due: 3, done: null },
  { key: 'act-45', account: 'raio-sol', contact: 0, kind: 'note', subject: 'Cliente vai reformar a segunda sala em janeiro', notes: null, due: 1, done: null },
  { key: 'act-46', account: 'pele-saude', contact: 0, kind: 'call', subject: 'Confirmar peça em garantia · Pele & Saúde', notes: null, due: -8, done: -8 },
  { key: 'act-47', account: 'beleza-integral', contact: 0, kind: 'call', subject: 'Cobrar fatura vencida · Beleza Integral', notes: null, due: 7, done: null },
  { key: 'act-48', account: 'derma-luz', contact: 0, kind: 'visit', subject: 'Reunião de renovação · Derma Luz', notes: null, due: 8, done: null },
  { key: 'act-49', account: 'bronze-foz', contact: 0, kind: 'email', subject: 'Enviar orçamento de acrílico · Bronze Foz', notes: null, due: -2, done: null },
  { key: 'act-50', account: 'belo-bronze', contact: 1, kind: 'task', subject: 'Revisar pedido de reposição · Belo Bronze', notes: null, due: 15, done: null },
  { key: 'act-51', account: 'sol-interior', contact: 0, kind: 'email', subject: 'Enviar planta da segunda unidade · Sol Interior', notes: null, due: 5, done: null },
  { key: 'act-52', account: 'litoral-dist', contact: 1, kind: 'visit', subject: 'Visita de relacionamento · Litoral Distribuidora', notes: null, due: 9, done: null },
  { key: 'act-53', account: 'tropical-bronze', contact: 0, kind: 'email', subject: 'Enviar tabela de revenda 2026 · Tropical Bronze', notes: null, due: 2, done: null },
  { key: 'act-54', account: 'bronze-pelotas', contact: 1, kind: 'call', subject: 'Confirmar data de entrega · Bronze Pelotas', notes: null, due: 3, done: null },
  { key: 'act-55', account: 'central-beauty', contact: 1, kind: 'visit', subject: 'Fechamento da reposição anual · Central Beauty', notes: null, due: -4, done: -4 },
];

// Open and lost deals. Won opportunities are derived from the equipment orders below so the
// opportunity value, quote total and order total can never drift apart.
const openOpportunities = [
  { key: 'opp-lead-1', title: 'Studio Horizonte · duas cabines horizontais', account: 'sol-interior', contact: 0, stage: 'lead', value: 4980000, close: 40, probability: 20, source: 'web' },
  { key: 'opp-lead-2', title: 'Clínica Vitta · unidade facial', account: 'estetica-aurora', contact: 0, stage: 'lead', value: 1380000, close: 35, probability: 25, source: 'referral' },
  { key: 'opp-qual-1', title: 'Bronze Aracaju · renovação de frota', account: 'bronze-pelotas', contact: 0, stage: 'qualified', value: 5970000, close: 28, probability: 40, source: 'visit' },
  { key: 'opp-qual-2', title: 'Revenda Litoral Sol · cabines verticais', account: 'litoral-dist', contact: 0, stage: 'qualified', value: 15560000, close: 45, probability: 45, source: 'referral' },
  { key: 'opp-prop-1', title: 'Sol Nascente · segunda unidade', account: 'sol-nascente', contact: 0, stage: 'proposal', value: 5980000, close: 18, probability: 60, source: 'visit' },
  { key: 'opp-prop-2', title: 'Central Beauty · reposição anual', account: 'central-beauty', contact: 1, stage: 'proposal', value: 3180000, close: 22, probability: 55, source: 'trade_show' },
  { key: 'opp-neg-1', title: 'Tropical Bronze · lote de quatro Helio 2000', account: 'tropical-bronze', contact: 0, stage: 'negotiation', value: 9960000, close: 12, probability: 75, source: 'visit' },
  { key: 'opp-neg-2', title: 'Derma Luz · três verticais com manutenção', account: 'derma-luz', contact: 1, stage: 'negotiation', value: 11670000, close: 9, probability: 80, source: 'web' },
  { key: 'opp-lead-3', title: 'Bronze Palmas · cabine vertical e kit de lâmpadas', account: 'sol-mar', contact: 0, stage: 'lead', value: 3680000, close: 50, probability: 20, source: 'web' },
  { key: 'opp-qual-3', title: 'Lumière · segunda unidade facial', account: 'lumiere', contact: 0, stage: 'qualified', value: 2580000, close: 30, probability: 40, source: 'referral' },
  { key: 'opp-prop-3', title: 'Belo Bronze · reposição de acrílicos', account: 'belo-bronze', contact: 0, stage: 'proposal', value: 4190000, close: 16, probability: 55, source: 'trade_show' },
  { key: 'opp-neg-3', title: 'Bronze Vida · cabine horizontal Helio 2600', account: 'bronze-vida', contact: 0, stage: 'negotiation', value: 3490000, close: 6, probability: 70, source: 'visit' },
  { key: 'opp-lost-3', title: 'Raio de Sol · duas cabines Eco', account: 'raio-sol', contact: 0, stage: 'lost', value: 3980000, close: -40, probability: 0, source: 'web', lost: 'Escolheu financiamento de outro fabricante.' },
  { key: 'opp-lost-4', title: 'Beleza Integral · três unidades faciais', account: 'beleza-integral', contact: 0, stage: 'lost', value: 2970000, close: -75, probability: 0, source: 'referral', lost: 'Projeto adiado para o próximo ano.' },
  { key: 'opp-lost-5', title: 'Bronze Caxias · cabine vertical', account: 'bronze-caxias', contact: 0, stage: 'lost', value: 3290000, close: -110, probability: 0, source: 'visit', lost: 'Preço acima do orçamento do cliente.' },
  { key: 'opp-lost-1', title: 'Clínica Sereno · unidade facial', account: 'derma-sol', contact: 0, stage: 'lost', value: 1290000, close: -12, probability: 0, source: 'web', lost: 'Optou por equipamento importado com prazo menor.' },
  { key: 'opp-lost-2', title: 'Pele Dourada · cabine vertical', account: 'pele-dourada', contact: 0, stage: 'lost', value: 3290000, close: -22, probability: 0, source: 'visit', lost: 'Concorrente local ofereceu instalação gratuita.' },
];

// Open, expired and declined quotes. Accepted quotes are derived from the orders below.
const openQuotes = [
  { key: 'quote-draft', account: 'sol-interior', contact: 0, opportunity: 'opp-lead-1', status: 'draft', validDays: 12, notes: 'Aguardando definição do endereço de entrega.', lines: [['HLF-HZ-2000', 2, 0], ['KIT-LAMP-HZ', 2, 0]] },
  { key: 'quote-draft-2', account: 'vitalle', contact: 1, opportunity: 'opp-qual-1', status: 'draft', validDays: 15, notes: 'Revisão interna antes de enviar ao cliente.', lines: [['HLF-FC-1200', 2, 100], ['SVC-INSTALL-01', 2, 0]] },
  { key: 'quote-sent', account: 'central-beauty', contact: 1, opportunity: 'opp-prop-2', status: 'sent', validDays: 10, notes: 'Revisão de reposição anual.', lines: [['KIT-LAMP-HZ', 24, 500], ['KIT-FACIAL', 12, 500], ['SAN-CLN-01', 48, 500]] },
  { key: 'quote-sent-2', account: 'sol-nascente', contact: 0, opportunity: 'opp-prop-1', status: 'sent', validDays: 9, notes: 'Segunda unidade em obras; aguardando aprovação do sócio.', lines: [['HLF-HZ-2400', 2, 500], ['SVC-INSTALL-01', 2, 500]] },
  { key: 'quote-expired', account: 'pele-dourada', contact: 0, opportunity: 'opp-lost-2', status: 'sent', validDays: -5, notes: 'Proposta vencida sem retorno.', lines: [['HLF-VT-180', 1, 0], ['SVC-INSTALL-01', 1, 0]] },
  { key: 'quote-declined', account: 'renove', contact: 0, status: 'declined', validDays: 15, notes: 'Cliente recusou pelo prazo de entrega.', lines: [['HLF-FC-1200', 3, 0], ['SVC-VISIT-01', 3, 0]] },
  { key: 'quote-negotiation', account: 'tropical-bronze', contact: 0, opportunity: 'opp-neg-1', status: 'sent', validDays: 8, notes: 'Aguardando aprovação do comitê.', lines: [['HLF-HZ-2000', 4, 700], ['ACR-SPR-2000', 4, 700]] },
];

// Campaigns cover the whole funnel: active, overdue, due soon and early stages.
export const campaigns = [
  { key: 'camp-1', title: 'Verão Bronze 2026 · captação de estúdios', stage: 'no_ar', due: 12, amount: 4800000, channel: 'instagram', start: -180, end: 12, spent: 3120000, leads: 86, progress: 65 },
  { key: 'camp-2', title: 'Google Ads · cabines horizontais', stage: 'no_ar', due: 25, amount: 3600000, channel: 'google', start: -180, end: 25, spent: 2410000, leads: 54, progress: 60 },
  { key: 'camp-3', title: 'Newsletter técnica · lâmpadas UV', stage: 'producao', due: -2, amount: 480000, channel: 'email', start: -180, end: -2, spent: 185000, leads: 19, progress: 80 },
  { key: 'camp-4', title: 'Beauty Fair 2026 · stand e demonstração', stage: 'aprovacao', due: 1, amount: 7200000, channel: 'feira', start: 5, end: 9, spent: 0, leads: 0, progress: 40 },
  { key: 'camp-5', title: 'Remarketing · orçamentos parados', stage: 'briefing', due: 20, amount: 950000, channel: 'google', start: 10, end: 40, spent: 0, leads: 0, progress: 10 },
  { key: 'camp-6', title: 'Programa de revendas 2026', stage: 'ideia', due: 45, amount: 1500000, channel: 'whatsapp', start: 30, end: 90, spent: 0, leads: 0, progress: 0 },
];

// Daily channel result for the six-month window. One channel per day keeps the history
// readable and the CLI volume sane; spend/leads vary with weekday and campaign.
export function channelDays(today) {
  const channels = ['instagram', 'google', 'email'];
  const campaign = { instagram: 'camp-1', google: 'camp-2', email: 'camp-3' };
  const out = [];
  const mod = (a, b) => ((a % b) + b) % b;
  // Seasonality by calendar month (Jan..Dec): tanning demand peaks before and during summer.
  const season = [1.25, 1.0, 0.85, 0.75, 0.7, 0.7, 0.8, 0.95, 1.1, 1.3, 1.5, 1.45];
  for (let d = -364; d <= 0; d++) {
    const iso = new Date(Date.parse(today) + d * 86400000).toISOString().slice(0, 10);
    const stamp = Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86400000); // stable per calendar day
    const weekday = new Date(`${iso}T00:00:00Z`).getUTCDay();
    const f = season[Number(iso.slice(5, 7)) - 1];
    for (const channel of channels) {
      const base = channel === 'instagram' ? 9000 : channel === 'google' ? 11000 : 1500;
      const salt = channel === 'google' ? 311 : channel === 'email' ? 97 : 173;
      if (channel === 'email' && weekday !== 2 && weekday !== 4) continue; // newsletters go out Tue/Thu
      const spend = Math.round((base + mod(stamp * 977 + salt, 2600)) * f * (weekday === 0 || weekday === 6 ? 1.15 : 1));
      const impressions = Math.round((700 + mod(stamp * 613 + salt, 900)) * f * (channel === 'email' ? 4 : 1));
      const clicks = Math.max(6, Math.round(impressions * (channel === 'email' ? 0.035 : 0.048)));
      const leads = Math.max(1, Math.round(clicks * (channel === 'email' ? 0.1 : 0.09)));
      const orders = leads >= 5 && mod(stamp, 3) === 0 ? 1 : 0;
      out.push({ day: d, channel, campaign: campaign[channel], spend_minor: spend, impressions, clicks, leads, orders });
    }
  }
  return out;
}

export const staff = [
  { name: 'Cláudia Serrano', role: 'Diretora-geral', dept: 'Diretoria', status: 'active', hired: -2100, email: 'claudia.serrano@example.com' },
  { name: 'Marcos Valério', role: 'Gerente comercial', dept: 'Comercial', status: 'active', hired: -1450, email: 'marcos.valerio@example.com' },
  { name: 'Bianca Tavares', role: 'Executiva de contas', dept: 'Comercial', status: 'active', hired: -620, email: 'bianca.tavares@example.com' },
  { name: 'Rafael Nunes', role: 'Analista de marketing', dept: 'Marketing', status: 'active', hired: -860, email: 'rafael.nunes@example.com' },
  { name: 'Fernanda Lopes', role: 'Coordenadora financeira', dept: 'Financeiro', status: 'active', hired: -1180, email: 'fernanda.lopes@example.com' },
  { name: 'Otávio Pires', role: 'Comprador', dept: 'Compras', status: 'active', hired: -940, email: 'otavio.pires@example.com' },
  { name: 'Simone Duarte', role: 'Supervisora de almoxarifado', dept: 'Logística', status: 'active', hired: -1320, email: 'simone.duarte@example.com' },
  { name: 'Jeferson Rocha', role: 'Montador sênior', dept: 'Produção', status: 'active', hired: -1050, email: 'jeferson.rocha@example.com' },
  { name: 'Aline Barreto', role: 'Montadora', dept: 'Produção', status: 'active', hired: -480, email: 'aline.barreto@example.com' },
  { name: 'Rogério Teles', role: 'Auxiliar de produção', dept: 'Produção', status: 'active', hired: -260, email: 'rogerio.teles@example.com' },
  { name: 'Patrícia Gomide', role: 'Conferente de expedição', dept: 'Expedição', status: 'active', hired: -710, email: 'patricia.gomide@example.com' },
  { name: 'Wagner Farias', role: 'Motorista', dept: 'Expedição', status: 'active', hired: -1580, email: 'wagner.farias@example.com' },
  { name: 'Dênis Moura', role: 'Técnico de campo', dept: 'Serviços', status: 'active', hired: -900, email: 'denis.moura@example.com' },
  { name: 'Eduardo Prata', role: 'Técnico de campo', dept: 'Serviços', status: 'active', hired: -540, email: 'eduardo.prata@example.com' },
  { name: 'Helena Castro', role: 'Assistente administrativo', dept: 'Administrativo', status: 'active', hired: -330, email: 'helena.castro@example.com' },
];

export const timeOff = [
  { person: 'Jeferson Rocha', kind: 'vacation', start: 18, end: 32, status: 'approved' },
  { person: 'Aline Barreto', kind: 'vacation', start: 26, end: 36, status: 'approved' },
  { person: 'Dênis Moura', kind: 'vacation', start: -4, end: 10, status: 'approved' },
  { person: 'Fernanda Lopes', kind: 'vacation', start: 40, end: 52, status: 'requested' },
  { person: 'Eduardo Prata', kind: 'sick', start: -1, end: 2, status: 'approved' },
  { person: 'Rafael Nunes', kind: 'vacation', start: 70, end: 82, status: 'requested' },
];

export const candidates = [
  { key: 'cand-1', name: 'Leandro Furtado', job: 'Montador de cabines', stage: 'triagem', due: -3, salary: 3100, flag: 'high', source: 'site', sourceLabel: 'Site' },
  { key: 'cand-2', name: 'Priscila Andrade', job: 'Analista financeiro', stage: 'entrevista', due: 1, salary: 4800, flag: 'normal', source: 'linkedin', sourceLabel: 'LinkedIn' },
  { key: 'cand-3', name: 'Douglas Peixoto', job: 'Técnico de campo', stage: 'teste', due: 8, salary: 3600, flag: 'normal', source: 'referral', sourceLabel: 'Indicação' },
  { key: 'cand-4', name: 'Marina Sales', job: 'Assistente de marketing', stage: 'contratado', due: -12, salary: 3200, flag: 'normal', source: 'site', sourceLabel: 'Site' },
];

export const contracts = [
  { key: 'ctr-maint-1', title: 'Manutenção preventiva · Sol Nascente', counterparty: 'Estúdio Sol Nascente Bronzeamento Ltda', kind: 'service', stage: 'vigente', due: -8, amount: 1800000, start: -200, end: 22, renew: true, notice: 30, risk: 'high', account: 'sol-nascente' },
  { key: 'ctr-maint-2', title: 'Manutenção preventiva · Bella Pele', counterparty: 'Clínica Bella Pele Ltda', kind: 'service', stage: 'vigente', due: 2, amount: 2400000, start: -180, end: 2, renew: true, notice: 30, risk: 'medium', account: 'bella-pele' },
  { key: 'ctr-maint-3', title: 'Manutenção preventiva · Derma Luz', counterparty: 'Clínica Derma Luz Ltda', kind: 'service', stage: 'vigente', due: 45, amount: 3600000, start: -150, end: 45, renew: true, notice: 45, risk: 'low', account: 'derma-luz' },
  { key: 'ctr-maint-4', title: 'Manutenção preventiva · Bronze & Cia', counterparty: 'Bronze & Cia Estética Ltda', kind: 'service', stage: 'vigente', due: 90, amount: 1200000, start: -120, end: 90, renew: false, notice: 30, risk: 'low', account: 'bronze-cia' },
  { key: 'ctr-supply-lumex', title: 'Fornecimento de lâmpadas UV', counterparty: 'Luvent Lâmpadas Especiais Ltda', kind: 'supply', stage: 'vigente', due: 120, amount: 48000000, start: -240, end: 120, renew: true, notice: 60, risk: 'high', supplier: 'lumex' },
  { key: 'ctr-supply-acrilar', title: 'Fornecimento de acrílicos', counterparty: 'Acriform Acrílicos Técnicos Ltda', kind: 'supply', stage: 'vigente', due: 160, amount: 22000000, start: -200, end: 160, renew: false, notice: 45, risk: 'medium', supplier: 'acrilar' },
  { key: 'ctr-reseller-tropical', title: 'Acordo de revenda · Tropical Bronze', counterparty: 'Distribuidora Tropical Bronze Ltda', kind: 'other', stage: 'vigente', due: 75, amount: 0, start: -110, end: 75, renew: true, notice: 30, risk: 'medium', account: 'tropical-bronze' },
  { key: 'ctr-reseller-sul', title: 'Acordo de revenda · Sul Equipamentos', counterparty: 'Revenda Sul Equipamentos Ltda', kind: 'other', stage: 'assinatura', due: 6, amount: 0, start: 15, end: 380, renew: false, notice: 0, risk: 'low', account: 'sul-equip' },
  { key: 'ctr-nda-litoral', title: 'NDA · projeto de expansão Litoral', counterparty: 'Importadora e Distribuidora Litoral Ltda', kind: 'nda', stage: 'vigente', due: 200, amount: 0, start: -60, end: 200, renew: false, notice: 0, risk: 'low', account: 'litoral-dist' },
  { key: 'ctr-lease-fork', title: 'Locação de empilhadeiras', counterparty: 'Lift Rental Equipamentos Ltda', kind: 'lease', stage: 'vigente', due: 58, amount: 1300000, start: -307, end: 58, renew: true, notice: 30, risk: 'low' },
  { key: 'ctr-revisao-ferro', title: 'Fornecimento de estruturas metálicas', counterparty: 'Metalúrgica Serra Verde Ltda', kind: 'supply', stage: 'revisao', due: 20, amount: 31000000, start: null, end: null, renew: false, notice: 0, risk: 'medium', supplier: 'ferronorte' },
  { key: 'ctr-encerrado-sul', title: 'Locação antiga · veículo de serviço', counterparty: 'Frota Sul Locadora Ltda', kind: 'lease', stage: 'encerrado', due: -20, amount: 5400000, start: -385, end: -20, renew: false, notice: 0, risk: 'low' },
];

export const matters = [
  { number: 'HF-2026-001', title: 'Ação trabalhista · ex-montador', court: '3ª Vara do Trabalho de Curitiba', status: 'hearing', hearing: 6, exposure: 8500000 },
  { number: 'HF-2026-002', title: 'Cobrança · revenda inadimplente', court: '2ª Vara Cível de Contagem', status: 'ongoing', hearing: 40, exposure: 26800000 },
];

export const obligations = [
  { title: 'Enviar aviso de não renovação · Sol Nascente', due: -8, contract: 'ctr-maint-1' },
  { title: 'Renovar certidão negativa federal', due: 3, contract: null },
  { title: 'Protocolar defesa · ação trabalhista', due: 4, matter: 'HF-2026-001' },
  { title: 'Revisar cláusula de exclusividade · Litoral', due: 10, contract: 'ctr-nda-litoral' },
  { title: 'Assinar aditivo · Sul Equipamentos', due: 6, contract: 'ctr-reseller-sul' },
  { title: 'Atualizar procuração do despachante', due: -3, contract: null },
];

// Orders. `prod`/`ship` describe the state to build; `pay` picks which installments to settle.
const baseOrders = [
  { n: 1, account: 'bella-pele', promised: 45, term: 'entrada4x', lines: [['HLF-HZ-2400', 1, 0], ['SVC-INSTALL-01', 1, 0]], status: 'draft', prod: 'none', ship: 'none', pay: 'none', note: 'Rascunho aguardando aprovação da clínica.' },
  { n: 2, account: 'raio-sol', promised: 20, term: 'tresx', lines: [['HLF-HZ-ECO', 1, 0]], status: 'cancelled', prod: 'none', ship: 'none', pay: 'none', note: 'Cliente desistiu após reforma do salão.' },
  { n: 3, account: 'bronze-caxias', promised: 15, term: 'sinal50', lines: [['KIT-LAMP-HZ', 10, 300], ['SAN-CLN-01', 20, 300]], status: 'cancelled', prod: 'none', ship: 'none', pay: 'none', note: 'Pedido duplicado; cliente pediu cancelamento.' },
  { n: 4, account: 'sol-nascente', promised: 34, quote: true, term: 'entrada5x', lines: [['HLF-HZ-2600', 2, 200], ['KIT-LAMP-HZ', 2, 0]], status: 'confirmed', gate: { production: 'first_installment', shipping: 'full' }, prod: 'planned', ship: 'prep', pay: 'none', shipDue: 4, note: 'Aguardando entrada de 30% para liberar produção.' },
  { n: 5, account: 'derma-luz', promised: 42, quote: true, term: 'entrada4x', lines: [['HLF-VT-220', 3, 100]], status: 'confirmed', gate: { production: 'full', shipping: 'full' }, prod: 'planned', ship: 'none', pay: 'none', note: 'Pedido grande; liberação somente com pagamento integral.' },
  { n: 6, account: 'estetica-aurora', promised: 10, quote: true, term: 'tresx', lines: [['HLF-FC-1200', 5, 0], ['SVC-VISIT-01', 5, 0]], status: 'confirmed', prod: 'planned', ship: 'prep', pay: 'first', shipDue: 2, note: 'Unidades faciais para nova ala da clínica.' },
  { n: 7, account: 'sul-equip', promised: 58, quote: true, term: 'sinal50', lines: [['HLF-HZ-2000', 4, 700], ['ACR-SPR-2000', 4, 700]], status: 'confirmed', gate: { production: 'first_installment', shipping: 'full' }, prod: 'released', ship: 'none', pay: 'first', note: 'Lote de revenda com desconto de tabela.' },
  { n: 8, account: 'bronze-pelotas', promised: 35, quote: true, term: 'avista30', lines: [['HLF-VT-180', 2, 0]], status: 'confirmed', prod: 'released', ship: 'none', pay: 'none', note: 'Cliente aguarda liberação do alvará.' },
  { n: 9, account: 'bronze-cia', promised: 5, quote: true, term: 'entrada4x', lines: [['HLF-HZ-2400', 1, 0], ['KIT-LAMP-HZ', 1, 0]], status: 'in_fulfillment', prod: 'started', ship: 'partial', pay: 'first', shipDue: -1, shipLine: 'KIT-LAMP-HZ', note: 'Kit já embarcado; cabine em montagem.' },
  { n: 10, account: 'lumiere', promised: 7, quote: true, term: 'tresx', lines: [['HLF-HZ-2000', 2, 100], ['ACR-SPR-2000', 2, 100]], status: 'in_fulfillment', prod: 'started', ship: 'partial', pay: 'first', shipDue: 6, shipLine: 'ACR-SPR-2000', note: 'Acrílicos de reposição enviados junto.' },
  { n: 11, account: 'bronze-foz', promised: 2, quote: true, term: 'entrada5x', lines: [['HLF-VT-180', 1, 0], ['KIT-LAMP-VT', 1, 0]], status: 'in_fulfillment', prod: 'started', ship: 'partial', pay: 'first', shipDue: 2, shipLine: 'KIT-LAMP-VT', note: 'Cabine vertical em produção; kit adiantado.' },
  { n: 12, account: 'pele-saude', promised: 12, quote: true, term: 'entrada5x', lines: [['HLF-FC-900', 4, 0], ['GOG-UV-01', 20, 0]], status: 'in_fulfillment', prod: 'started', ship: 'partial', pay: 'first', shipDue: 8, shipLine: 'GOG-UV-01', note: 'Óculos enviados para treinamento da equipe.' },
  { n: 13, account: 'bronze-vida', promised: -3, quote: true, term: 'entrada4x', lines: [['HLF-HZ-2600', 1, 0], ['KIT-LAMP-HZ', 1, 0]], status: 'shipped', prod: 'done', ship: 'full', pay: 'first', shipDue: -3, note: 'Expedido na semana passada; entrega atrasada pela transportadora.' },
  { n: 14, account: 'sol-interior', promised: -8, quote: true, term: 'tresx', lines: [['HLF-HZ-ECO', 2, 0], ['SVC-INSTALL-01', 1, 0]], status: 'shipped', prod: 'done', ship: 'full', pay: 'none', shipDue: -8, note: 'Cliente ainda não pagou a primeira parcela.' },
  { n: 15, account: 'belo-bronze', promised: -1, quote: true, term: 'sinal50', lines: [['HLF-VT-220', 3, 500], ['ACR-SPR-VT180', 3, 500]], status: 'shipped', prod: 'done', ship: 'full', pay: 'first', shipDue: -1, note: 'Em trânsito para Minas.' },
  { n: 16, account: 'sol-sul', promised: 2, quote: true, term: 'entrada4x', lines: [['HLF-FC-1200', 6, 0]], status: 'shipped', prod: 'done', ship: 'full', pay: 'first', shipDue: 2, note: 'Entrega prevista para esta semana.' },
  { n: 17, account: 'studio-verao', promised: -20, quote: true, term: 'entrada4x', lines: [['HLF-HZ-2400', 2, 0], ['KIT-LAMP-HZ', 2, 0]], status: 'delivered', prod: 'done', ship: 'delivered', pay: 'all', shipDue: -20, note: 'Instalado e treinado; pagamento concluído.' },
  { n: 18, account: 'vitalle', promised: -15, quote: true, term: 'tresx', lines: [['HLF-VT-180', 2, 0], ['SVC-VISIT-01', 2, 0]], status: 'delivered', prod: 'done', ship: 'delivered', pay: 'partial2', shipDue: -15, note: 'Duas parcelas pagas; saldo em aberto.' },
  { n: 19, account: 'derma-sol', promised: -30, quote: true, term: 'entrada5x', lines: [['HLF-FC-900', 8, 0], ['GOG-UV-01', 30, 0]], status: 'delivered', prod: 'done', ship: 'delivered', pay: 'partial2', shipDue: -30, note: 'Cliente com atraso na terceira parcela.' },
  { n: 20, account: 'tropical-bronze', promised: -10, quote: true, term: 'sinal50', lines: [['HLF-HZ-2000', 3, 700], ['ACR-SPR-2000', 3, 700]], status: 'delivered', prod: 'done', ship: 'delivered', pay: 'first', shipDue: -10, note: 'Sinal pago; saldo de entrega vence em breve.' },
  { n: 21, account: 'bronze-beleza', promised: -28, quote: true, term: 'avista30', lines: [['HLF-HZ-ECO', 1, 0], ['KIT-LAMP-HZ', 1, 0]], status: 'delivered', prod: 'done', ship: 'delivered', pay: 'none', shipDue: -28, note: 'Fatura em aberto, vencimento em poucos dias.' },
  { n: 22, account: 'bronze-floripa', promised: -90, quote: true, term: 'entrada5x', lines: [['HLF-HZ-2600', 2, 0], ['KIT-LAMP-HZ', 2, 0]], status: 'closed', prod: 'done', ship: 'delivered', pay: 'all', shipDue: -90, note: 'Pedido encerrado e pago.' },
  { n: 23, account: 'renove', promised: -120, quote: true, term: 'entrada4x', lines: [['HLF-VT-220', 2, 0], ['SVC-INSTALL-01', 2, 0]], status: 'closed', prod: 'done', ship: 'delivered', pay: 'all', shipDue: -120, note: 'Contrato de manutenção incluído.' },
  { n: 24, account: 'litoral-dist', promised: -75, quote: true, term: 'sinal50', lines: [['HLF-HZ-2000', 4, 700], ['ACR-SPR-2000', 4, 700]], status: 'closed', prod: 'done', ship: 'delivered', pay: 'all', shipDue: -75, note: 'Revenda recebeu o lote completo.' },
  { n: 25, account: 'pele-dourada', promised: -60, quote: true, term: 'tresx', lines: [['HLF-FC-1200', 3, 0]], status: 'closed', prod: 'done', ship: 'delivered', pay: 'all', shipDue: -60, note: 'Unidades faciais instaladas.' },
  { n: 26, account: 'sol-nascente', promised: -100, term: 'avista30', lines: [['KIT-LAMP-HZ', 20, 300], ['GOG-UV-01', 30, 300], ['SAN-CLN-01', 40, 300]], status: 'closed', prod: 'done', ship: 'delivered', pay: 'all', shipDue: -100, note: 'Reposição trimestral.' },
  { n: 27, account: 'bronze-cia', promised: -60, term: 'avista30', lines: [['KIT-LAMP-HZ', 12, 300], ['SAN-CLN-01', 24, 300]], status: 'closed', prod: 'done', ship: 'delivered', pay: 'all', shipDue: -60, note: 'Reposição mensal de consumíveis.' },
  { n: 28, account: 'sol-sul', promised: -35, term: 'avista30', lines: [['KIT-LAMP-VT', 8, 300], ['GOG-UV-01', 20, 300]], status: 'closed', prod: 'done', ship: 'delivered', pay: 'all', shipDue: -35, note: 'Reposição de lâmpadas verticais.' },
  { n: 29, account: 'beleza-integral', promised: -27, term: 'avista30', lines: [['KIT-FACIAL', 6, 300], ['SAN-CLN-01', 12, 300]], status: 'delivered', prod: 'done', ship: 'delivered', pay: 'none', shipDue: -27, note: 'Fatura vence nos próximos dias.' },
  { n: 30, account: 'raio-sol', promised: -45, term: 'avista30', lines: [['KIT-LAMP-HZ', 15, 300]], status: 'delivered', prod: 'done', ship: 'delivered', pay: 'none', shipDue: -45, note: 'Reposição em atraso.' },
  { n: 31, account: 'bronze-dourados', promised: -12, term: 'avista15', lines: [['KIT-LAMP-VT', 10, 300], ['FAN-REPL-01', 4, 300]], status: 'delivered', prod: 'done', ship: 'delivered', pay: 'none', shipDue: -12, note: 'Peças entregues; fatura a vencer.' },
  { n: 32, account: 'tropical-bronze', promised: -4, quote: true, term: 'sinal50', lines: [['HLF-HZ-ECO', 3, 700]], status: 'confirmed', prod: 'planned', ship: 'none', pay: 'none', note: 'Reposição de frota; prazo já venceu e produção não liberou.' },
  { n: 33, account: 'bronze-manaus', promised: 2, quote: true, term: 'entrada4x', lines: [['HLF-VT-180', 1, 0], ['KIT-LAMP-VT', 1, 0]], status: 'in_fulfillment', prod: 'started', ship: 'partial', pay: 'first', shipDue: 2, shipLine: 'KIT-LAMP-VT', note: 'Kit enviado; cabine em produção.' },
  { n: 34, account: 'central-beauty', promised: -18, quote: true, term: 'sinal50', lines: [['HLF-VT-220', 2, 500], ['ACR-SPR-VT180', 2, 500]], status: 'delivered', prod: 'done', ship: 'delivered', pay: 'first', shipDue: -18, note: 'Saldo de entrega em atraso.' },
  { n: 35, account: 'litoral-dist', promised: 25, quote: true, term: 'entrada4x', lines: [['HLF-FC-1200', 6, 500]], status: 'confirmed', prod: 'released', ship: 'none', pay: 'first', note: 'Reposição de frota da revenda para a temporada de verão.' },
];

const accountByKey = Object.fromEntries(accounts.map((a) => [a.key, a]));

// Twelve months of history before the six-month story above. Demand is seasonal: strongest before
// and during the summer, weakest in the autumn. Equipment orders come from won deals; the rest are
// consumable reorders. Two old equipment orders are still partly unpaid (aged receivables).
const historyMonths = [
  { c: -325, eq: 4, rep: 3 }, { c: -298, eq: 3, rep: 3 }, { c: -271, eq: 2, rep: 3 }, { c: -244, eq: 2, rep: 2 },
  { c: -217, eq: 1, rep: 2 }, { c: -190, eq: 1, rep: 2 }, { c: -163, eq: 2, rep: 2 }, { c: -136, eq: 3, rep: 3 },
];
const models = ['HLF-HZ-2000', 'HLF-VT-180', 'HLF-FC-1200', 'HLF-HZ-2400', 'HLF-HZ-ECO', 'HLF-VT-220', 'HLF-FC-900', 'HLF-HZ-2600'];
const accessory = { 'HLF-HZ-2000': 'KIT-LAMP-HZ', 'HLF-HZ-2400': 'KIT-LAMP-HZ', 'HLF-HZ-2600': 'KIT-LAMP-HZ', 'HLF-HZ-ECO': 'KIT-LAMP-HZ', 'HLF-VT-180': 'KIT-LAMP-VT', 'HLF-VT-220': 'KIT-LAMP-VT', 'HLF-FC-900': 'GOG-UV-01', 'HLF-FC-1200': 'KIT-FACIAL' };
const reorders = [
  [['KIT-LAMP-HZ', 8], ['SAN-CLN-01', 16]], [['KIT-LAMP-VT', 6], ['GOG-UV-01', 20]], [['KIT-FACIAL', 5], ['SAN-CLN-01', 12]],
  [['ACR-SPR-2000', 2], ['FAN-REPL-01', 4]], [['KIT-LAMP-HZ', 14], ['GOG-UV-01', 30]], [['ACR-SPR-VT180', 2], ['KIT-LAMP-VT', 4]],
];
let seq = baseOrders.length;
const historyOrders = [];
historyMonths.forEach((m, mi) => {
  for (let k = 0; k < m.eq + m.rep; k++) {
    const eq = k < m.eq;
    const i = seq++;
    const a = accounts[(i * 7 + 3) % accounts.length];
    const promised = m.c + ((k * 11 + mi * 5) % 24) - 12;
    const note = eq ? `Instalado e pago · ${a.trade}.` : `Reposição de consumíveis · ${a.trade}.`;
    if (eq) {
      const model = models[(i + mi) % models.length];
      const qty = a.segment === 'wholesale' || a.segment === 'distributor' ? 2 + (i % 3) : 1 + (i % 7 === 0 ? 1 : 0);
      const lines = [[model, qty, a.segment === 'retail' ? 0 : 500], [accessory[model], qty, 0]];
      if (i % 3 === 0) lines.push(['SVC-INSTALL-01', qty, 0]);
      // Orders 3 and 5 of the first two months stay partly unpaid (old, overdue instalments).
      const aged = (mi === 1 && k === 0) || (mi === 3 && k === 1);
      historyOrders.push({ n: i + 1, account: a.key, promised, quote: true, term: a.terms, lines, status: aged ? 'delivered' : 'closed', prod: 'done', ship: 'delivered', pay: aged ? 'partial2' : 'all', note: aged ? `${note} Saldo em aberto, cliente renegociando.` : note });
    } else {
      const lines = reorders[(i + mi) % reorders.length].map(([sku, q]) => [sku, q, 300]);
      historyOrders.push({ n: i + 1, account: a.key, promised, term: i % 2 ? 'avista30' : 'avista15', lines, status: 'closed', prod: 'done', ship: 'delivered', pay: 'all', note });
    }
  }
});
export const orders = [...baseOrders, ...historyOrders];

// Past orders consumed stock that the opening balances never held: add the consumed amount so
// today's balances stay the same story. Items that were already under minimum keep that gap.
const used = {};
for (const o of historyOrders) {
  for (const [sku, qty] of o.lines) {
    if (itemBySku[sku].category === 'Serviços') continue;
    const bom = boms[sku];
    if (!bom) { used[sku] = (used[sku] ?? 0) + qty; continue; }
    for (const [comp, per, scrap] of bom) used[comp] = (used[comp] ?? 0) + Math.ceil(qty * per * (1 + (scrap ?? 0) / 100));
  }
}
for (const [sku, qty] of Object.entries(used)) {
  const it = itemBySku[sku];
  if (it.stock < it.min) { it.min += qty; it.reorder += qty; }
  it.stock += qty;
}
const orderTotal = (o) => o.lines.reduce((sum, [sku, qty, disc]) => sum + Math.round(qty * itemBySku[sku].price * (1 - disc / 10000)), 0);

// The equipment orders marked `quote: true` were really sold the way a salesperson works:
// a won opportunity, a quote sent and accepted, and the order that accept_quote generated.
const quotedOrders = orders.filter((o) => o.quote);

export const opportunities = [
  ...openOpportunities,
  ...quotedOrders.map((o) => ({
    key: `opp-order-${o.n}`,
    title: `${accountByKey[o.account].trade} · ${itemBySku[o.lines[0][0]].name}`,
    account: o.account, contact: 0, stage: 'won', value: orderTotal(o),
    close: o.promised - 14, probability: 100,
    source: accountByKey[o.account].tag === 'reseller' ? 'trade_show' : 'visit',
  })),
];

export const quotes = [
  ...openQuotes,
  ...quotedOrders.map((o) => ({
    key: `order-${o.n}`, account: o.account, contact: 0, opportunity: `opp-order-${o.n}`,
    status: 'accepted', validDays: 15, order: o.n, term: o.term,
    notes: `Orçamento aceito · ${o.note}`, lines: o.lines,
  })),
];

// Monthly running costs for the last seven months, paid on time; the current month's later ones are still open.
const recurring = [
  { k: 'aluguel', supplier: 'Imobiliária Centro Sul Ltda', cat: 'Aluguel', amount: 1400000, dueDay: 5, doc: 'Aluguel' },
  { k: 'energia', supplier: 'Companhia de Energia do Paraná', cat: 'Utilidades', amount: 450000, dueDay: 12, doc: 'Energia' },
  { k: 'contab', supplier: 'Contabilidade Horizonte Ltda', cat: 'Serviços', amount: 420000, dueDay: 10, doc: 'Honorários' },
  { k: 'folha', supplier: 'Folha de pagamento e encargos', cat: 'Pessoal', amount: 4600000, dueDay: 5, doc: 'Folha' },
  { k: 'mkt', supplier: 'Meta e Google Ads', cat: 'Marketing', amount: 1000000, dueDay: 20, doc: 'Mídia paga' },
  { k: 'frete', supplier: 'Transportes Rota Sul Ltda', cat: 'Frete', amount: 1000000, dueDay: 25, doc: 'Fretes do mês' },
  { k: 'mat', supplier: 'Luvent Lâmpadas Especiais Ltda', cat: 'Matéria-prima', amount: 6800000, dueDay: 15, doc: 'Lâmpadas e balastros' },
  { k: 'mat2', supplier: 'Acriform Acrílicos Técnicos Ltda', cat: 'Matéria-prima', amount: 5200000, dueDay: 22, doc: 'Acrílicos e vidros' },
  { k: 'simples', supplier: 'Receita Federal · Simples Nacional', cat: 'Impostos', amount: 1600000, dueDay: 20, doc: 'DAS' },
];
const monthWeights = [1.25, 1.0, 0.85, 0.75, 0.7, 0.7, 0.8, 0.95, 1.1, 1.3, 1.5, 1.45]; // same seasonality as demand
const recurringBills = [];
for (let back = 7; back >= 0; back--) {
  const sp = new Date(Date.now() - 3 * 3600e3); // São Paulo date, like the rest of the seed
  const ref = new Date(sp); ref.setUTCDate(1); ref.setUTCMonth(ref.getUTCMonth() - back);
  const y = ref.getUTCFullYear(); const mo = ref.getUTCMonth();
  for (const r of recurring) {
    const vary = ['mat', 'mat2', 'mkt', 'frete', 'simples'].includes(r.k);
    const due = new Date(Date.UTC(y, mo, r.dueDay));
    const todayMs = Date.UTC(sp.getUTCFullYear(), sp.getUTCMonth(), sp.getUTCDate());
    const dueOff = Math.round((due.getTime() - todayMs) / 86400000);
    recurringBills.push({
      key: `rec-${r.k}-${y}-${mo + 1}`, supplier: r.supplier, document: `${r.doc} ${String(mo + 1).padStart(2, '0')}/${y}`, category: r.cat,
      due: dueOff, issued: dueOff - 14, amount: Math.round((r.amount * (vary ? monthWeights[mo] : 1)) / 100) * 100,
      pay: dueOff < -2, paid: dueOff,
    });
  }
}

export const bills = [
  ...recurringBills,
  { key: 'bill-1', supplier: 'Luvent Lâmpadas Especiais Ltda', document: 'NF 48211', category: 'Matéria-prima', due: -38, issued: -52, amount: 1180000, pay: true, paid: -40 },
  { key: 'bill-2', supplier: 'Reativa Balastros Industriais Ltda', document: 'NF 77120', category: 'Matéria-prima', due: -12, issued: -30, amount: 640000, pay: false, approval: 'approve' },
  { key: 'bill-3', supplier: 'Acriform Acrílicos Técnicos Ltda', document: 'NF 19340', category: 'Matéria-prima', due: 2, issued: -16, amount: 1480000, pay: false },
  { key: 'bill-4', supplier: 'Metalúrgica Serra Verde Ltda', document: 'NF 55108', category: 'Estruturas', due: -6, issued: -22, amount: 920000, pay: false },
  { key: 'bill-5', supplier: 'Composul Compósitos Ltda', document: 'NF 33471', category: 'Matéria-prima', due: 18, issued: -10, amount: 1720000, pay: false, approval: 'approve' },
  { key: 'bill-6', supplier: 'Circuito Componentes Ltda', document: 'NF 88210', category: 'Componentes', due: -55, issued: -70, amount: 380000, pay: true, paid: -56 },
  { key: 'bill-7', supplier: 'Embala Sul Embalagens Ltda', document: 'NF 12088', category: 'Embalagens', due: 1, issued: -12, amount: 210000, pay: false },
  { key: 'bill-8', supplier: 'Fixação Prisma Ferragens Ltda', document: 'NF 66102', category: 'Ferragens', due: 7, issued: -8, amount: 175000, pay: false },
  { key: 'bill-9', supplier: 'Acriform Acrílicos Técnicos Ltda', document: 'NF 19402', category: 'Matéria-prima', due: 35, issued: -3, amount: 2260000, pay: false, approval: 'pending' },
  { key: 'bill-10', supplier: 'Transportes Rota Sul Ltda', document: 'CTe 90217', category: 'Frete', due: 4, issued: -2, amount: 268000, pay: false },
  { key: 'bill-11', supplier: 'Contabilidade Horizonte Ltda', document: 'Mensalidade 11/2026', category: 'Serviços', due: -2, issued: -20, amount: 420000, pay: false },
  { key: 'bill-12', supplier: 'Luvent Lâmpadas Especiais Ltda', document: 'NF 48990', category: 'Matéria-prima', due: 9, issued: -6, amount: 960000, pay: false, approval: 'approve' },
];

// Inbox: Instagram DMs fed through the Meta intake action, so no real Meta account is needed.
// `handle` is the sender id shown as the name; `in` is [hours ago, text]; replies and notes are
// written now (the app stamps them), so a replied thread always has its customer message < 24 h old.
export const inboxAccountId = '17841400000000001';
const handleOf = (key) => `@${accountByKey[key].trade.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '')}`.slice(1);
export const inboxThreads = [
  { key: 't1', handle: handleOf('sol-nascente'), account: 'sol-nascente', opp: 'opp-prop-1', in: [[3, 'Oi! A segunda cabine já tem previsão de entrega?']] },
  { key: 't2', handle: handleOf('tropical-bronze'), account: 'tropical-bronze', opp: 'opp-neg-1', in: [[6, 'Podem mandar a proposta revisada das 4 Helio 2000?'], [5, 'O comitê reúne amanhã cedo.']], reply: 'Enviamos a proposta revisada agora há pouco. Qualquer ajuste, é só falar!', note: 'Cliente aceita 7% de desconto; confirmar prazo de entrega com a produção.' },
  { key: 't3', handle: handleOf('derma-luz'), account: 'derma-luz', opp: 'opp-neg-2', in: [[20, 'Bom dia! Conseguem incluir a manutenção preventiva no contrato das 3 verticais?']], reply: 'Bom dia! Sim, a manutenção entra no contrato. Mandamos a minuta ainda hoje.' },
  { key: 't4', handle: handleOf('bronze-vida'), account: 'bronze-vida', in: [[52, 'Boa tarde, a cabine chegou com um arranhão no acrílico. Como faço?']], note: 'Pedir foto ao cliente e abrir chamado de troca do acrílico.' },
  { key: 't5', handle: handleOf('litoral-dist'), account: 'litoral-dist', opp: 'opp-qual-2', in: [[30, 'Qual o prazo para 6 unidades faciais?']] },
  { key: 't6', handle: handleOf('central-beauty'), account: 'central-beauty', opp: 'opp-prop-2', in: [[8, 'Preciso de 24 kits de lâmpada horizontal. Qual o valor?']], reply: 'Olá! Os 24 kits saem com 5% de desconto; o orçamento já está no seu e-mail.' },
  { key: 't7', handle: handleOf('estetica-aurora'), account: 'estetica-aurora', in: [[2, 'Os óculos de proteção vêm junto com as unidades faciais?']] },
  { key: 't8', handle: handleOf('pele-saude'), account: 'pele-saude', in: [[10, 'Obrigada pelo treinamento de ontem, a equipe adorou!']], reply: 'Que bom saber! Qualquer dúvida estamos à disposição.', close: true },
  { key: 't9', handle: handleOf('sol-sul'), account: 'sol-sul', in: [[14, 'Vocês fazem visita técnica no domingo?']], reply: 'Fazemos sim, com agendamento até sexta. Qual o melhor horário?', snooze: 20 },
  { key: 't10', handle: handleOf('bronze-pelotas'), account: 'bronze-pelotas', opp: 'opp-qual-1', in: [[70, 'Vocês parcelam em 10x no cartão?']] },
  { key: 't11', handle: handleOf('studio-verao'), account: 'studio-verao', in: [[5, 'Quero repor 10 lâmpadas e o sanitizante. Mandam a tabela?'], [4, 'Pode enviar para Joinville mesmo.']], reply: 'Mandamos a tabela por e-mail. O frete para Joinville sai junto com o pedido.' },
  { key: 't12', handle: handleOf('bronze-foz'), account: 'bronze-foz', in: [[1, 'Bom dia! O kit de lâmpadas chegou, obrigado.']], reply: 'Por nada! Boas vendas.', close: true },
  { key: 't13', handle: 'novo.studio.maringa', in: [[4, 'Vi o anúncio da cabine Eco. Qual o valor?']] },
  { key: 't14', handle: 'clinica.vitta', in: [[7, 'Gostaria de agendar uma demonstração da unidade facial.']] },
];

if (process.argv[1]?.endsWith('data.mjs') && process.argv.includes('--self-check')) {
  const assert = (await import('node:assert/strict')).default;
  const { dayOffset } = await import('./lib.mjs');
  const day = (n) => dayOffset('2026-06-01', n);
  assert.deepEqual(expectedInstallmentDues({ promised: -28, term: 'avista30' }, day), [{ seq: 1, due_date: day(2) }]);
  assert.deepEqual(expectedInstallmentDues({ promised: -12, term: 'avista15' }, day), [{ seq: 1, due_date: day(3) }]);
  assert.equal(expectedInstallmentDues({ promised: 34, term: 'entrada5x' }, day)[0].due_date, day(0));
  assert.deepEqual(
    expectedInstallmentDues({ promised: -45, term: 'avista30' }, day)[0].due_date,
    day(-15),
  );
}
