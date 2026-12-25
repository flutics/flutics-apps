const now = Date.now();
const ago = (min: number) => new Date(now - min * 60_000).toISOString();

const stock_list = [
  { id: 'i1', sku: 'DV-LIS', name: 'Difusor vidro opalino Lis', kind: 'component', uom: 'un', min_qty: 40, on_hand: 22, reserved: 22, available: 0, incoming_qty: 60, situation: 'shortage' },
  { id: 'i2', sku: 'LG-CUSN10', name: 'Lingote bronze CuSn10', kind: 'raw_material', uom: 'kg', min_qty: 500, on_hand: 412, reserved: 0, available: 412, incoming_qty: 0, reorder_qty: 100, supplier_id: 's2', situation: 'below_min' },
  { id: 'i4', sku: 'DV-38', name: 'Difusor vidro jateado Ø38', kind: 'component', uom: 'un', min_qty: 30, on_hand: 18, reserved: 6, available: 12, incoming_qty: 24, reorder_qty: 100, supplier_id: 's1', situation: 'below_min' },
  { id: 'i5', sku: 'DRV-LED-24V', name: 'Driver LED 24V 60W dimerizável', kind: 'component', uom: 'un', min_qty: 20, on_hand: 0, reserved: 0, available: 0, incoming_qty: 0, reorder_qty: 100, supplier_id: 's3', situation: 'stockout' },
  { id: 'i3', sku: 'PA-LUM80', name: 'Luminária pendente LUM-80', kind: 'finished_good', uom: 'un', min_qty: 8, on_hand: 14, reserved: 2, available: 12, incoming_qty: 0, situation: 'ok' },
  { id: 'i6', sku: 'CB-PP-2X075', name: 'Cabo PP 2×0,75 mm² preto', kind: 'raw_material', uom: 'm', min_qty: 200, on_hand: 1240, reserved: 120, available: 1120, incoming_qty: 0, situation: 'ok' },
  { id: 'i7', sku: 'EMB-CX-LUM', name: 'Caixa de papelão LUM-80 com berço', kind: 'packaging', uom: 'un', min_qty: 50, on_hand: 86, reserved: 2, available: 84, incoming_qty: 0, situation: 'ok' },
];

const drafts_list = [
  { id: 'd1', number: 'MC-26-0031', status: 'draft', origin: 'auto_alert', currency: 'BRL', total_minor: 451560, supplier_id: 's1', supplier: 'Vidraria Horizonte', updated_at: ago(35) },
  { id: 'd3', number: 'MC-26-0032', status: 'approved', origin: 'run', currency: 'BRL', total_minor: 1162500, supplier_id: 's2', supplier: 'Fundição Vale do Bronze', updated_at: ago(180) },
  { id: 'd2', number: 'MC-26-0028', status: 'sent', origin: 'manual', currency: 'BRL', total_minor: 250000, supplier_id: 's3', supplier: 'Eletro Lâmpadas Sul', updated_at: ago(60 * 26) },
  { id: 'd4', number: 'MC-26-0024', status: 'received', origin: 'auto_alert', currency: 'BRL', total_minor: 98400, supplier_id: 's4', supplier: 'Embalagens Planalto', updated_at: ago(60 * 24 * 6) },
];

export const SAMPLE = {
  stock_kpis: { active_items: 7, below_min: 4, stockouts: 1, alerts_open: 4, drafts_open: 1 },
  stock_list,
  locations_list: [
    { id: 'loc1', code: 'MATRIZ', name: 'Matriz — expedição' },
    { id: 'loc2', code: 'WIP-MNT', name: 'WIP montagem' },
  ],
  alerts_list: [
    { id: 'a1', item_id: 'i1', sku: 'DV-LIS', item_name: 'Difusor vidro opalino Lis', severity: 'shortage', status: 'open', available_now: 0, min_qty: 40, shortage_qty: 22, trigger_count: 5, last_triggered_at: ago(42), draft_number: 'MC-26-0031', draft_line_id: 'dl1' },
    { id: 'a3', item_id: 'i5', sku: 'DRV-LED-24V', item_name: 'Driver LED 24V 60W dimerizável', severity: 'stockout', status: 'open', available_now: 0, min_qty: 20, shortage_qty: 0, trigger_count: 1, last_triggered_at: ago(150), draft_number: null, draft_line_id: null },
    { id: 'a2', item_id: 'i2', sku: 'LG-CUSN10', item_name: 'Lingote bronze CuSn10', severity: 'low_stock', status: 'open', available_now: 412, min_qty: 500, shortage_qty: 0, trigger_count: 2, last_triggered_at: ago(60 * 5), draft_number: 'MC-26-0032', draft_line_id: 'dl9' },
    { id: 'a4', item_id: 'i4', sku: 'DV-38', item_name: 'Difusor vidro jateado Ø38', severity: 'low_stock', status: 'acknowledged', available_now: 12, min_qty: 30, shortage_qty: 0, trigger_count: 3, last_triggered_at: ago(60 * 20), draft_number: 'MC-26-0031', draft_line_id: 'dl2' },
  ],
  alert_events_recent: [
    { id: 'e1', kind: 'escalated', sku: 'DV-LIS', at: ago(42) },
    { id: 'e2', kind: 'draft_line_added', sku: 'DV-LIS', at: ago(44) },
    { id: 'e3', kind: 'opened', sku: 'DRV-LED-24V', at: ago(150) },
    { id: 'e4', kind: 'retriggered', sku: 'LG-CUSN10', at: ago(60 * 5) },
    { id: 'e5', kind: 'acknowledged', sku: 'DV-38', at: ago(60 * 19) },
  ],
  get_settings: [{ singleton: 'main', auto_draft_on_alert: true, draft_approval_required: true, alert_email_enabled: true, default_location_id: 'loc1' }],
  drafts_list,
  draft_detail: [
    { id: 'd1', number: 'MC-26-0031', status: 'draft', origin: 'auto_alert', supplier_id: 's1', supplier: 'Vidraria Horizonte', payment_terms: '30 dias', created_at: ago(60 * 48), expected_on: new Date(now + 28 * 86400_000).toISOString(), total_minor: 451560, currency: 'BRL', notes: 'Vidro opalino com acabamento acetinado, embalagem individual em plástico bolha. Entregar na doca 2.' },
  ],
  draft_lines: [
    { id: 'l1', item_id: 'i1', sku: 'DV-LIS', item_name: 'Difusor vidro opalino Lis', reason: 'shortage', qty_suggested: 54, qty: 60, qty_locked: false, uom: 'un', unit_price_minor: 4850, line_total_minor: 291000, received_qty: 0 },
    { id: 'l2', item_id: 'i4', sku: 'DV-38', item_name: 'Difusor vidro jateado Ø38', reason: 'low_stock', qty_suggested: 13, qty: 24, qty_locked: true, uom: 'un', unit_price_minor: 3690, line_total_minor: 88560, received_qty: 0 },
    { id: 'l3', item_id: 'i8', sku: 'DV-DUN-58', item_name: 'Difusor vidro opalino Duna Ø58', reason: 'manual', qty_suggested: null, qty: 10, qty_locked: false, uom: 'un', unit_price_minor: 7200, line_total_minor: 72000, received_qty: 0 },
  ],
  draft_receipts: [],
  draft_sent_detail: [
    { id: 'd2', number: 'MC-26-0028', status: 'partially_received', origin: 'manual', supplier_id: 's3', supplier: 'Eletro Lâmpadas Sul', payment_terms: '30 dias', created_at: ago(60 * 28), expected_on: new Date(now + 4 * 86400_000).toISOString(), total_minor: 250000, currency: 'BRL', notes: 'Entregar na doca 1.' },
  ],
  draft_sent_lines: [
    { id: 'l2-1', item_id: 'i5', sku: 'DRV-LED-24V', item_name: 'Driver LED 24V 60W dimerizável', reason: 'manual', qty_suggested: 10, qty: 10, qty_locked: true, uom: 'un', unit_price_minor: 25000, line_total_minor: 250000, received_qty: 4 },
  ],
  draft_sent_receipts: [
    { id: 'm2-1', number: 'MV-26-00010', created_at: ago(60 * 24), qty: 4, reason: 'Recebimento de minuta · NF 123', sku: 'DRV-LED-24V', item_name: 'Driver LED 24V 60W dimerizável', uom: 'un', location: 'Matriz — expedição', reversed: false },
  ],
  suppliers_list: [
    { id: 's3', name: 'Eletro Lâmpadas Sul', category: 'LED e drivers', city: 'Curitiba', status: 'active', lead_time_days: 12, min_order_minor: 80000, currency: 'BRL', item_count: 3, open_draft: null },
    { id: 's4', name: 'Embalagens Planalto', category: 'Embalagens', city: 'Caxias do Sul', status: 'evaluating', lead_time_days: 7, min_order_minor: 50000, currency: 'BRL', item_count: 2, open_draft: null },
    { id: 's2', name: 'Fundição Vale do Bronze', category: 'Metais não ferrosos', city: 'São Leopoldo', status: 'active', lead_time_days: 21, min_order_minor: 500000, currency: 'BRL', item_count: 5, open_draft: null },
    { id: 's1', name: 'Vidraria Horizonte', category: 'Vidros e difusores', city: 'Joinville', status: 'active', lead_time_days: 28, min_order_minor: 150000, currency: 'BRL', item_count: 4, open_draft: 'MC-26-0031' },
  ],
  supplier_detail: [
    { id: 's1', name: 'Vidraria Horizonte', trade_name: 'Horizonte Vidros', category: 'Vidros e difusores', city: 'Joinville', email: 'comercial@example.com', phone: '(47) 3433-1200', website: 'vhorizonte.example.com', payment_terms: '30 dias', lead_time_days: 28, min_order_minor: 150000, currency: 'BRL', rating: 4, status: 'active' },
  ],
  supplier_items_list: [
    { id: 'si1', item_id: 'i1', sku: 'DV-LIS', name: 'Difusor vidro opalino Lis', supplier_sku: 'VH-OP-LIS', price_minor: 4850, currency: 'BRL', moq: 10, pack_qty: 6, preferred: true, price_valid_until: new Date(now + 60 * 86400_000).toISOString() },
    { id: 'si2', item_id: 'i4', sku: 'DV-38', name: 'Difusor vidro jateado Ø38', supplier_sku: 'VH-JT-38', price_minor: 3690, currency: 'BRL', moq: 12, pack_qty: 12, preferred: true, price_valid_until: null },
    { id: 'si3', item_id: 'i8', sku: 'DV-DUN-58', name: 'Difusor vidro opalino Duna Ø58', supplier_sku: null, price_minor: 7200, currency: 'BRL', moq: 5, pack_qty: 1, preferred: false, price_valid_until: null },
  ],
  supplier_contacts_list: [
    { id: 'c1', full_name: 'Comercial · Vidraria Horizonte', email: 'comercial@vidraria-horizonte.example.com', phone: '(47) 99812-3321', role: 'sales', is_primary: true, receives_drafts: true },
    { id: 'c2', full_name: 'Expedição · Vidraria Horizonte', email: 'expedicao@vidraria-horizonte.example.com', phone: null, role: 'logistics', is_primary: false, receives_drafts: false },
  ],
  supplier_drafts: drafts_list.filter((d) => d.supplier === 'Vidraria Horizonte'),
  supplier_receipts: [{ id: 'm9', number: 'MV-2511-00007', qty: 48, created_at: ago(60 * 24 * 12), sku: 'DV-LIS', draft_number: 'MC-26-0019' }],
  item_detail: [
    { id: 'i1', sku: 'DV-LIS', name: 'Difusor vidro opalino Lis', kind: 'component', uom: 'un', category: 'Difusores', min_qty: 40, reorder_qty: 60, std_cost_minor: 4850, active: true, preferred_supplier: 'Vidraria Horizonte' },
    { id: 'i2', sku: 'LG-CUSN10', name: 'Lingote bronze CuSn10', kind: 'raw_material', uom: 'kg', category: 'Metais', min_qty: 500, reorder_qty: 200, std_cost_minor: 12000, active: true, preferred_supplier: 'Fundição Vale do Bronze' },
  ],
  item_balances: [
    { id: 'b1', location_name: 'Matriz — expedição', lot_key: '', on_hand: 22, reserved: 22, available: 0, last_movement_at: ago(42) },
    { id: 'b2', location_name: 'WIP montagem', lot_key: '', on_hand: 0, reserved: 0, available: 0, last_movement_at: ago(60 * 30) },
  ],
  item_movements: [
    { id: 'm3', number: 'MV-2511-00014', kind: 'issue', qty: 26, reason: 'Quebra no transporte', created_at: ago(42), from_location: 'Matriz — expedição', to_location: null, reverses_id: null },
    { id: 'm2', number: 'MV-2511-00009', kind: 'transfer', qty: 6, reason: null, created_at: ago(60 * 30), from_location: 'WIP montagem', to_location: 'Matriz — expedição', reverses_id: null },
    { id: 'm1', number: 'MV-2511-00001', kind: 'receipt', qty: 48, reason: 'NF 4471', created_at: ago(60 * 24 * 12), from_location: null, to_location: 'Matriz — expedição', reverses_id: null },
  ],
  item_reservations: [
    { id: 'r1', order_number: 'PV-24088', qty: 12, status: 'active', created_at: ago(60 * 3) },
    { id: 'r2', order_number: 'PV-24091', qty: 10, status: 'active', created_at: ago(60 * 2) },
    { id: 'r3', order_number: 'PV-24063', qty: 8, status: 'consumed', created_at: ago(60 * 24 * 9) },
  ],
  item_suppliers: [
    { id: 'si1', supplier_id: 's1', supplier: 'Vidraria Horizonte', supplier_sku: 'VH-OP-LIS', price_minor: 4850, currency: 'BRL', moq: 10, pack_qty: 6, lead_time_days: 28, preferred: true },
    { id: 'si9', supplier_id: 's5', supplier: 'Cristais Serra Azul', supplier_sku: null, price_minor: 5320, currency: 'BRL', moq: 24, pack_qty: 12, lead_time_days: 35, preferred: false },
  ],
  movements_recent: [
    { id: 'm3', number: 'MV-2511-00014', kind: 'issue', qty: 26, sku: 'DV-LIS', created_at: ago(42), reason: 'Quebra no transporte' },
    { id: 'm4', number: 'MV-2511-00013', kind: 'receipt', qty: 412, sku: 'LG-CUSN10', created_at: ago(95), reason: 'NF 8820' },
    { id: 'm5', number: 'MV-2511-00012', kind: 'assembly_consume', qty: 2, sku: 'CB-PP-2X075', created_at: ago(60 * 4), reason: 'Consumo na montagem' },
    { id: 'm6', number: 'MV-2511-00011', kind: 'count', qty: 86, sku: 'EMB-CX-LUM', created_at: ago(60 * 22), reason: 'Inventário mensal' },
  ],
  assembly_queue: [
    { sales_order_line_id: 'so1', order_number: 'PV-24088', item_id: 'i1', sku: 'DV-LIS', name: 'Difusor vidro opalino Lis', reserved_qty: 12, reserved_pct: 100, assembly_started_at: ago(50) },
    { sales_order_line_id: 'so1', order_number: 'PV-24088', item_id: 'i6', sku: 'CB-PP-2X075', name: 'Cabo PP 2×0,75 mm² preto', reserved_qty: 24, reserved_pct: 100, assembly_started_at: ago(50) },
    { sales_order_line_id: 'so2', order_number: 'PV-24091', item_id: 'i1', sku: 'DV-LIS', name: 'Difusor vidro opalino Lis', reserved_qty: 10, reserved_pct: 62, assembly_started_at: null },
  ],
  count_sessions_list: [
    { id: 'cs1', reference: 'Inventário ciclo Q4', status: 'draft', location: 'Matriz — expedição', category: null, created_at: ago(120), finalized_at: null, lines_counted: 2, lines_total: 5, changed: null },
    { id: 'cs2', reference: 'Contagem WIP nov/26', status: 'finalized', location: 'WIP montagem', category: null, created_at: ago(60 * 24 * 3), finalized_at: ago(60 * 24 * 3), lines_counted: 4, lines_total: 4, changed: 1 },
  ],
  count_session_lines_list: [
    { id: 'csl1', sku: 'DV-LIS', name: 'Difusor vidro opalino Lis', uom: 'un', lot_key: '', location_name: 'Matriz — expedição', expected: 22, counted: 20, reserved: 22 },
    { id: 'csl2', sku: 'LG-CUSN10', name: 'Lingote bronze CuSn10', uom: 'kg', lot_key: '', location_name: 'Matriz — expedição', expected: 412, counted: null, reserved: 0 },
    { id: 'csl3', sku: 'EMB-CX-LUM', name: 'Caixa de papelão LUM-80 com berço', uom: 'un', lot_key: '', location_name: 'Matriz — expedição', expected: 86, counted: 86, reserved: 2 },
  ],
  search: [
    { kind: 'item', id: 'i1', label: 'DV-LIS', subtitle: 'Difusor vidro opalino Lis', ref: 'i1' },
    { kind: 'item', id: 'i4', label: 'DV-38', subtitle: 'Difusor vidro jateado Ø38', ref: 'i4' },
    { kind: 'supplier', id: 's1', label: 'Vidraria Horizonte', subtitle: 'Vidros e difusores', ref: 's1' },
    { kind: 'draft', id: 'd1', label: 'MC-26-0031', subtitle: 'Vidraria Horizonte', ref: 'd1' },
    { kind: 'alert', id: 'a1', label: 'DV-LIS', subtitle: 'shortage', ref: 'a1' },
  ],
};
