/**
 * Dolibarr CSV import engine (pure TS, no runtime imports besides the i18n helper).
 */
import { t } from './i18n';

export type PresetId = 'dolibarr' | 'generic';
export type EntityId =
  | 'customers'
  | 'contacts'
  | 'products'
  | 'stockBalances'
  | 'suppliers'
  | 'quotes'
  | 'orders'
  | 'locations'
  | 'invoices'
  | 'payments'
  | 'creditNotes'
  | 'supplierBills';

export type CsvTable = {
  headers: string[];
  rows: string[][];
  /** File line number (1-based) for each body row, aligned with `rows`. */
  rowLines: number[];
  delimiter: ',' | ';';
  /** File line where an opening quote was never closed (if any). */
  unclosedQuoteLine?: number;
};

export type FieldId =
  | 'id'
  | 'code'
  | 'name'
  | 'trade_name'
  | 'tax_id'
  | 'email'
  | 'phone'
  | 'line1'
  | 'city'
  | 'region'
  | 'postal_code'
  | 'country'
  | 'account_id'
  | 'account_code'
  | 'account_name'
  | 'job_title'
  | 'role'
  | 'sku'
  | 'price'
  | 'uom'
  | 'category'
  | 'min_qty'
  | 'cost'
  | 'customer_id'
  | 'customer_code'
  | 'customer_name'
  | 'number'
  | 'total'
  | 'subtotal'
  | 'tax'
  | 'status'
  | 'paid'
  | 'issue_date'
  | 'due_date'
  | 'close_date'
  | 'invoice_id'
  | 'invoice_ref'
  | 'amount'
  | 'paid_date'
  | 'method'
  | 'payment_terms'
  | 'supplier_name'
  | 'qty'
  | 'location'
  | 'reason'
  | 'quote_id'
  | 'quote_ref'
  | 'quote_date'
  | 'valid_until'
  | 'promised_date'
  | 'currency'
  | 'discount'
  | 'notes'
  | 'unit_price'
  | 'line_discount'
  | 'product_id'
  | 'product_code'
  | 'description'
  | 'contact_id'
  | 'contact_code';

export type ColumnOverrides = Partial<Record<EntityId, Partial<Record<FieldId, string>>>>;

export type RefBundle = {
  salesAccount: Record<string, string>;
  salesContact: Record<string, string>;
  salesProduct: Record<string, string>;
  billingClient: Record<string, string>;
  billingInvoice: Record<string, string>;
  billingPayment: Record<string, string>;
  billingCreditNote: Record<string, string>;
  inventoryLocation: Record<string, string>;
  inventorySupplier: Record<string, string>;
  billingBill: Record<string, string>;
  salesQuote: Record<string, string>;
  salesOrder: Record<string, string>;
  inventoryStockBalance: Record<string, string>;
};

export type RowMessage = { level: 'error' | 'warning'; text: string };

export type PlannedRow = {
  entity: EntityId;
  line: number;
  externalRef: string;
  classification: 'new' | 'existing' | 'error';
  messages: RowMessage[];
  payload?: Record<string, unknown>;
};

export type ImportPlan = {
  rows: PlannedRow[];
  stats: Record<EntityId, { new: number; existing: number; warnings: number; errors: number }>;
  columnMap: Record<EntityId, Record<FieldId, string | null>>;
};

export type ImportIo = {
  action: (id: string, args: Record<string, unknown>) => Promise<{ row_count?: number }>;
  query: (id: string, args?: Record<string, unknown>) => Promise<{ rows: Record<string, unknown>[]; truncated?: boolean }>;
};

export type ImportProgress = {
  phase: EntityId | 'done';
  done: number;
  total: number;
  created: number;
  updated: number;
  failed: number;
};

export type ItemImportCounts = { created: number; updated: number; skipped: number; failed: number };

export type ImportResult = {
  created: number;
  updated: number;
  failed: number;
  skipped: number;
  items: ItemImportCounts;
  errors: Array<{ entity: EntityId; line: number; externalRef: string; text: string }>;
};

export type RunImportOptions = {
  itemMode?: 'skip' | 'update';
};

const ENTITY_ORDER: EntityId[] = [
  'customers',
  'contacts',
  'products',
  'locations',
  'stockBalances',
  'suppliers',
  'quotes',
  'orders',
  'invoices',
  'payments',
  'creditNotes',
  'supplierBills',
];

const ENTITY_NS: Record<EntityId, string> = {
  customers: 'customer',
  contacts: 'contact',
  products: 'product',
  locations: 'location',
  stockBalances: 'stock_balance',
  suppliers: 'supplier',
  quotes: 'quote',
  orders: 'order',
  invoices: 'invoice',
  payments: 'payment',
  creditNotes: 'credit_note',
  supplierBills: 'supplier_bill',
};

const FIELD_ALIASES: Record<PresetId, Record<EntityId, Partial<Record<FieldId, string[]>>>> = {
  dolibarr: {
    customers: {
      id: ['id', 'rowid'],
      code: [
        'customer code',
        'codigo de cliente',
        'código de cliente',
        'codigo do cliente',
        'código do cliente',
        'código cliente',
        'code client',
        'code fournisseur',
        'code_client',
        'code_fournisseur',
        'ref',
        'ref cliente',
        'referencia',
        'referência',
        'codigo cliente',
      ],
      name: [
        'company name',
        'terceiro',
        'nom',
        'nome',
        'name',
        'razao social',
        'razão social',
        'third party name',
        'nome do terceiro',
      ],
      trade_name: [
        'alias name',
        'name alias',
        'name_alias',
        'nome alternativo',
        'nom alias',
        'alias',
        'trade name',
        'nome fantasia',
      ],
      tax_id: [
        'professional id 1',
        'id profissional 1',
        'cnpj cpf',
        'cpf cnpj',
        'prof id 1',
        'idprof1',
        'siren',
        'siret',
        'tva intra',
        'tva_intra',
        'cnpj',
        'cpf',
        'documento',
        'vat number',
      ],
      email: ['email', 'e mail', 'e-mail'],
      phone: ['phone', 'phone pro', 'phone_pro', 'telefone', 'telephone', 'téléfone', 'tel'],
      line1: ['address', 'endereco', 'endereço', 'adresse'],
      city: ['city', 'municipio', 'município', 'town', 'cidade', 'ville'],
      region: ['state province', 'estado provincia', 'estado província', 'state', 'estado', 'departement', 'state_code'],
      postal_code: ['zip code', 'cep', 'zip', 'zipcode', 'cp', 'codigo postal', 'código postal'],
      country: ['country code', 'country_code', 'codigo do pais', 'código do país', 'country', 'pais', 'país', 'pays'],
    },
    contacts: {
      id: ['contact id', 'id do contato', 'id', 'rowid'],
      code: ['ref', 'referencia', 'referência'],
      name: ['nom', 'nome', 'name', 'full name'],
      email: ['email', 'e-mail', 'e mail'],
      phone: ['phone', 'phone_pro', 'phone_perso', 'telefone', 'telephone', 'mobile', 'phone_mobile'],
      account_id: ['company id', 'id da empresa', 'socid', 'thirdparty id', 'id thirdparty', 'id terceiro'],
      account_code: ['customer code', 'codigo de cliente', 'código de cliente', 'codigo do cliente', 'thirdparty ref', 'ref cliente', 'customer ref'],
      account_name: ['company name', 'terceiro', 'company', 'third party', 'socname', 'cliente'],
      job_title: ['job position', 'cargo', 'poste', 'job title'],
      role: ['role', 'papel'],
    },
    products: {
      id: ['id', 'rowid'],
      code: ['ref.', 'ref', 'referencia', 'referência'],
      sku: ['ref.', 'ref', 'sku', 'code'],
      name: ['label', 'rotulo', 'rótulo', 'libelle', 'libellé', 'nome', 'name'],
      price: [
        'unit price (excl.)',
        'unit price excl.',
        'preco unit. (liq.)',
        'preço unit. (liq.)',
        'preço unit liq',
        'preco unitario',
        'preço unitário',
        'unit price',
        'preco unit. total',
        'preço unit. total',
        'price',
        'preco',
        'preço',
        'prix',
        'prix unitaire',
        'price ht',
        'unit price ht',
        'pu_ht',
      ],
      uom: ['unit', 'unidade', 'uom'],
      category: ['categorie', 'catégorie', 'category', 'categoria'],
      min_qty: [
        'seuil_stock_alerte',
        'stock limit for alert',
        'limite para alerta de estoque',
        'stock alert limit',
        'min stock',
        'estoque minimo',
        'estoque mínimo',
      ],
      cost: ['pmp', 'weighted average price', 'preço de custo', 'preco de custo', 'cost price', 'cost_price', 'custo'],
    },
    stockBalances: {
      id: ['id', 'rowid'],
      code: ['ref.', 'ref', 'referencia', 'referência', 'code'],
      sku: ['sku', 'product ref', 'ref produto', 'ref. produto', 'ref.', 'ref', 'code'],
      qty: ['stock', 'qty', 'quantity', 'quantidade', 'estoque físico', 'estoque fisico', 'estoque'],
      location: ['warehouse', 'armazém', 'armazem', 'depósito', 'deposito', 'location_code', 'local'],
      cost: ['cost', 'custo', 'unit cost', 'pmp', 'preço de custo'],
      reason: ['reason', 'motivo', 'note', 'nota', 'obs'],
    },
    locations: {
      id: ['id', 'rowid'],
      code: ['ref.', 'ref', 'code', 'código', 'codigo', 'warehouse ref'],
      name: ['label', 'nome', 'name', 'libelle', 'libellé', 'description'],
    },
    quotes: {
      id: ['id', 'rowid', 'id proposta'],
      code: ['ref.', 'ref', 'réf.', 'ref. proposta', 'ref proposta', 'ref da proposta', 'referencia', 'referência'],
      number: ['ref. proposta', 'ref proposta', 'ref da proposta', 'ref.', 'ref', 'numero', 'número', 'number'],
      customer_id: ['company id', 'id da empresa', 'socid', 'thirdparty id', 'id cliente'],
      customer_code: ['customer code', 'codigo de cliente', 'código de cliente', 'codigo do cliente', 'código cliente', 'code client'],
      customer_name: ['company name', 'nome da empresa', 'terceiro', 'socname', 'cliente'],
      contact_id: ['contact id', 'id contato', 'id do contato'],
      contact_code: ['contact ref', 'ref contato', 'ref. contato'],
      status: ['status', 'statut', 'estado', 'situação', 'situacao'],
      quote_date: ['data proposta', 'quote date', 'date', 'date proposta', 'datep'],
      valid_until: ['fin de validité', 'fin de validade', 'data de validade', 'valid until', 'date fin validite'],
      currency: ['currency', 'moeda', 'devise'],
      discount: ['desconto', 'discount', 'remise'],
      tax: ['total tax', 'total tva', 'imposto', 'tax'],
      subtotal: ['total ht', 'total (sem imposto)', 'total sem imposto', 'subtotal'],
      total: ['total ttc', 'total inc. tax', 'total'],
      notes: ['nota pública', 'nota publica', 'notes', 'note', 'observações', 'observacoes'],
      product_id: ['product id', 'id produto', 'id product'],
      product_code: ['product ref', 'ref produto', 'ref. produto', 'ref product'],
      sku: ['sku', 'ref.', 'ref', 'code'],
      qty: ['qty', 'quantity', 'quantidade', 'qte'],
      unit_price: [
        'unit price',
        'preco unit.',
        'preço unit.',
        'prix unitaire',
        'unit price (excl.)',
        'preco unit. (liq.)',
        'preço unit. (liq.)',
        'preco unitario',
        'preço unitário',
        'pu_ht',
        'price ht',
      ],
      line_discount: ['desconto linha', 'desconto da linha', 'discount percent', 'desconto %', 'remise percent', 'remise %'],
      description: ['description', 'descricao', 'descrição', 'label', 'libelle'],
      uom: ['unit', 'unidade', 'uom'],
    },
    orders: {
      id: ['id', 'rowid', 'id pedido'],
      code: ['ref.', 'ref', 'réf.', 'ref. pedido', 'ref pedido', 'ref do pedido', 'referencia', 'referência'],
      number: ['ref. pedido', 'ref pedido', 'ref do pedido', 'ref.', 'ref', 'numero', 'número', 'number'],
      quote_id: ['quote id', 'id proposta', 'id orcamento', 'id orçamento', 'fk_propal'],
      quote_ref: ['quote ref', 'ref proposta', 'ref. proposta', 'ref da proposta', 'ref orcamento', 'ref orçamento'],
      customer_id: ['company id', 'id da empresa', 'socid', 'thirdparty id', 'id cliente'],
      customer_code: ['customer code', 'codigo de cliente', 'código de cliente', 'codigo do cliente', 'código cliente', 'code client'],
      customer_name: ['company name', 'nome da empresa', 'terceiro', 'socname', 'cliente'],
      contact_id: ['contact id', 'id contato', 'id do contato'],
      contact_code: ['contact ref', 'ref contato', 'ref. contato'],
      status: ['status', 'statut', 'estado', 'situação', 'situacao'],
      promised_date: ['promised date', 'data de entrega', 'date livraison', 'delivery date', 'data entrega'],
      payment_terms: ['condicoes de pagamento', 'condições de pagamento', 'payment terms', 'payment term'],
      currency: ['currency', 'moeda', 'devise'],
      discount: ['desconto', 'discount', 'remise'],
      tax: ['total tax', 'total tva', 'imposto', 'tax'],
      subtotal: ['total ht', 'total (sem imposto)', 'total sem imposto', 'subtotal'],
      total: ['total ttc', 'total inc. tax', 'total'],
      notes: ['nota pública', 'nota publica', 'notes', 'note', 'observações', 'observacoes'],
      product_id: ['product id', 'id produto', 'id product'],
      product_code: ['product ref', 'ref produto', 'ref. produto', 'ref product'],
      sku: ['sku', 'ref.', 'ref', 'code'],
      qty: ['qty', 'quantity', 'quantidade', 'qte'],
      unit_price: [
        'unit price',
        'preco unit.',
        'preço unit.',
        'prix unitaire',
        'unit price (excl.)',
        'preco unit. (liq.)',
        'preço unit. (liq.)',
        'preco unitario',
        'preço unitário',
        'pu_ht',
        'price ht',
      ],
      line_discount: ['desconto linha', 'desconto da linha', 'discount percent', 'desconto %', 'remise percent', 'remise %'],
      description: ['description', 'descricao', 'descrição', 'label', 'libelle'],
      uom: ['unit', 'unidade', 'uom'],
    },
    invoices: {
      id: ['invoice id', 'id fatura', 'id', 'rowid'],
      code: ['invoice ref.', 'ref. fatura', 'ref da fatura', 'fatura', 'ref', 'referencia', 'referência'],
      number: ['invoice ref.', 'ref. fatura', 'ref da fatura', 'fatura', 'ref', 'numero', 'número', 'number'],
      customer_id: ['company id', 'id da empresa', 'socid', 'thirdparty id', 'id cliente'],
      customer_code: ['customer code', 'codigo de cliente', 'código de cliente', 'codigo do cliente', 'código cliente', 'thirdparty ref', 'ref cliente'],
      customer_name: ['company name', 'terceiro', 'company', 'socname', 'cliente'],
      total: [
        'total inc. tax',
        'total',
        'valor com impostos',
        'total ttc',
        'total incl',
        'total incl tax',
        'amount incl tax',
        'valor total',
        'montant',
      ],
      subtotal: ['total excl. tax', 'total sem imposto', 'total ht', 'total excl tax', 'subtotal'],
      tax: ['total tax', 'total do icms', 'total tva', 'tax', 'imposto'],
      status: ['invoice status', 'status da fatura', 'status', 'statut', 'situacao', 'situação'],
      paid: ['paid completely', 'pago completamente', 'pago', 'paye', 'paid'],
      issue_date: ['invoice date', 'data da fatura', 'datef', 'date invoice', 'data', 'date'],
      due_date: ['due date', 'data vencimento', 'data de vencimento', 'date_lim_reglement', 'vencimento'],
      close_date: ['date cloture', 'date clôture', 'close date', 'closing date'],
    },
    payments: {
      id: ['payment id', 'id pagamento', 'id', 'rowid'],
      code: ['payment ref.', 'ref. do pagamento', 'ref', 'referencia', 'referência'],
      invoice_id: ['invoice id', 'id fatura', 'fk_facture', 'facid'],
      invoice_ref: ['invoice ref.', 'ref. fatura', 'ref da fatura', 'invoice ref', 'ref facture', 'ref fatura'],
      amount: [
        'payment amount distributed on invoice',
        'valor do pagamento distribuido na fatura',
        'valor do pagamento distribuído na fatura',
        'payment amount',
        'valor pagamento',
        'valor do pagamento',
        'amount',
        'montant',
        'valor',
      ],
      paid_date: ['date of payment', 'data de pagamento', 'datep', 'paid at', 'data pagamento', 'date'],
      method: [
        'payment method label',
        'forma de pagamento etiqueta',
        'payment method code',
        'forma de pagamento codigo',
        'forma de pagamento código',
        'mode',
        'method',
        'forma',
      ],
    },
    creditNotes: {
      id: ['credit note id', 'id nota', 'id', 'rowid'],
      code: ['credit note ref.', 'ref. nota', 'ref nota', 'ref.', 'ref', 'referencia', 'referência'],
      invoice_id: ['invoice id', 'id fatura', 'fk_facture', 'facid'],
      invoice_ref: [
        'source invoice ref.',
        'ref. fatura origem',
        'ref fatura origem',
        'ref. fatura',
        'ref da fatura',
        'invoice ref',
        'ref facture',
      ],
      amount: ['amount', 'valor', 'total', 'montant', 'total ttc'],
      issue_date: ['date', 'data', 'invoice date', 'data da fatura', 'datef'],
      reason: ['reason', 'motivo', 'note', 'nota', 'note_public', 'obs'],
    },
    suppliers: {
      id: ['id', 'rowid'],
      code: [
        'supplier code',
        'codigo de fornecedor',
        'código de fornecedor',
        'codigo do fornecedor',
        'código do fornecedor',
        'code fournisseur',
        'code_fournisseur',
        'ref',
        'ref fornecedor',
        'referencia',
        'referência',
      ],
      name: [
        'company name',
        'terceiro',
        'fornecedor',
        'nom',
        'nome',
        'name',
        'razao social',
        'razão social',
        'third party name',
        'nome do terceiro',
      ],
      tax_id: [
        'professional id 1',
        'id profissional 1',
        'cnpj cpf',
        'cpf cnpj',
        'prof id 1',
        'idprof1',
        'siren',
        'siret',
        'cnpj',
        'cpf',
        'documento',
        'vat number',
      ],
      email: ['email', 'e mail', 'e-mail'],
      phone: ['phone', 'phone pro', 'phone_pro', 'telefone', 'telephone', 'téléfone', 'tel'],
      status: ['status', 'estado', 'statut', 'situacao', 'situação'],
      payment_terms: [
        'condicoes de pagamento',
        'condições de pagamento',
        'payment terms',
        'conditions de reglement',
        'condicoes reglement',
      ],
    },
    supplierBills: {
      id: ['id', 'rowid', 'id fatura fornecedor'],
      code: [
        'ref. fornecedor',
        'ref fornecedor',
        'ref. fatura fornecedor',
        'ref fatura fornecedor',
        'ref',
        'referencia',
        'referência',
      ],
      number: [
        'supplier invoice number',
        'numero fatura fornecedor',
        'número fatura fornecedor',
        'numero nota',
        'número nota',
        'invoice number',
        'number',
        'numero',
        'número',
      ],
      supplier_name: ['company name', 'fornecedor', 'terceiro', 'socname', 'nome', 'name'],
      total: ['total inc. tax', 'total', 'total ttc', 'valor com impostos', 'montant ttc', 'total incl tax'],
      status: ['status', 'estado', 'statut', 'situacao', 'situação', 'invoice status', 'status da fatura'],
      paid: ['paid completely', 'pago completamente', 'pago', 'paye', 'paid'],
      issue_date: ['invoice date', 'data da fatura', 'datef', 'date invoice', 'data', 'date', 'data emissao', 'data emissão'],
      due_date: ['due date', 'data vencimento', 'data de vencimento', 'date_lim_reglement', 'vencimento'],
      close_date: ['date cloture', 'date clôture', 'close date', 'closing date', 'data pagamento'],
    },
  },
  generic: {
    customers: {
      id: ['id'],
      code: ['code', 'ref'],
      name: ['name', 'legal_name', 'legal name', 'razao social', 'razão social', 'nome'],
      trade_name: ['trade_name', 'trade name', 'nome fantasia'],
      tax_id: ['tax_id', 'tax id', 'document'],
      email: ['email'],
      phone: ['phone'],
      line1: ['line1', 'address'],
      city: ['city'],
      region: ['region', 'state'],
      postal_code: ['postal_code', 'zip', 'cep'],
      country: ['country'],
    },
    contacts: {
      id: ['id'],
      code: ['code', 'ref'],
      name: ['name', 'full_name', 'full name'],
      email: ['email'],
      phone: ['phone'],
      account_id: ['account_id', 'customer_id'],
      account_code: ['account_code', 'customer_code'],
      account_name: ['account_name', 'customer_name'],
      job_title: ['job_title'],
      role: ['role'],
    },
    products: {
      id: ['id'],
      code: ['code'],
      sku: ['sku'],
      name: ['name', 'nome'],
      price: ['price', 'list_price'],
      uom: ['uom', 'unit', 'unidade'],
      category: ['category', 'categoria'],
      min_qty: ['min_qty', 'min stock', 'min_qty_alert'],
      cost: ['cost', 'cost_price', 'std_cost'],
    },
    stockBalances: {
      id: ['id'],
      code: ['code', 'ref'],
      sku: ['sku'],
      qty: ['qty', 'quantity', 'stock'],
      location: ['location', 'location_code', 'warehouse'],
      cost: ['cost', 'unit_cost'],
      reason: ['reason', 'note'],
    },
    locations: {
      id: ['id'],
      code: ['code', 'ref', 'warehouse'],
      name: ['name', 'label'],
    },
    quotes: {
      id: ['id'],
      code: ['code', 'ref'],
      number: ['number'],
      customer_id: ['customer_id', 'account_id'],
      customer_code: ['customer_code', 'account_code'],
      customer_name: ['customer_name', 'account_name'],
      contact_id: ['contact_id'],
      contact_code: ['contact_code'],
      status: ['status'],
      quote_date: ['quote_date', 'issued_on'],
      valid_until: ['valid_until', 'valid_until_date'],
      currency: ['currency'],
      discount: ['discount'],
      tax: ['tax'],
      subtotal: ['subtotal'],
      total: ['total'],
      notes: ['notes'],
      product_id: ['product_id'],
      product_code: ['product_code'],
      sku: ['sku', 'line_sku'],
      qty: ['qty', 'line_qty', 'quantity'],
      unit_price: ['unit_price', 'price'],
      line_discount: ['line_discount', 'discount_percent'],
      description: ['description', 'line_description'],
      uom: ['uom'],
    },
    orders: {
      id: ['id'],
      code: ['code', 'ref'],
      number: ['number'],
      quote_id: ['quote_id'],
      quote_ref: ['quote_ref'],
      customer_id: ['customer_id', 'account_id'],
      customer_code: ['customer_code', 'account_code'],
      customer_name: ['customer_name', 'account_name'],
      contact_id: ['contact_id'],
      contact_code: ['contact_code'],
      status: ['status'],
      promised_date: ['promised_date', 'delivery_date'],
      payment_terms: ['payment_terms'],
      currency: ['currency'],
      discount: ['discount'],
      tax: ['tax'],
      subtotal: ['subtotal'],
      total: ['total'],
      notes: ['notes'],
      product_id: ['product_id'],
      product_code: ['product_code'],
      sku: ['sku', 'line_sku'],
      qty: ['qty', 'line_qty', 'quantity'],
      unit_price: ['unit_price', 'price'],
      line_discount: ['line_discount', 'discount_percent'],
      description: ['description', 'line_description'],
      uom: ['uom'],
    },
    invoices: {
      id: ['id'],
      code: ['code', 'ref'],
      number: ['number'],
      customer_id: ['customer_id', 'client_id'],
      customer_code: ['customer_code', 'client_code'],
      customer_name: ['customer_name', 'client_name'],
      total: ['total'],
      subtotal: ['subtotal'],
      tax: ['tax'],
      status: ['status'],
      paid: ['paid'],
      issue_date: ['issue_date', 'issued_at'],
      due_date: ['due_date'],
      close_date: ['close_date', 'paid_at'],
    },
    payments: {
      id: ['id'],
      code: ['code', 'ref'],
      invoice_id: ['invoice_id'],
      invoice_ref: ['invoice_ref'],
      amount: ['amount'],
      paid_date: ['paid_date', 'paid_at'],
      method: ['method'],
    },
    creditNotes: {
      id: ['id'],
      code: ['code', 'ref'],
      invoice_id: ['invoice_id'],
      invoice_ref: ['invoice_ref', 'source_invoice_ref'],
      amount: ['amount'],
      issue_date: ['issue_date', 'issued_on'],
      reason: ['reason', 'notes'],
    },
    suppliers: {
      id: ['id'],
      code: ['code', 'ref'],
      name: ['name', 'legal_name', 'nome'],
      tax_id: ['tax_id', 'tax id', 'document'],
      email: ['email'],
      phone: ['phone'],
      status: ['status', 'active'],
      payment_terms: ['payment_terms', 'payment terms'],
    },
    supplierBills: {
      id: ['id'],
      code: ['code', 'ref'],
      number: ['number', 'document'],
      supplier_name: ['supplier_name', 'supplier', 'vendor_name'],
      total: ['total', 'amount'],
      status: ['status'],
      paid: ['paid'],
      issue_date: ['issue_date', 'issued_on'],
      due_date: ['due_date', 'due_on'],
      close_date: ['close_date', 'paid_at'],
    },
  },
};

const ENTITY_FIELDS: Record<EntityId, FieldId[]> = {
  customers: ['id', 'code', 'name', 'trade_name', 'tax_id', 'email', 'phone', 'line1', 'city', 'region', 'postal_code', 'country'],
  contacts: ['id', 'code', 'name', 'email', 'phone', 'account_id', 'account_code', 'account_name', 'job_title', 'role'],
  products: ['id', 'code', 'sku', 'name', 'price', 'uom', 'category', 'min_qty', 'cost'],
  locations: ['id', 'code', 'name'],
  stockBalances: ['id', 'code', 'sku', 'qty', 'location', 'cost', 'reason'],
  suppliers: ['id', 'code', 'name', 'tax_id', 'email', 'phone', 'status', 'payment_terms'],
  quotes: [
    'id',
    'code',
    'number',
    'customer_id',
    'customer_code',
    'customer_name',
    'contact_id',
    'contact_code',
    'status',
    'quote_date',
    'valid_until',
    'currency',
    'discount',
    'tax',
    'subtotal',
    'total',
    'notes',
    'product_id',
    'product_code',
    'sku',
    'qty',
    'unit_price',
    'line_discount',
    'description',
    'uom',
  ],
  orders: [
    'id',
    'code',
    'number',
    'quote_id',
    'quote_ref',
    'customer_id',
    'customer_code',
    'customer_name',
    'contact_id',
    'contact_code',
    'status',
    'promised_date',
    'payment_terms',
    'currency',
    'discount',
    'tax',
    'subtotal',
    'total',
    'notes',
    'product_id',
    'product_code',
    'sku',
    'qty',
    'unit_price',
    'line_discount',
    'description',
    'uom',
  ],
  invoices: ['id', 'code', 'number', 'customer_id', 'customer_code', 'customer_name', 'total', 'subtotal', 'tax', 'status', 'paid', 'issue_date', 'due_date', 'close_date'],
  payments: ['id', 'code', 'invoice_id', 'invoice_ref', 'amount', 'paid_date', 'method'],
  creditNotes: ['id', 'code', 'invoice_id', 'invoice_ref', 'amount', 'issue_date', 'reason'],
  supplierBills: ['id', 'code', 'number', 'supplier_name', 'total', 'status', 'paid', 'issue_date', 'due_date', 'close_date'],
};

export const FIELD_LABEL: Record<FieldId, string> = {
  get id() { return t("External ID"); },
  get code() { return t("Code"); },
  get name() { return t("Name"); },
  get trade_name() { return t("Trade name"); },
  get tax_id() { return t("Document"); },
  get email() { return t("E-mail"); },
  get phone() { return t("Phone"); },
  get line1() { return t("Address"); },
  get city() { return t("City"); },
  get region() { return t("State"); },
  get postal_code() { return t("Postal code"); },
  get country() { return t("Country"); },
  get account_id() { return t("Company ID"); },
  get account_code() { return t("Company code"); },
  get account_name() { return t("Company name"); },
  get job_title() { return t("Job title"); },
  get role() { return t("Role"); },
  get sku() { return t("SKU"); },
  get price() { return t("Price"); },
  get uom() { return t("Unit"); },
  get category() { return t("Category"); },
  get min_qty() { return t("Minimum stock"); },
  get cost() { return t("Cost"); },
  get customer_id() { return t("Customer ID"); },
  get customer_code() { return t("Customer code"); },
  get customer_name() { return t("Customer name"); },
  get number() { return t("Invoice number"); },
  get total() { return t("Total"); },
  get subtotal() { return t("Subtotal"); },
  get tax() { return t("Tax"); },
  get status() { return t("Status"); },
  get paid() { return t("Paid (flag)"); },
  get issue_date() { return t("Issue date"); },
  get due_date() { return t("Due date"); },
  get close_date() { return t("Close date"); },
  get invoice_id() { return t("Invoice ID"); },
  get invoice_ref() { return t("Invoice ref."); },
  get amount() { return t("Amount"); },
  get paid_date() { return t("Payment date"); },
  get method() { return t("Payment method"); },
  get payment_terms() { return t("Payment terms"); },
  get supplier_name() { return t("Supplier name"); },
  get qty() { return t("Quantity"); },
  get location() { return t("Stock location"); },
  get reason() { return t("Reason"); },
  get quote_id() { return t("Quote ID"); },
  get quote_ref() { return t("Quote ref."); },
  get quote_date() { return t("Quote date"); },
  get valid_until() { return t("Validity"); },
  get promised_date() { return t("Delivery date"); },
  get currency() { return t("Currency"); },
  get discount() { return t("Discount"); },
  get notes() { return t("Notes"); },
  get unit_price() { return t("Unit price (line)"); },
  get line_discount() { return t("Line discount (%)"); },
  get product_id() { return t("Product ID (line)"); },
  get product_code() { return t("Product code (line)"); },
  get description() { return t("Line description"); },
  get contact_id() { return t("Contact ID"); },
  get contact_code() { return t("Contact code"); },
};

export function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** UTF-8 strict, fallback windows-1252 (Dolibarr “CSV ISO-8859-1”). */
export function decodeCsv(buf: ArrayBuffer): string {
  try {
    return stripBom(new TextDecoder('utf-8', { fatal: true }).decode(buf));
  } catch {
    return stripBom(new TextDecoder('windows-1252').decode(buf));
  }
}

function dolibarrCell(s: string): string {
  const t = s.replace(/\\n/g, ' ').trim();
  return t === 'NULL' || t === 'null' ? '' : t;
}

function payloadFingerprint(payload: Record<string, unknown> | undefined, fields: Record<string, string>): string {
  return JSON.stringify(payload ?? fields);
}

/** Conta delimitadores só na primeira linha (fora de aspas). */
export function detectDelimiterFromHeader(line: string): ',' | ';' {
  let semi = 0;
  let comma = 0;
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        i += 1;
        continue;
      }
      if (ch === '"') inQuotes = false;
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === ';') semi += 1;
    else if (ch === ',') comma += 1;
  }
  return semi > comma ? ';' : ',';
}

function normHeader(h: string): string {
  return h
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const DISTRIBUTED_AMOUNT_HEADERS = new Set(
  ['payment amount distributed on invoice', 'valor do pagamento distribuido na fatura'].map(normHeader),
);

function isDistributedAmountColumn(header: string | null): boolean {
  return header != null && DISTRIBUTED_AMOUNT_HEADERS.has(normHeader(header));
}

const EMAIL_FORMAT_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function pushEmailFormatError(email: string, messages: RowMessage[]): void {
  const e = email.trim();
  if (e && !EMAIL_FORMAT_RE.test(e)) messages.push({ level: 'error', text: t("Invalid e-mail") });
}

function prepareCsvParse(raw: string): { slice: string; headerLine: number; delimiter: ',' | ';' } | null {
  let pos = 0;
  let lineNo = 1;
  let sepDelimiter: ',' | ';' | null = null;
  while (pos <= raw.length) {
    const lineEnd = raw.indexOf('\n', pos);
    const line = lineEnd < 0 ? raw.slice(pos) : raw.slice(pos, lineEnd);
    const trimmed = line.trim();
    const sepMatch = /^sep=(.)$/i.exec(trimmed);
    if (sepMatch) {
      if (sepMatch[1] === ',' || sepMatch[1] === ';') sepDelimiter = sepMatch[1];
      lineNo += 1;
      if (lineEnd < 0) return null;
      pos = lineEnd + 1;
      continue;
    }
    if (trimmed === '') {
      lineNo += 1;
      if (lineEnd < 0) return null;
      pos = lineEnd + 1;
      continue;
    }
    const delimiter = sepDelimiter ?? detectDelimiterFromHeader(line);
    return { slice: raw.slice(pos), headerLine: lineNo, delimiter };
  }
  return null;
}

export function parseCsv(text: string): CsvTable {
  const raw = stripBom(text.replace(/\r\n/g, '\n').replace(/\r/g, '\n'));
  if (!raw.trim()) return { headers: [], rows: [], rowLines: [], delimiter: ',' };
  const prep = prepareCsvParse(raw);
  if (!prep) return { headers: [], rows: [], rowLines: [], delimiter: ',' };
  const { slice, headerLine, delimiter } = prep;
  if (!slice.trim()) return { headers: [], rows: [], rowLines: [], delimiter };
  const rows: string[][] = [];
  const bodyLines: number[] = [];
  let fileLine = headerLine;
  let rowStartLine = headerLine;
  let row: string[] = [];
  let cell = '';
  let i = 0;
  let inQuotes = false;
  let quoteOpenLine: number | undefined;
  let unclosedQuoteLine: number | undefined;
  const pushCompletedRow = () => {
    const isHeader = rows.length === 0;
    const nonEmpty = row.some((c) => c.trim() !== '');
    if (isHeader) rows.push(row);
    else if (nonEmpty) {
      rows.push(row);
      bodyLines.push(rowStartLine);
    }
    fileLine += 1;
    rowStartLine = fileLine;
    row = [];
  };
  while (i < slice.length) {
    const ch = slice[i];
    if (inQuotes) {
      if (ch === '"') {
        if (slice[i + 1] === '"') {
          cell += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      if (ch === '\n') fileLine += 1;
      cell += ch;
      i += 1;
      continue;
    }
    if (ch === '"' && cell.trim() === '') {
      inQuotes = true;
      quoteOpenLine = fileLine;
      i += 1;
      continue;
    }
    if (ch === delimiter) {
      row.push(cell);
      cell = '';
      i += 1;
      continue;
    }
    if (ch === '\n') {
      row.push(cell);
      cell = '';
      pushCompletedRow();
      i += 1;
      continue;
    }
    cell += ch;
    i += 1;
  }
  row.push(cell);
  if (row.length > 1 || row[0]?.trim() !== '' || rows.length === 0) pushCompletedRow();
  if (inQuotes && quoteOpenLine !== undefined) unclosedQuoteLine = quoteOpenLine;
  const headers = rows.length ? rows[0].map((h) => h.trim()) : [];
  const body = rows.slice(1);
  return { headers, rows: body, rowLines: bodyLines, delimiter, unclosedQuoteLine };
}

function pickColumn(headers: string[], aliases: string[], override: string | undefined): string | null {
  if (override !== undefined) {
    if (override === '') return null;
    const o = headers.find((h) => h === override);
    return o ?? null;
  }
  const normMap = new Map(headers.map((h) => [normHeader(h), h]));
  for (const a of aliases) {
    const hit = normMap.get(normHeader(a));
    if (hit) return hit;
  }
  return null;
}

export function buildColumnMap(
  preset: PresetId,
  entity: EntityId,
  headers: string[],
  overrides?: Partial<Record<FieldId, string>>,
): Record<FieldId, string | null> {
  const aliases = FIELD_ALIASES[preset][entity];
  const out = {} as Record<FieldId, string | null>;
  for (const field of ENTITY_FIELDS[entity]) {
    const list = aliases[field] ?? [field.replace(/_/g, ' ')];
    out[field] = pickColumn(headers, list, overrides?.[field]);
  }
  return out;
}

function parseIsoOffset(tail: string | undefined): number | null | 'bad' {
  if (tail === undefined || tail === '') return null;
  if (tail === 'Z') return 0;
  const om = /^([+-])(\d{2}):?(\d{2})$/.exec(tail);
  if (!om) return 'bad';
  if (+om[2] > 14 || +om[3] > 59) return 'bad';
  const sign = om[1] === '+' ? 1 : -1;
  return sign * (parseInt(om[2], 10) * 60 + parseInt(om[3], 10));
}

function isoUtcFromParts(y: number, m: number, d: number, hh: number, mm: number, ss: number, offsetMin: number | null): string {
  if (offsetMin === null) return `${pad(y)}-${pad(m)}-${pad(d)}T${pad(hh)}:${pad(mm)}:${pad(ss)}Z`;
  const utcMs = Date.UTC(y, m - 1, d, hh, mm, ss) - offsetMin * 60_000;
  const u = new Date(utcMs);
  return `${pad(u.getUTCFullYear())}-${pad(u.getUTCMonth() + 1)}-${pad(u.getUTCDate())}T${pad(u.getUTCHours())}:${pad(u.getUTCMinutes())}:${pad(u.getUTCSeconds())}Z`;
}

export function parseDate(raw: string | undefined): { ok: true; iso: string } | { ok: false; reason: string } {
  const s = (raw ?? '').trim();
  if (!s) return { ok: false, reason: t("Empty date") };
  const isoDay =
    /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?(Z|[+-]\d{2}:?\d{2})?$/.exec(s);
  if (isoDay) {
    const y = +isoDay[1];
    const m = +isoDay[2];
    const d = +isoDay[3];
    if (!validYmd(y, m, d)) return { ok: false, reason: t("Invalid date") };
    const hh = +(isoDay[4] ?? 0);
    const mm = +(isoDay[5] ?? 0);
    const ss = +(isoDay[6] ?? 0);
    if (y < 1000 || hh > 23 || mm > 59 || ss > 59) return { ok: false, reason: t("Invalid date") };
    const off = parseIsoOffset(isoDay[7]);
    if (off === 'bad') return { ok: false, reason: t("Unrecognized date format") };
    return { ok: true, iso: isoUtcFromParts(y, m, d, hh, mm, ss, off) };
  }
  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  if (br) {
    const d = +br[1];
    const m = +br[2];
    const y = +br[3];
    if (!validYmd(y, m, d)) return { ok: false, reason: t("Invalid date") };
    const hh = +(br[4] ?? 0);
    const mm = +(br[5] ?? 0);
    const ss = +(br[6] ?? 0);
    if (hh > 23 || mm > 59 || ss > 59) return { ok: false, reason: t("Invalid date") };
    return { ok: true, iso: `${pad(y)}-${pad(m)}-${pad(d)}T${pad(hh)}:${pad(mm)}:${pad(ss)}Z` };
  }
  return { ok: false, reason: t("Unrecognized date format") };
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function validYmd(y: number, m: number, d: number): boolean {
  if (y < 1000 || m < 1 || m > 12 || d < 1) return false;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return d <= last;
}

function roundFracHalfUp(fracDigits: string): { cents: string; carry: bigint } {
  const frac = fracDigits || '';
  if (frac.length <= 2) return { cents: frac.padEnd(2, '0').slice(0, 2), carry: 0n };
  const third = frac[2];
  let two = frac.slice(0, 2);
  if (third >= '5') {
    const n = BigInt(two) + 1n;
    if (n >= 100n) return { cents: '00', carry: 1n };
    two = n.toString().padStart(2, '0');
  }
  return { cents: two, carry: 0n };
}

function moneyToMinorUnits(intPart: string, fracDigits: string, neg: boolean): { ok: true; minor: number } | { ok: false; reason: string } {
  if (!/^\d*$/.test(intPart) || !/^\d*$/.test(fracDigits)) return { ok: false, reason: t("Invalid amount") };
  const { cents, carry } = roundFracHalfUp(fracDigits);
  const whole = (BigInt(intPart || '0') + carry).toString();
  const minor = BigInt(whole) * 100n + BigInt(cents);
  const n = Number(minor);
  if (!Number.isSafeInteger(n)) return { ok: false, reason: t("Amount too large") };
  return { ok: true, minor: neg ? -n : n };
}

function stripMoneyDecorations(s: string): string {
  return s
    .replace(/\u00a0/g, '')
    .replace(/\s/g, '')
    .replace(/r\$/gi, '')
    .replace(/[€£$]/g, '');
}

function shapeMoneyBody(s: string): { ok: true; neg: boolean; body: string } | { ok: false } {
  let body = s;
  let neg = false;
  if (body.startsWith('(')) {
    if (!body.endsWith(')') || body.length < 2) return { ok: false };
    body = body.slice(1, -1);
    neg = true;
  }
  if (body.startsWith('-')) {
    body = body.slice(1);
    neg = true;
    if (body.startsWith('-')) return { ok: false };
  }
  if (/[-()]/.test(body)) return { ok: false };
  if (!/^[\d.,]+$/.test(body)) return { ok: false };
  if (/^[.,]|[.,]$/.test(body)) return { ok: false };
  if (!/\d/.test(body)) return { ok: false };
  return { ok: true, neg, body };
}

function parseSingleSeparatorAmount(s: string, sep: ',' | '.'): { ok: true; minor: number } | { ok: false; reason: string } {
  const parts = s.split(sep);
  if (parts.length === 1) return moneyToMinorUnits(parts[0], '', false);
  if (parts.length > 2) {
    const joined = parts.join('');
    return moneyToMinorUnits(joined, '', false);
  }
  const before = parts[0];
  const after = parts[1];
  if (after.length === 3 && /^\d{1,3}$/.test(before) && before !== '0' && before !== '000') {
    return moneyToMinorUnits(before + after, '', false);
  }
  return moneyToMinorUnits(before, after, false);
}

function parseMinQty(raw: string | undefined): { ok: true; qty: number | null } | { ok: false; reason: string } {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return { ok: true, qty: null };
  const normalized = trimmed.replace(',', '.');
  const n = Number(normalized);
  if (!Number.isFinite(n)) return { ok: false, reason: t("Invalid minimum stock") };
  if (n < 0) return { ok: false, reason: t("Negative minimum stock") };
  return { ok: true, qty: n };
}

export function parseMoneyToMinor(raw: string | undefined): { ok: true; minor: number } | { ok: false; reason: string } {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return { ok: false, reason: t("Empty amount") };
  const stripped = stripMoneyDecorations(trimmed);
  if (!stripped) return { ok: false, reason: t("Invalid amount") };
  const shaped = shapeMoneyBody(stripped);
  if (!shaped.ok) return { ok: false, reason: t("Invalid amount") };
  let s = shaped.body;
  const neg = shaped.neg;
  const hasComma = s.includes(',');
  const hasDot = s.includes('.');
  if (hasComma && hasDot) {
    const lastComma = s.lastIndexOf(',');
    const lastDot = s.lastIndexOf('.');
    if (lastComma > lastDot) {
      const intPart = s.slice(0, lastComma).replace(/[.,]/g, '');
      const frac = s.slice(lastComma + 1);
      return moneyToMinorUnits(intPart, frac, neg);
    }
    const intPart = s.slice(0, lastDot).replace(/[.,]/g, '');
    const frac = s.slice(lastDot + 1);
    return moneyToMinorUnits(intPart, frac, neg);
  }
  if (hasComma) {
    const r = parseSingleSeparatorAmount(s, ',');
    if (!r.ok) return r;
    return { ok: true, minor: neg ? -r.minor : r.minor };
  }
  if (hasDot) {
    const r = parseSingleSeparatorAmount(s, '.');
    if (!r.ok) return r;
    return { ok: true, minor: neg ? -r.minor : r.minor };
  }
  return moneyToMinorUnits(s, '', neg);
}

function rowValue(table: CsvTable, map: Record<FieldId, string | null>, field: FieldId, line: string[]): string {
  const col = map[field];
  if (!col) return '';
  const idx = table.headers.indexOf(col);
  if (idx < 0) return '';
  return (line[idx] ?? '').trim();
}

export function deriveStableKey(_entity: EntityId, fields: Record<string, string>): string | null {
  const id = fields.id?.trim();
  if (id) return id;
  const code = fields.code?.trim();
  if (code) return code;
  const name = fields.name?.trim();
  if (name) return name;
  return null;
}

export function makeExternalRef(entity: EntityId, key: string): string {
  return `dolibarr:${ENTITY_NS[entity]}:${key}`;
}

/** Slug for inventory location codes (A–Z, 0–9, hyphen; max 24). */
export function importLocationCode(raw: string): string {
  const slug = raw
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, '-')
    .slice(0, 24)
    .replace(/^-+|-+$/g, '');
  return slug;
}

function emptyStats(): ImportPlan['stats'] {
  return {
    customers: { new: 0, existing: 0, warnings: 0, errors: 0 },
    contacts: { new: 0, existing: 0, warnings: 0, errors: 0 },
    products: { new: 0, existing: 0, warnings: 0, errors: 0 },
    locations: { new: 0, existing: 0, warnings: 0, errors: 0 },
    stockBalances: { new: 0, existing: 0, warnings: 0, errors: 0 },
    suppliers: { new: 0, existing: 0, warnings: 0, errors: 0 },
    quotes: { new: 0, existing: 0, warnings: 0, errors: 0 },
    orders: { new: 0, existing: 0, warnings: 0, errors: 0 },
    invoices: { new: 0, existing: 0, warnings: 0, errors: 0 },
    payments: { new: 0, existing: 0, warnings: 0, errors: 0 },
    creditNotes: { new: 0, existing: 0, warnings: 0, errors: 0 },
    supplierBills: { new: 0, existing: 0, warnings: 0, errors: 0 },
  };
}

function normLabel(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const INVOICE_STATUS_LABEL: Record<number, Set<string>> = {
  0: new Set(['rascunho', 'draft', 'brouillon']),
  1: new Set(['nao pago', 'nao paga', 'unpaid', 'validada', 'validated', 'aberta', 'open', 'em aberto', 'issued']),
  2: new Set(['pago', 'paga', 'paid', 'paye', 'payee', 'closed', 'encerrada']),
  3: new Set(['abandonada', 'abandoned', 'cancelada', 'cancelled', 'canceled', 'void', 'anulada']),
};

export function mapInvoiceStatus(raw: string, paidFlag: string): { dolibarr_status?: number; error?: string } {
  const p = paidFlag.trim().toLowerCase();
  const paid = ['1', 'yes', 'sim', 's', 'y', 'true', 'pago', 'paid', 'oui'].includes(p);
  const v = raw.trim();
  const n = normLabel(v);
  if (/^\d+$/.test(v)) {
    const num = +v;
    if (num >= 0 && num <= 3) {
      if (paid && num < 2) return { dolibarr_status: 2 };
      return { dolibarr_status: num };
    }
    return { error: t("Invalid numeric status (use 0–3)") };
  }
  if (!n && paid) return { dolibarr_status: 2 };
  if (!n) return { error: t("Missing invoice status") };
  for (const [code, labels] of Object.entries(INVOICE_STATUS_LABEL)) {
    if (labels.has(n)) return { dolibarr_status: +code };
  }
  return { error: t('Unrecognized status: {{value}}', { value: raw }) };
}

const SUPPLIER_ACTIVE_TRUE = new Set(['active', 'ativo', '1', 'open', 'aberta', 'aberto']);
const SUPPLIER_ACTIVE_FALSE = new Set(['inactive', 'inativo', '0', 'closed', 'encerrado', 'encerrada']);

export function mapSupplierActive(raw: string): { active?: boolean; error?: string } {
  const n = normLabel(raw);
  if (!n) return { active: true };
  if (SUPPLIER_ACTIVE_TRUE.has(n)) return { active: true };
  if (SUPPLIER_ACTIVE_FALSE.has(n)) return { active: false };
  return { error: t('Unrecognized status: {{value}}', { value: raw }) };
}

const SUPPLIER_BILL_DRAFT = new Set(['rascunho', 'draft', 'brouillon']);
const SUPPLIER_BILL_CANCELLED = new Set([
  'abandonada',
  'abandoned',
  'cancelada',
  'cancelled',
  'canceled',
  'void',
  'anulada',
]);
const SUPPLIER_BILL_PAID = new Set(['pago', 'paga', 'paid', 'paye', 'payee', 'closed', 'encerrada']);
const SUPPLIER_BILL_OPEN = new Set([
  'nao pago',
  'nao paga',
  'unpaid',
  'validada',
  'validated',
  'aberta',
  'open',
  'em aberto',
  'issued',
]);

export function mapSupplierBillStatus(raw: string, paidFlag: string): { status?: 'open' | 'paid'; error?: string } {
  const p = paidFlag.trim().toLowerCase();
  const paid = ['1', 'yes', 'sim', 's', 'y', 'true', 'pago', 'paid', 'oui'].includes(p);
  const v = raw.trim();
  const n = normLabel(v);
  if (/^\d+$/.test(v)) {
    const num = +v;
    if (num === 0) return { error: t("Draft not supported") };
    if (num === 3) return { error: t("Cancelled account not supported") };
    if (paid || num === 2) return { status: 'paid' };
    if (num === 1) return { status: 'open' };
    return { error: t("Invalid numeric status (use 0–3)") };
  }
  if (!n && paid) return { status: 'paid' };
  if (!n) return { error: t("Missing account status") };
  if (SUPPLIER_BILL_DRAFT.has(n)) return { error: t("Draft not supported") };
  if (SUPPLIER_BILL_CANCELLED.has(n)) return { error: t("Cancelled account not supported") };
  if (SUPPLIER_BILL_PAID.has(n) || paid) return { status: 'paid' };
  if (SUPPLIER_BILL_OPEN.has(n)) return { status: 'open' };
  return { error: t('Unrecognized status: {{value}}', { value: raw }) };
}

export function parseCountry(raw: string): { code: string; warning?: string } {
  const s = raw.trim();
  if (!s) return { code: '' };
  const compact = normLabel(s).replace(/\s+/g, '');
  if (compact === 'brasil' || compact === 'brazil') return { code: 'BR' };
  if (/^[a-z]{2}$/i.test(s)) return { code: s.toUpperCase() };
  return { code: '', warning: t('Ignored country: {{value}}', { value: raw }) };
}

export function mapRole(raw: string): string {
  const t = raw.trim().toLowerCase();
  if (!t) return '';
  if (t.includes('compra') || t.includes('buyer')) return 'buyer';
  if (t.includes('finan')) return 'finance';
  if (t.includes('obra') || t.includes('site')) return 'site';
  if (t.includes('arquit')) return 'architect';
  return '';
}

export function mapPayMethod(raw: string): string {
  const t = raw.trim().toLowerCase();
  if (!t) return '';
  if (t === 'vir') return 'transfer';
  if (t === 'cb') return 'card';
  if (t === 'liq') return 'cash';
  if (t === 'chq' || t.includes('cheque') || t.includes('check')) return 'other';
  if (t.includes('pix')) return 'pix';
  if (t.includes('boleto')) return 'boleto';
  if (t.includes('card') || t.includes('cartao') || t.includes('cartão')) return 'card';
  if (t.includes('cash') || t.includes('dinheiro') || t.includes('especie')) return 'cash';
  if (t.includes('transf') || t.includes('bank') || t.includes('deposito')) return 'transfer';
  return '';
}

function taxIdType(tax: string): string {
  const digits = tax.replace(/\D/g, '');
  if (digits.length === 14) return 'cnpj';
  if (digits.length === 11) return 'cpf';
  return 'other';
}

const QTY_RE = /^(?:\d+)(?:\.\d{1,4})?$/;

export function parseImportQty(raw: string | undefined): { ok: true; qty: string } | { ok: false; reason: string } {
  const trimmed = (raw ?? '').trim().replace(',', '.');
  if (!trimmed) return { ok: false, reason: t("Quantity required") };
  if (!QTY_RE.test(trimmed)) return { ok: false, reason: t("Invalid quantity") };
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n <= 0) return { ok: false, reason: t("Quantity must be positive") };
  const normalized = trimmed.includes('.') ? trimmed.replace(/\.?0+$/, '').replace(/\.$/, '') : trimmed;
  return { ok: true, qty: normalized.includes('.') ? normalized : trimmed };
}

function parseDiscountBp(raw: string): { ok: true; bp: number } | { ok: false } {
  const t = raw.trim().replace('%', '').replace(',', '.');
  if (!t) return { ok: true, bp: 0 };
  if (!/^\d+(\.\d+)?$/.test(t)) return { ok: false };
  const pct = Number(t);
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) return { ok: false };
  return { ok: true, bp: Math.round(pct * 100) };
}

function dateToYmd(iso: string): string {
  return iso.slice(0, 10);
}

const QUOTE_STATUS_LABEL: Record<string, Set<string>> = {
  draft: new Set(['rascunho', 'draft', 'brouillon']),
  sent: new Set(['validada', 'enviada', 'sent', 'validated', 'validee']),
  accepted: new Set(['assinada', 'aceita', 'accepted', 'faturada', 'signed']),
  declined: new Set(['nao assinada', 'não assinada', 'recusada', 'declined', 'refused']),
};

export function mapQuoteStatus(raw: string): { status?: string; error?: string } {
  const v = raw.trim();
  const n = normLabel(v);
  if (/^-?\d+$/.test(v)) {
    const num = +v;
    if (num === -1) return { status: 'declined' };
    if (num === 0) return { status: 'draft' };
    if (num === 1) return { status: 'sent' };
    if (num === 2 || num === 4) return { status: 'accepted' };
    if (num === 3) return { status: 'declined' };
    return { error: t("Invalid numeric status") };
  }
  if (!n) return { status: 'draft' };
  for (const [status, labels] of Object.entries(QUOTE_STATUS_LABEL)) {
    if (labels.has(n)) return { status };
  }
  return { error: t('Unrecognized status: {{value}}', { value: raw }) };
}

const ORDER_STATUS_LABEL: Record<string, Set<string>> = {
  cancelled: new Set(['cancelada', 'cancelled', 'canceled', 'anulada']),
  draft: new Set(['rascunho', 'draft', 'brouillon']),
  confirmed: new Set(['validada', 'confirmada', 'confirmed', 'validated']),
  in_fulfillment: new Set(['em processo', 'in process', 'in_fulfillment', 'processing', 'processamento']),
  shipped: new Set(['enviada', 'enviado', 'shipped', 'expedida']),
  delivered: new Set(['entregue', 'delivered', 'livree', 'livré']),
  closed: new Set(['fechada', 'closed', 'fermee', 'fermé']),
};

export function mapOrderStatus(raw: string): { status?: string; error?: string } {
  const v = raw.trim();
  const n = normLabel(v);
  if (/^-?\d+$/.test(v)) {
    const num = +v;
    if (num === -1) return { status: 'cancelled' };
    if (num === 0) return { status: 'draft' };
    if (num === 1) return { status: 'confirmed' };
    if (num === 2) return { status: 'in_fulfillment' };
    if (num === 3) return { status: 'delivered' };
    return { error: t("Invalid numeric status") };
  }
  if (!n) return { status: 'draft' };
  for (const [status, labels] of Object.entries(ORDER_STATUS_LABEL)) {
    if (labels.has(n)) return { status };
  }
  return { error: t('Unrecognized status: {{value}}', { value: raw }) };
}

function fieldTrim(fields: Record<string, string>, key: string): string {
  return (fields[key] ?? '').trim();
}

function documentHeaderKey(entity: 'quotes' | 'orders', fields: Record<string, string>): string {
  return JSON.stringify({
    status: normLabel(fieldTrim(fields, 'status')),
    customer_id: fieldTrim(fields, 'customer_id'),
    customer_code: normLabel(fieldTrim(fields, 'customer_code')),
    customer_name: normLabel(fieldTrim(fields, 'customer_name')),
    quote_date: entity === 'quotes' ? fieldTrim(fields, 'quote_date') : '',
    valid_until: entity === 'quotes' ? fieldTrim(fields, 'valid_until') : '',
    promised_date: entity === 'orders' ? fieldTrim(fields, 'promised_date') : '',
    currency: normLabel(fieldTrim(fields, 'currency')),
    discount: fieldTrim(fields, 'discount'),
    tax: fieldTrim(fields, 'tax'),
    notes: fieldTrim(fields, 'notes'),
    number: fieldTrim(fields, 'number'),
    payment_terms: entity === 'orders' ? fieldTrim(fields, 'payment_terms') : '',
    quote_id: entity === 'orders' ? fieldTrim(fields, 'quote_id') : '',
    quote_ref: entity === 'orders' ? fieldTrim(fields, 'quote_ref') : '',
  });
}

type SalesLine = Record<string, string>;

function productLineRef(
  refs: RefBundle,
  fields: Record<string, string>,
): { sku?: string; product_external_ref?: string } | null {
  const skuRaw = fields.sku.trim();
  const prodId = fields.product_id.trim();
  const prodCode = fields.product_code.trim();
  const keys = [prodId, prodCode, skuRaw].filter(Boolean);
  for (const k of keys) {
    const pref = makeExternalRef('products', k);
    if (refs.salesProduct[pref]) return { product_external_ref: pref };
  }
  // Dolibarr product ref is the SKU of products imported by this app.
  if (skuRaw || prodCode) return { sku: skuRaw || prodCode };
  if (prodId) return { product_external_ref: makeExternalRef('products', prodId) };
  return null;
}

type Resolver = {
  refs: RefBundle;
  runCustomerById: Record<string, string>;
  runCustomerByCode: Record<string, string>;
  runCustomerByName: Record<string, string>;
  runInvoiceById: Record<string, string>;
  runInvoiceByRef: Record<string, string>;
  runQuoteById: Record<string, string>;
  runQuoteByRef: Record<string, string>;
};

function resolveAccountRef(r: Resolver, fields: Record<string, string>): string | null {
  const aid = fields.account_id?.trim() || fields.customer_id?.trim();
  if (aid) {
    const key = makeExternalRef('customers', aid);
    if (r.refs.salesAccount[key] || r.refs.billingClient[key]) return key;
    const runKey = r.runCustomerById[aid];
    if (runKey) return runKey;
  }
  const code = fields.account_code?.trim() || fields.customer_code?.trim();
  if (code) {
    const runKey = r.runCustomerByCode[code.toLowerCase()];
    if (runKey) return runKey;
    const key = makeExternalRef('customers', code);
    if (r.refs.salesAccount[key] || r.refs.billingClient[key]) return key;
  }
  const name = fields.account_name?.trim() || fields.customer_name?.trim();
  if (name) {
    const runKey = r.runCustomerByName[name.toLowerCase()];
    if (runKey) return runKey;
  }
  return null;
}

function resolveInvoiceRef(r: Resolver, fields: Record<string, string>): string | null {
  const iid = fields.invoice_id?.trim();
  if (iid) {
    const key = makeExternalRef('invoices', iid);
    if (r.refs.billingInvoice[key]) return key;
    const runKey = r.runInvoiceById[iid];
    if (runKey) return runKey;
  }
  const ref = fields.invoice_ref?.trim();
  if (ref) {
    const runKey = r.runInvoiceByRef[ref.toLowerCase()];
    if (runKey) return runKey;
    const key = makeExternalRef('invoices', ref);
    if (r.refs.billingInvoice[key]) return key;
  }
  return null;
}

function resolveQuoteRef(r: Resolver, fields: Record<string, string>): string | null {
  const qid = fields.quote_id?.trim();
  if (qid) {
    const key = makeExternalRef('quotes', qid);
    if (r.refs.salesQuote[key]) return key;
    const runKey = r.runQuoteById[qid];
    if (runKey) return runKey;
  }
  const qref = fields.quote_ref?.trim();
  if (qref) {
    const runKey = r.runQuoteByRef[qref.toLowerCase()];
    if (runKey) return runKey;
    const key = makeExternalRef('quotes', qref);
    if (r.refs.salesQuote[key]) return key;
  }
  return null;
}

function resolveContactRef(r: Resolver, fields: Record<string, string>): string | null {
  const cid = fields.contact_id?.trim();
  if (cid) {
    const key = makeExternalRef('contacts', cid);
    if (r.refs.salesContact[key]) return key;
  }
  const code = fields.contact_code?.trim();
  if (code) {
    const key = makeExternalRef('contacts', code);
    if (r.refs.salesContact[key]) return key;
  }
  return null;
}

export type BuildInput = {
  preset: PresetId;
  tables: Partial<Record<EntityId, CsvTable>>;
  overrides?: ColumnOverrides;
  refs: RefBundle;
};

export function buildPlan(input: BuildInput): ImportPlan {
  const stats = emptyStats();
  const columnMap = {} as Record<EntityId, Record<FieldId, string | null>>;
  const planned: PlannedRow[] = [];
  const seenFingerprints: Record<EntityId, Map<string, string>> = {
    customers: new Map(),
    contacts: new Map(),
    products: new Map(),
    locations: new Map(),
    stockBalances: new Map(),
    suppliers: new Map(),
    quotes: new Map(),
    orders: new Map(),
    invoices: new Map(),
    payments: new Map(),
    creditNotes: new Map(),
    supplierBills: new Map(),
  };
  const runCustomerById: Record<string, string> = {};
  const runCustomerByCode: Record<string, string> = {};
  const runCustomerByName: Record<string, string> = {};
  const runInvoiceById: Record<string, string> = {};
  const runInvoiceByRef: Record<string, string> = {};
  const runQuoteById: Record<string, string> = {};
  const runQuoteByRef: Record<string, string> = {};

  const resolver: Resolver = {
    refs: input.refs,
    runCustomerById,
    runCustomerByCode,
    runCustomerByName,
    runInvoiceById,
    runInvoiceByRef,
    runQuoteById,
    runQuoteByRef,
  };

  const pushPlanned = (row: PlannedRow) => {
    const { entity } = row;
    const hasError = row.classification === 'error';
    if (row.messages.some((m) => m.level === 'warning')) stats[entity].warnings += 1;
    if (hasError) stats[entity].errors += 1;
    else if (row.classification === 'existing') stats[entity].existing += 1;
    else stats[entity].new += 1;
    planned.push(row);
  };

  for (const entity of ENTITY_ORDER) {
    const table = input.tables[entity];
    if (!table || !table.headers.length) continue;
    const map = buildColumnMap(input.preset, entity, table.headers, input.overrides?.[entity]);
    columnMap[entity] = map;

    if (entity === 'quotes' || entity === 'orders') {
      const groups = new Map<string, { lineNo: number; fields: Record<string, string>[] }>();
      const docKeyMissing: number[] = [];
      table.rows.forEach((line, idx) => {
        const lineNo = table.rowLines[idx] ?? idx + 2;
        const fields: Record<string, string> = {};
        for (const f of ENTITY_FIELDS[entity]) {
          let v = rowValue(table, map, f, line);
          if (input.preset === 'dolibarr') v = dolibarrCell(v);
          fields[f] = v;
        }
        const docKey = fields.id.trim() || fields.code.trim();
        if (!docKey) {
          docKeyMissing.push(lineNo);
          return;
        }
        const g = groups.get(docKey) ?? { lineNo, fields: [] };
        if (g.fields.length === 0) g.lineNo = lineNo;
        g.fields.push(fields);
        groups.set(docKey, g);
      });

      for (const lineNo of docKeyMissing) {
        stats[entity].errors += 1;
        planned.push({
          entity,
          line: lineNo,
          externalRef: '',
          classification: 'error',
          messages: [{ level: 'error', text: t("Missing stable key (id or code)") }],
        });
      }

      for (const [stable, group] of groups) {
        const messages: RowMessage[] = [];
        const header0 = group.fields[0];
        const headerFp = documentHeaderKey(entity, header0);
        for (let i = 1; i < group.fields.length; i += 1) {
          if (documentHeaderKey(entity, group.fields[i]) !== headerFp) {
            messages.push({ level: 'error', text: t("Duplicate key with different data") });
            break;
          }
        }
        const externalRef = makeExternalRef(entity, stable);
        if (externalRef.length > 200) messages.push({ level: 'error', text: t("external_ref too long (max. 200)") });

        let classification: PlannedRow['classification'] =
          entity === 'quotes'
            ? input.refs.salesQuote[externalRef]
              ? 'existing'
              : 'new'
            : input.refs.salesOrder[externalRef]
              ? 'existing'
              : 'new';

        const clientRef = resolveAccountRef(resolver, {
          customer_id: header0.customer_id,
          customer_code: header0.customer_code,
          customer_name: header0.customer_name,
        });
        if (!clientRef) {
          if (header0.customer_id || header0.customer_code || header0.customer_name) {
            messages.push({ level: 'error', text: t("Customer not found") });
          } else {
            messages.push({ level: 'error', text: t("Customer not found") });
          }
        }

        const statusMap = entity === 'quotes' ? mapQuoteStatus(header0.status) : mapOrderStatus(header0.status);
        if (statusMap.error) messages.push({ level: 'error', text: statusMap.error });

        if (header0.number.length > 32) messages.push({ level: 'error', text: t("Number too long (max. 32)") });
        const currency = header0.currency.trim().toUpperCase();
        if (currency && !/^[A-Z]{3}$/.test(currency)) messages.push({ level: 'error', text: t("Invalid currency (use 3 letters)") });
        if (header0.notes.length > 4000) messages.push({ level: 'error', text: t("Notes too long (max. 4000)") });
        if (entity === 'orders' && header0.payment_terms.length > 120) {
          messages.push({ level: 'error', text: t("Payment terms too long (max. 120)") });
        }

        let quoteDateYmd = '';
        let validUntilYmd = '';
        let promisedYmd = '';
        if (entity === 'quotes') {
          if (header0.quote_date) {
            const d = parseDate(header0.quote_date);
            if (!d.ok) messages.push({ level: 'error', text: d.reason });
            else quoteDateYmd = dateToYmd(d.iso);
          }
          if (header0.valid_until) {
            const d = parseDate(header0.valid_until);
            if (!d.ok) messages.push({ level: 'error', text: d.reason });
            else validUntilYmd = dateToYmd(d.iso);
          }
        } else if (header0.promised_date) {
          const d = parseDate(header0.promised_date);
          if (!d.ok) messages.push({ level: 'error', text: d.reason });
          else promisedYmd = dateToYmd(d.iso);
        }

        let quoteExt = '';
        if (entity === 'orders' && (header0.quote_id || header0.quote_ref)) {
          quoteExt = resolveQuoteRef(resolver, header0) ?? '';
          if (!quoteExt) messages.push({ level: 'error', text: t("Source quote not found") });
        }

        const contactExt = resolveContactRef(resolver, header0) ?? '';

        const discountMinor = parseMoneyToMinor(header0.discount);
        if (header0.discount && !discountMinor.ok) messages.push({ level: 'error', text: discountMinor.reason });
        else if (discountMinor.ok && discountMinor.minor < 0) messages.push({ level: 'error', text: t("Negative discount") });

        const taxMinor = parseMoneyToMinor(header0.tax);
        if (header0.tax && !taxMinor.ok) messages.push({ level: 'error', text: taxMinor.reason });
        else if (taxMinor.ok && taxMinor.minor < 0) messages.push({ level: 'error', text: t("Negative tax") });

        const lines: SalesLine[] = [];
        for (const lf of group.fields) {
          const prod = productLineRef(input.refs, lf);
          const qtyP = parseImportQty(lf.qty);
          const hasQty = !!lf.qty.trim();
          if (!prod && !hasQty) continue;
          if (!prod || !hasQty) {
            messages.push({ level: 'error', text: t("Incomplete line (SKU and quantity)") });
            continue;
          }
          if (!qtyP.ok) {
            messages.push({ level: 'error', text: qtyP.reason });
            continue;
          }
          const line: SalesLine = { qty: qtyP.qty };
          if (prod.sku) line.sku = prod.sku;
          if (prod.product_external_ref) line.product_external_ref = prod.product_external_ref;
          const price = parseMoneyToMinor(lf.unit_price);
          if (lf.unit_price && !price.ok) messages.push({ level: 'error', text: price.reason });
          else if (price.ok && price.minor < 0) messages.push({ level: 'error', text: t("Negative price") });
          else if (price.ok && lf.unit_price) line.unit_price_minor = String(price.minor);
          const discBp = parseDiscountBp(lf.line_discount);
          if (lf.line_discount && !discBp.ok) messages.push({ level: 'error', text: t("Invalid line discount") });
          else if (discBp.ok && discBp.bp > 0) line.discount_bp = String(discBp.bp);
          const desc = lf.description.trim();
          if (desc.length > 400) messages.push({ level: 'error', text: t("Line description too long (max. 400)") });
          else if (desc) line.description = desc;
          const uom = lf.uom.trim();
          if (uom.length > 16) messages.push({ level: 'error', text: t("Unit too long (max. 16)") });
          else if (uom) line.uom = uom;
          lines.push(line);
        }
        if (!lines.length && !messages.some((m) => m.level === 'error')) {
          messages.push({ level: 'error', text: t("Missing document lines (SKU and quantity)") });
        }
        if (lines.length > 500) messages.push({ level: 'error', text: t("Document with more than 500 lines") });

        let payload: Record<string, unknown> | undefined;
        if (!messages.some((m) => m.level === 'error')) {
          payload = {
            external_ref: externalRef,
            number: header0.number,
            account_external_ref: clientRef ?? '',
            contact_external_ref: contactExt,
            status: statusMap.status ?? (entity === 'quotes' ? 'draft' : 'draft'),
            currency,
            discount_minor: discountMinor.ok && header0.discount ? String(discountMinor.minor) : '',
            tax_minor: taxMinor.ok && header0.tax ? String(taxMinor.minor) : '',
            notes: header0.notes,
            lines,
          };
          if (entity === 'quotes') {
            Object.assign(payload, { quote_date: quoteDateYmd, valid_until: validUntilYmd });
            if (stable) {
              if (header0.id) runQuoteById[header0.id] = externalRef;
              if (header0.code) runQuoteByRef[header0.code.toLowerCase()] = externalRef;
            }
          } else {
            Object.assign(payload, {
              promised_date: promisedYmd,
              payment_terms: header0.payment_terms,
              quote_external_ref: quoteExt,
            });
          }
        }

        let hasError = messages.some((m) => m.level === 'error');
        const fp = payloadFingerprint(hasError ? undefined : payload, header0);
        const prev = seenFingerprints[entity].get(stable);
        if (prev !== undefined) {
          if (prev === fp) continue;
          messages.push({ level: 'error', text: t("Duplicate key in the file") });
          hasError = true;
        } else {
          seenFingerprints[entity].set(stable, fp);
        }

        pushPlanned({
          entity,
          line: group.lineNo,
          externalRef,
          classification: hasError ? 'error' : classification,
          messages,
          payload: hasError ? undefined : payload,
        });
      }

      if (table.unclosedQuoteLine != null) {
        stats[entity].errors += 1;
        planned.push({
          entity,
          line: table.unclosedQuoteLine,
          externalRef: '',
          classification: 'error',
          messages: [
            {
              level: 'error',
              text: t("Unclosed quotes: the rest of the file was read as a single field"),
            },
          ],
        });
      }
      continue;
    }

    table.rows.forEach((line, idx) => {
      const lineNo = table.rowLines[idx] ?? idx + 2;
      const messages: RowMessage[] = [];
      const fields: Record<string, string> = {};
      for (const f of ENTITY_FIELDS[entity]) {
        let v = rowValue(table, map, f, line);
        if (input.preset === 'dolibarr') v = dolibarrCell(v);
        fields[f] = v;
      }

      if (entity === 'payments' && map.amount) {
        const noPay =
          !fields.id.trim() && !fields.code.trim() && !fields.amount.trim() && !fields.paid_date.trim();
        if (noPay) return;
      }

      if (entity === 'contacts' && !input.overrides?.contacts?.name) {
        const fnCol = pickColumn(
          table.headers,
          ['firstname', 'first name', 'primeiro nome', 'prenom', 'nome'],
          undefined,
        );
        const lnCol = pickColumn(table.headers, ['lastname', 'last name', 'sobrenome', 'nom de famille'], undefined);
        const nameFromParts =
          !fields.name.trim() ||
          (map.name != null && (map.name === lnCol || map.name === fnCol));
        if (nameFromParts && lnCol) {
          const fv = fnCol ? dolibarrCell((line[table.headers.indexOf(fnCol)] ?? '').trim()) : '';
          const lv = dolibarrCell((line[table.headers.indexOf(lnCol)] ?? '').trim());
          const combined = `${fv} ${lv}`.trim();
          if (combined) fields.name = combined;
        } else if (nameFromParts && (fnCol || lnCol) && !fields.name.trim()) {
          const fv = fnCol ? (line[table.headers.indexOf(fnCol)] ?? '').trim() : '';
          const lv = lnCol ? (line[table.headers.indexOf(lnCol)] ?? '').trim() : '';
          const combined = `${fv} ${lv}`.trim();
          if (combined) fields.name = combined;
        }
        if (!fields.name && fields.email) fields.name = fields.email.split('@')[0] ?? t('Contact');
      }

      let stable: string | null;
      if (entity === 'locations') {
        const codeRaw = (fields.code.trim() || fields.id.trim());
        stable = codeRaw ? importLocationCode(codeRaw) || codeRaw : null;
      } else if (entity === 'stockBalances') {
        const id = fields.id.trim();
        const code = fields.code.trim();
        const sku = fields.sku.trim();
        const base = id || code || sku;
        const locRaw = fields.location.trim();
        const loc = locRaw ? importLocationCode(locRaw) : '';
        stable = base ? (loc ? `${base}|${loc}` : base) : null;
      } else if (entity === 'supplierBills') {
        const id = fields.id.trim();
        const code = fields.code.trim();
        stable = id || code || null;
      } else if (entity === 'payments' && isDistributedAmountColumn(map.amount)) {
        const payBase = fields.id.trim() || fields.code.trim();
        if (payBase) {
          const invPart = fields.invoice_id.trim() || fields.invoice_ref.trim();
          stable = invPart ? `${payBase}:${invPart}` : payBase;
        } else {
          stable = deriveStableKey(entity, fields);
        }
      } else {
        stable = deriveStableKey(entity, fields);
      }
      if (!stable) {
        messages.push({ level: 'error', text: t("Missing stable key (id, code, or name)") });
      }
      let externalRef = stable ? makeExternalRef(entity, stable) : '';
      if (externalRef.length > 200) messages.push({ level: 'error', text: t("external_ref too long (max. 200)") });

      let classification: PlannedRow['classification'] = 'new';
      const existsSales =
        entity === 'customers'
          ? !!input.refs.salesAccount[externalRef]
          : entity === 'contacts'
            ? !!input.refs.salesContact[externalRef]
            : entity === 'products'
              ? !!input.refs.salesProduct[externalRef]
              : false;
      const existsBilling =
        entity === 'customers'
          ? !!input.refs.billingClient[externalRef]
          : entity === 'invoices'
            ? !!input.refs.billingInvoice[externalRef]
            : entity === 'payments'
              ? !!input.refs.billingPayment[externalRef]
              : entity === 'creditNotes'
                ? !!input.refs.billingCreditNote[externalRef]
                : entity === 'supplierBills'
                  ? !!input.refs.billingBill[externalRef]
                  : false;
      const existsInventory =
        entity === 'suppliers'
          ? !!input.refs.inventorySupplier[externalRef]
          : entity === 'locations'
            ? !!input.refs.inventoryLocation[externalRef]
            : entity === 'stockBalances'
              ? !!input.refs.inventoryStockBalance[externalRef]
              : false;
      if (existsSales || existsBilling || existsInventory) classification = 'existing';

      let payload: Record<string, unknown> | undefined;

      if (entity === 'customers') {
        const legal = fields.name.trim();
        if (!legal) messages.push({ level: 'error', text: t("Name required") });
        const tax = fields.tax_id.trim();
        if (!externalRef && !tax) messages.push({ level: 'error', text: t("Provide external_ref or document") });
        if (tax.length > 32) messages.push({ level: 'error', text: t("Document too long (max. 32)") });
        if (legal.length > 240) messages.push({ level: 'error', text: t("Name too long (max. 240)") });
        if (fields.email.length > 320) messages.push({ level: 'error', text: t("E-mail too long") });
        pushEmailFormatError(fields.email, messages);
        if (fields.phone.length > 40) messages.push({ level: 'error', text: t("Phone too long (max. 40)") });
        if (fields.line1.length > 240) messages.push({ level: 'error', text: t("Address too long (max. 240)") });
        if (fields.city.length > 120) messages.push({ level: 'error', text: t("City too long (max. 120)") });
        if (fields.region.length > 64) messages.push({ level: 'error', text: t("State too long (max. 64)") });
        if (fields.postal_code.length > 16) messages.push({ level: 'error', text: t("Postal code too long (max. 16)") });
        if (fields.trade_name.length > 240) messages.push({ level: 'error', text: t("Trade name too long (max. 240)") });
        const countryParsed = parseCountry(fields.country);
        if (countryParsed.warning) messages.push({ level: 'warning', text: countryParsed.warning });
        payload = {
          external_ref: externalRef,
          legal_name: legal,
          trade_name: fields.trade_name,
          tax_id: tax,
          email: fields.email,
          phone: fields.phone,
          line1: fields.line1,
          city: fields.city,
          region: fields.region,
          postal_code: fields.postal_code,
          country: countryParsed.code,
        };
      } else if (entity === 'contacts') {
        const name = fields.name.trim();
        if (!name) messages.push({ level: 'error', text: t("Name required") });
        if (name.length > 200) messages.push({ level: 'error', text: t("Name too long (max. 200)") });
        const email = fields.email.trim();
        if (!externalRef && !email) messages.push({ level: 'error', text: t("Provide external_ref or e-mail") });
        if (email.length > 320) messages.push({ level: 'error', text: t("E-mail too long") });
        pushEmailFormatError(email, messages);
        if (fields.phone.length > 40) messages.push({ level: 'error', text: t("Phone too long (max. 40)") });
        if (fields.job_title.length > 120) messages.push({ level: 'error', text: t("Job title too long (max. 120)") });
        const accRef = resolveAccountRef(resolver, fields);
        if ((fields.account_id || fields.account_code || fields.account_name) && !accRef) {
          messages.push({ level: 'error', text: t("Company not found") });
        } else if (!fields.account_id && !fields.account_code && !fields.account_name) {
          messages.push({ level: 'warning', text: t("Contact without a linked company") });
        }
        payload = {
          external_ref: externalRef,
          full_name: name,
          email,
          phone: fields.phone,
          job_title: fields.job_title,
          account_external_ref: accRef ?? '',
          role: mapRole(fields.role),
        };
      } else if (entity === 'products') {
        const sku = (fields.sku || fields.code).trim();
        const name = fields.name.trim();
        if (!sku) messages.push({ level: 'error', text: t("SKU required") });
        if (!name) messages.push({ level: 'error', text: t("Name required") });
        if (sku.length > 64) messages.push({ level: 'error', text: t("SKU too long") });
        if (name.length > 200) messages.push({ level: 'error', text: t("Name too long (max. 200)") });
        if (fields.uom.length > 16) messages.push({ level: 'error', text: t("Unit too long (max. 16)") });
        const price = parseMoneyToMinor(fields.price);
        if (fields.price && !price.ok) messages.push({ level: 'error', text: price.reason });
        else if (price.ok && price.minor < 0) messages.push({ level: 'error', text: t("Negative price") });
        const category = fields.category.trim();
        if (category.length > 80) messages.push({ level: 'error', text: t("Category too long (max. 80)") });
        const minQty = parseMinQty(fields.min_qty);
        if (fields.min_qty && !minQty.ok) messages.push({ level: 'error', text: minQty.reason });
        const cost = parseMoneyToMinor(fields.cost);
        if (fields.cost && !cost.ok) messages.push({ level: 'error', text: cost.reason });
        else if (cost.ok && cost.minor < 0) messages.push({ level: 'error', text: t("Negative cost") });
        payload = {
          external_ref: externalRef,
          sku,
          name,
          uom: fields.uom || 'un',
          list_price_minor: price.ok ? String(price.minor) : '',
          ...(fields.uom ? { item_uom: fields.uom } : {}),
          ...(category ? { category } : {}),
          ...(minQty.ok && minQty.qty != null ? { min_qty: minQty.qty } : {}),
          ...(cost.ok && fields.cost ? { std_cost_minor: String(cost.minor) } : {}),
        };
      } else if (entity === 'stockBalances') {
        const sku = (fields.sku || fields.code).trim();
        if (!sku) messages.push({ level: 'error', text: t("SKU required") });
        if (sku.length > 64) messages.push({ level: 'error', text: t("SKU too long (max. 64)") });
        const qtyP = parseImportQty(fields.qty);
        if (!qtyP.ok) messages.push({ level: 'error', text: qtyP.reason });
        const locRaw = fields.location.trim();
        const loc = locRaw ? importLocationCode(locRaw) : '';
        if (locRaw && !loc) messages.push({ level: 'error', text: t("Invalid location code") });
        const cost = parseMoneyToMinor(fields.cost);
        if (fields.cost && !cost.ok) messages.push({ level: 'error', text: cost.reason });
        else if (cost.ok && cost.minor < 0) messages.push({ level: 'error', text: t("Negative cost") });
        if (fields.reason.length > 240) messages.push({ level: 'error', text: t("Reason too long (max. 240)") });
        payload = {
          external_ref: externalRef,
          sku,
          qty: qtyP.ok ? qtyP.qty : '',
          location_code: loc,
          unit_cost_minor: cost.ok && fields.cost ? String(cost.minor) : '',
          reason: fields.reason,
        };
      } else if (entity === 'locations') {
        const codeRaw = (fields.code || fields.id).trim();
        const code = codeRaw ? importLocationCode(codeRaw) : '';
        if (!code) messages.push({ level: 'error', text: t("Location code required") });
        const name = (fields.name || codeRaw || code).trim();
        if (name.length > 120) messages.push({ level: 'error', text: t("Location name too long (max. 120)") });
        payload = { code, name: name.slice(0, 120) };
      } else if (entity === 'suppliers') {
        const name = fields.name.trim();
        if (!name) messages.push({ level: 'error', text: t("Name required") });
        if (name.length > 200) messages.push({ level: 'error', text: t("Name too long (max. 200)") });
        const tax = fields.tax_id.trim();
        if (tax.length > 32) messages.push({ level: 'error', text: t("Document too long (max. 32)") });
        if (fields.email.length > 200) messages.push({ level: 'error', text: t("E-mail too long (max. 200)") });
        pushEmailFormatError(fields.email, messages);
        if (fields.phone.length > 40) messages.push({ level: 'error', text: t("Phone too long (max. 40)") });
        if (fields.payment_terms.length > 120) {
          messages.push({ level: 'error', text: t("Payment terms too long (max. 120)") });
        }
        const activeMap = mapSupplierActive(fields.status);
        if (activeMap.error) messages.push({ level: 'error', text: activeMap.error });
        payload = {
          external_ref: externalRef,
          name,
          tax_id: tax,
          tax_id_type: tax ? taxIdType(tax) : '',
          email: fields.email,
          phone: fields.phone,
          payment_terms: fields.payment_terms,
          active: (activeMap.active ?? true) ? 1 : 0,
        };
      } else if (entity === 'invoices') {
        const total = parseMoneyToMinor(fields.total);
        if (!total.ok) messages.push({ level: 'error', text: total.reason });
        else if (total.minor < 0) messages.push({ level: 'error', text: t("Negative total (credit note not supported)") });
        else if (total.minor === 0) messages.push({ level: 'warning', text: t("Zero total") });
        const clientRef = resolveAccountRef(resolver, {
          customer_id: fields.customer_id,
          customer_code: fields.customer_code,
          customer_name: fields.customer_name,
        });
        if (!clientRef) messages.push({ level: 'error', text: t("Customer not found") });
        if (fields.number.length > 32) messages.push({ level: 'error', text: t("Invoice number too long (max. 32)") });
        const st = mapInvoiceStatus(fields.status, fields.paid);
        if (st.error) messages.push({ level: 'error', text: st.error });
        const issue = fields.issue_date ? parseDate(fields.issue_date) : { ok: false as const, reason: '' };
        const due = fields.due_date ? parseDate(fields.due_date) : { ok: false as const, reason: '' };
        const close = fields.close_date ? parseDate(fields.close_date) : { ok: false as const, reason: '' };
        if (fields.issue_date && !issue.ok) messages.push({ level: 'error', text: issue.reason });
        if (fields.due_date && !due.ok) messages.push({ level: 'error', text: due.reason });
        if (fields.close_date && !close.ok) messages.push({ level: 'error', text: close.reason });
        let paidAt = '';
        if (st.dolibarr_status === 2) {
          if (close.ok) paidAt = close.iso;
          else if (issue.ok) paidAt = issue.iso;
        }
        payload = {
          external_ref: externalRef,
          client_external_ref: clientRef ?? '',
          number: fields.number,
          total_minor: total.ok ? total.minor : 0,
          dolibarr_status: st.dolibarr_status ?? 1,
          issued_at: issue.ok ? issue.iso : '',
          due_at: due.ok ? due.iso.slice(0, 10) : '',
          paid_at: paidAt,
        };
      } else if (entity === 'payments') {
        const amount = parseMoneyToMinor(fields.amount);
        if (!amount.ok) messages.push({ level: 'error', text: amount.reason });
        else if (amount.minor <= 0) messages.push({ level: 'error', text: t("Payment amount must be positive") });
        const invRef = resolveInvoiceRef(resolver, fields);
        if (!invRef) messages.push({ level: 'error', text: t("Invoice not found") });
        else {
          const draftPlan = planned
            .filter((p) => p.entity === 'invoices' && p.externalRef === invRef)
            .some((p) => p.payload && p.payload.dolibarr_status === 0);
          if (draftPlan) messages.push({ level: 'error', text: t("Payment on draft invoice") });
        }
        const pd = fields.paid_date ? parseDate(fields.paid_date) : { ok: false as const, reason: '' };
        if (fields.paid_date && !pd.ok) messages.push({ level: 'error', text: pd.reason });
        payload = {
          external_ref: externalRef,
          invoice_external_ref: invRef ?? '',
          amount_minor: amount.ok ? amount.minor : 0,
          method: mapPayMethod(fields.method),
          paid_at: pd.ok ? pd.iso : '',
        };
      } else if (entity === 'creditNotes') {
        const amount = parseMoneyToMinor(fields.amount);
        if (!amount.ok) messages.push({ level: 'error', text: amount.reason });
        const minor = amount.ok ? Math.abs(amount.minor) : 0;
        if (amount.ok && minor <= 0) messages.push({ level: 'error', text: t("Credit note amount must be positive") });
        const invRef = resolveInvoiceRef(resolver, fields);
        if (!invRef) messages.push({ level: 'error', text: t("Source invoice not found") });
        const issue = fields.issue_date ? parseDate(fields.issue_date) : { ok: false as const, reason: '' };
        if (fields.issue_date && !issue.ok) messages.push({ level: 'error', text: issue.reason });
        const reason = (fields.reason || fields.notes || t('Credit note')).trim().slice(0, 400);
        if (!reason) messages.push({ level: 'error', text: t("Reason required") });
        payload = {
          external_ref: externalRef,
          invoice_external_ref: invRef ?? '',
          amount_minor: minor,
          reason,
          issued_on: issue.ok ? issue.iso.slice(0, 10) : '',
        };
      } else if (entity === 'supplierBills') {
        const supplierName = fields.supplier_name.trim();
        if (!supplierName) messages.push({ level: 'error', text: t("Supplier name required") });
        if (supplierName.length > 240) {
          messages.push({ level: 'error', text: t("Supplier name too long (max. 240)") });
        }
        const total = parseMoneyToMinor(fields.total);
        if (!total.ok) messages.push({ level: 'error', text: total.reason });
        else if (total.minor < 0) messages.push({ level: 'error', text: t("Negative total (credit note not supported)") });
        else if (total.minor === 0) messages.push({ level: 'error', text: t("Amount must be positive") });
        const st = mapSupplierBillStatus(fields.status, fields.paid);
        if (st.error) messages.push({ level: 'error', text: st.error });
        const issue = fields.issue_date ? parseDate(fields.issue_date) : { ok: false as const, reason: '' };
        const due = fields.due_date ? parseDate(fields.due_date) : { ok: false as const, reason: '' };
        const close = fields.close_date ? parseDate(fields.close_date) : { ok: false as const, reason: '' };
        if (fields.issue_date && !issue.ok) messages.push({ level: 'error', text: issue.reason });
        if (!fields.due_date) messages.push({ level: 'error', text: t("Due date required") });
        else if (!due.ok) messages.push({ level: 'error', text: due.reason });
        if (fields.close_date && !close.ok) messages.push({ level: 'error', text: close.reason });
        const document = (fields.number || fields.code).trim();
        if (document.length > 120) messages.push({ level: 'error', text: t("Document too long (max. 120)") });
        let paidAt = '';
        if (st.status === 'paid') {
          if (close.ok) paidAt = close.iso.slice(0, 10);
          else if (issue.ok) paidAt = issue.iso.slice(0, 10);
        }
        payload = {
          external_ref: externalRef,
          supplier_name: supplierName,
          document,
          issued_on: issue.ok ? issue.iso.slice(0, 10) : '',
          due_on: due.ok ? due.iso.slice(0, 10) : '',
          amount_minor: total.ok ? total.minor : 0,
          status: st.status ?? 'open',
          paid_at: paidAt,
          notes: '',
        };
      }

      let hasError = messages.some((m) => m.level === 'error');

      const fp = payloadFingerprint(hasError ? undefined : payload, fields);
      if (stable && !hasError) {
        const prev = seenFingerprints[entity].get(stable);
        if (prev !== undefined) {
          if (prev === fp) return;
          messages.push({ level: 'error', text: t("Duplicate key in the file") });
        } else {
          seenFingerprints[entity].set(stable, fp);
        }
      }

      hasError = messages.some((m) => m.level === 'error');
      if (!hasError && stable) {
        if (entity === 'customers') {
          if (fields.id) runCustomerById[fields.id] = externalRef;
          if (fields.code) runCustomerByCode[fields.code.toLowerCase()] = externalRef;
          if (fields.name) runCustomerByName[fields.name.toLowerCase()] = externalRef;
        } else if (entity === 'invoices') {
          if (fields.id) runInvoiceById[fields.id] = externalRef;
          const refKey = (fields.code || fields.number).trim();
          if (refKey) runInvoiceByRef[refKey.toLowerCase()] = externalRef;
        }
      }
      if (hasError) classification = 'error';
      if (messages.some((m) => m.level === 'warning')) stats[entity].warnings += 1;
      if (hasError) stats[entity].errors += 1;
      else if (classification === 'existing') stats[entity].existing += 1;
      else stats[entity].new += 1;

      planned.push({
        entity,
        line: lineNo,
        externalRef,
        classification: hasError ? 'error' : classification,
        messages,
        payload: hasError ? undefined : payload,
      });
    });

    if (table.unclosedQuoteLine != null) {
      stats[entity].errors += 1;
      planned.push({
        entity,
        line: table.unclosedQuoteLine,
        externalRef: '',
        classification: 'error',
        messages: [
          {
            level: 'error',
            text: t("Unclosed quotes: the rest of the file was read as a single field"),
          },
        ],
      });
    }
  }

  return { rows: planned, stats, columnMap };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRateRetry<T>(fn: () => Promise<T>, max = 6): Promise<T> {
  let last: unknown;
  for (let i = 0; i < max; i += 1) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      const st = (e as { status?: number }).status;
      if (st === 429 && i < max - 1) {
        await sleep(12_000 * (i + 1));
        continue;
      }
      throw e;
    }
  }
  throw last;
}

function queryWithRetry(io: ImportIo, id: string, args?: Record<string, unknown>) {
  return withRateRetry(() => io.query(id, args));
}

export function emptyRefBundle(): RefBundle {
  return {
    salesAccount: {},
    salesContact: {},
    salesProduct: {},
    billingClient: {},
    billingInvoice: {},
    billingPayment: {},
    billingCreditNote: {},
    inventoryLocation: {},
    inventorySupplier: {},
    billingBill: {},
    salesQuote: {},
    salesOrder: {},
    inventoryStockBalance: {},
  };
}

export function refBundleFromRows(
  sales: Record<string, unknown>[],
  billing: Record<string, unknown>[],
  suppliers: Record<string, unknown>[] = [],
  bills: Record<string, unknown>[] = [],
  salesDocuments: Record<string, unknown>[] = [],
  stockBalances: Record<string, unknown>[] = [],
  locations: Record<string, unknown>[] = [],
): RefBundle {
  const refs = emptyRefBundle();
  for (const r of sales) {
    const kind = String(r.kind ?? '');
    const ref = String(r.external_ref ?? '');
    const id = String(r.id ?? '');
    if (!ref || !id) continue;
    if (kind === 'account') refs.salesAccount[ref] = id;
    if (kind === 'contact') refs.salesContact[ref] = id;
    if (kind === 'product') refs.salesProduct[ref] = id;
  }
  for (const r of salesDocuments) {
    const kind = String(r.kind ?? '');
    const ref = String(r.external_ref ?? '');
    const id = String(r.id ?? '');
    if (!ref || !id) continue;
    if (kind === 'quote') refs.salesQuote[ref] = id;
    if (kind === 'order') refs.salesOrder[ref] = id;
  }
  for (const r of stockBalances) {
    const ref = String(r.external_ref ?? '');
    const id = String(r.id ?? '');
    if (ref && id) refs.inventoryStockBalance[ref] = id;
  }
  for (const r of billing) {
    const entity = String(r.entity ?? '');
    const ref = String(r.external_ref ?? '');
    const id = String(r.id ?? '');
    if (!ref || !id) continue;
    if (entity === 'client') refs.billingClient[ref] = id;
    if (entity === 'invoice') refs.billingInvoice[ref] = id;
    if (entity === 'payment') refs.billingPayment[ref] = id;
    if (entity === 'credit_note') refs.billingCreditNote[ref] = id;
  }
  for (const r of locations) {
    const code = String(r.code ?? '');
    const id = String(r.id ?? '');
    if (!code || !id) continue;
    refs.inventoryLocation[makeExternalRef('locations', code)] = id;
    refs.inventoryLocation[makeExternalRef('locations', importLocationCode(code))] = id;
  }
  for (const r of suppliers) {
    const ref = String(r.external_ref ?? '');
    const id = String(r.id ?? '');
    if (ref && id) refs.inventorySupplier[ref] = id;
  }
  for (const r of bills) {
    const ref = String(r.external_ref ?? '');
    const id = String(r.id ?? '');
    if (ref && id) refs.billingBill[ref] = id;
  }
  return refs;
}

async function lookupSalesAccountId(io: ImportIo, refs: RefBundle, externalRef: string): Promise<string | undefined> {
  const sales = await queryWithRetry(io, 'sales_ref_lookup', { external_ref: externalRef });
  for (const row of sales.rows) {
    if (String(row.kind) === 'account') {
      const id = String(row.id);
      refs.salesAccount[externalRef] = id;
      return id;
    }
  }
  return refs.salesAccount[externalRef];
}

async function loadAllRefs(io: ImportIo): Promise<RefBundle> {
  const sales: Record<string, unknown>[] = [];
  const billing: Record<string, unknown>[] = [];
  const suppliers: Record<string, unknown>[] = [];
  const bills: Record<string, unknown>[] = [];
  const salesDocuments: Record<string, unknown>[] = [];
  const stockBalances: Record<string, unknown>[] = [];
  const locations: Record<string, unknown>[] = [];
  let offset = 0;
  for (;;) {
    const res = await queryWithRetry(io, 'sales_refs_page', { limit: 500, offset });
    sales.push(...res.rows);
    if (res.rows.length < 500) break;
    offset += 500;
  }
  offset = 0;
  for (;;) {
    const res = await queryWithRetry(io, 'sales_document_refs_page', { limit: 500, offset });
    salesDocuments.push(...res.rows);
    if (res.rows.length < 500) break;
    offset += 500;
  }
  offset = 0;
  for (;;) {
    const res = await queryWithRetry(io, 'stock_balance_refs_page', { limit: 500, offset });
    stockBalances.push(...res.rows);
    if (res.rows.length < 500) break;
    offset += 500;
  }
  offset = 0;
  for (;;) {
    const res = await queryWithRetry(io, 'billing_refs_page', { limit: 500, offset });
    billing.push(...res.rows);
    if (res.rows.length < 500) break;
    offset += 500;
  }
  offset = 0;
  for (;;) {
    const res = await queryWithRetry(io, 'location_refs_page', { limit: 500, offset });
    locations.push(...res.rows);
    if (res.rows.length < 500) break;
    offset += 500;
  }
  offset = 0;
  for (;;) {
    const res = await queryWithRetry(io, 'supplier_refs_page', { limit: 500, offset });
    suppliers.push(...res.rows);
    if (res.rows.length < 500) break;
    offset += 500;
  }
  offset = 0;
  for (;;) {
    const res = await queryWithRetry(io, 'bill_refs_page', { limit: 500, offset });
    bills.push(...res.rows);
    if (res.rows.length < 500) break;
    offset += 500;
  }
  return refBundleFromRows(sales, billing, suppliers, bills, salesDocuments, stockBalances, locations);
}

export async function fetchAllRefs(io: ImportIo): Promise<RefBundle> {
  return loadAllRefs(io);
}

const ITEM_IMPORT_CHUNK = 500;

type InventoryImportRow = {
  row: number;
  externalRef: string;
  sku: string;
  name: string;
  uom?: string;
  category?: string;
  min_qty?: number;
  std_cost_minor?: string;
};

function emptyItemCounts(): ItemImportCounts {
  return { created: 0, updated: 0, skipped: 0, failed: 0 };
}

function itemRowFromProduct(row: PlannedRow, p: Record<string, unknown>): InventoryImportRow {
  const out: InventoryImportRow = {
    row: row.line,
    externalRef: row.externalRef,
    sku: String(p.sku),
    name: String(p.name),
  };
  if (p.item_uom) out.uom = String(p.item_uom);
  if (p.category) out.category = String(p.category);
  if (typeof p.min_qty === 'number') out.min_qty = p.min_qty;
  else if (p.min_qty != null && p.min_qty !== '') out.min_qty = Number(p.min_qty);
  if (p.std_cost_minor) out.std_cost_minor = String(p.std_cost_minor);
  return out;
}

async function flushInventoryImport(
  io: ImportIo,
  pending: InventoryImportRow[],
  mode: 'skip' | 'update',
  result: ImportResult,
): Promise<void> {
  if (!pending.length) return;
  for (let i = 0; i < pending.length; i += ITEM_IMPORT_CHUNK) {
    const batch = pending.slice(i, i + ITEM_IMPORT_CHUNK);
    const importId = crypto.randomUUID();
    try {
      await withRateRetry(() =>
        io.action('inventory.import_items_v1', { import_id: importId, rows: batch, mode }),
      );
    } catch (e) {
      // Only this chunk failed; earlier chunks are already counted.
      for (const item of batch) {
        result.items.failed += 1;
        result.errors.push({ entity: 'products', line: item.row, externalRef: item.externalRef, text: t('Stock: {{message}}', { message: String((e as Error).message ?? e) }) });
      }
      continue;
    }
    // The batch is committed from here on: a missing result is reported, never counted as failed.
    let row: Record<string, unknown> | undefined;
    try {
      row = (await queryWithRetry(io, 'item_import_lookup', { import_id: importId })).rows[0];
    } catch {
      row = undefined;
    }
    if (!row) {
      result.errors.push({ entity: 'products', line: batch[0].row, externalRef: batch[0].externalRef, text: t('Stock: result for {{n}} items not confirmed', { n: batch.length }) });
      continue;
    }
    result.items.created += Number(row.imported ?? 0);
    result.items.updated += Number(row.updated ?? 0);
    result.items.skipped += Number(row.skipped ?? 0);
    const errs = row.errors;
    const errList = Array.isArray(errs) ? errs : [];
    for (const err of errList) {
      const line = Number((err as { row?: unknown }).row ?? 0);
      const message = String((err as { message?: unknown }).message ?? t('Stock failure'));
      result.items.failed += 1;
      const planLine = batch.find((b) => b.row === line);
      result.errors.push({
        entity: 'products',
        line: line || planLine?.row || 0,
        externalRef: planLine?.externalRef ?? '',
        text: t('Stock: {{message}}', { message }),
      });
    }
  }
}

export async function runImport(
  plan: ImportPlan,
  io: ImportIo,
  onProgress?: (p: ImportProgress) => void,
  refsIn?: RefBundle,
  options?: RunImportOptions,
): Promise<ImportResult> {
  const refs = refsIn ?? (await loadAllRefs(io));
  const itemMode = options?.itemMode ?? 'update';
  const result: ImportResult = { created: 0, updated: 0, failed: 0, skipped: 0, items: emptyItemCounts(), errors: [] };
  for (const row of plan.rows) {
    if (row.classification !== 'error') continue;
    result.skipped += 1;
    const text = row.messages.filter((m) => m.level === 'error').map((m) => m.text).join('; ') || t('Line rejected in preview');
    result.errors.push({ entity: row.entity, line: row.line, externalRef: row.externalRef, text });
  }
  const okRows = plan.rows.filter((r) => r.classification !== 'error' && r.payload);
  const productItemRows = okRows.filter((r) => r.entity === 'products' && r.payload);
  if (productItemRows.length) {
    const items = productItemRows.map((r) =>
      itemRowFromProduct(r, r.payload as Record<string, unknown>),
    );
    await flushInventoryImport(io, items, itemMode, result);
  }
  const total = okRows.length;
  let done = 0;

  const notify = (phase: EntityId | 'done') => {
    onProgress?.({ phase, done, total, created: result.created, updated: result.updated, failed: result.failed });
  };

  const fail = (row: PlannedRow, text: string) => {
    result.failed += 1;
    result.errors.push({ entity: row.entity, line: row.line, externalRef: row.externalRef, text });
  };

  let currentPhase: EntityId | 'done' = 'customers';

  for (const row of okRows) {
    currentPhase = row.entity;
    notify(currentPhase);
    if (row.entity === 'customers' && row.payload) {
      const p = row.payload;
      try {
        const had = !!refs.salesAccount[String(p.external_ref)];
        await withRateRetry(() =>
          io.action('sales.upsert_account_v1', {
            external_ref: String(p.external_ref),
            legal_name: String(p.legal_name),
            trade_name: String(p.trade_name ?? ''),
            tax_id: String(p.tax_id ?? ''),
            line1: String(p.line1 ?? ''),
            city: String(p.city ?? ''),
            region: String(p.region ?? ''),
            postal_code: String(p.postal_code ?? ''),
            country: String(p.country ?? ''),
          }),
        );
        const hadBill = !!refs.billingClient[String(p.external_ref)];
        const accountId = await lookupSalesAccountId(io, refs, String(p.external_ref));
        const tax = String(p.tax_id ?? '');
        await withRateRetry(() =>
          io.action('billing.upsert_client_v1', {
            external_ref: String(p.external_ref),
            legal_name: String(p.legal_name),
            trade_name: String(p.trade_name ?? ''),
            tax_id_type: tax ? taxIdType(tax) : '',
            tax_id: tax,
            country: String(p.country ?? ''),
            email: String(p.email ?? ''),
            phone: String(p.phone ?? ''),
            sales_account_id: accountId ?? '',
          }),
        );
        if (!had && !hadBill) result.created += 1;
        else result.updated += 1;
      } catch (e) {
        fail(row, String((e as Error).message ?? e));
      }
    } else if (row.entity === 'contacts' && row.payload) {
      const p = row.payload;
      try {
        const had = !!refs.salesContact[String(p.external_ref)];
        await withRateRetry(() =>
          io.action('sales.upsert_contact_v1', {
            external_ref: String(p.external_ref),
            full_name: String(p.full_name),
            email: String(p.email ?? ''),
            phone: String(p.phone ?? ''),
            job_title: String(p.job_title ?? ''),
            account_external_ref: String(p.account_external_ref ?? ''),
            role: String(p.role ?? ''),
          }),
        );
        if (!had) result.created += 1;
        else result.updated += 1;
      } catch (e) {
        fail(row, String((e as Error).message ?? e));
      }
    } else if (row.entity === 'products' && row.payload) {
      const p = row.payload;
      try {
        const had = !!refs.salesProduct[String(p.external_ref)];
        await withRateRetry(() =>
          io.action('sales.upsert_product_v1', {
            external_ref: String(p.external_ref),
            sku: String(p.sku),
            name: String(p.name),
            uom: String(p.uom ?? 'un'),
            list_price_minor: String(p.list_price_minor ?? ''),
          }),
        );
        if (!had) result.created += 1;
        else result.updated += 1;
      } catch (e) {
        fail(row, String((e as Error).message ?? e));
      }
    } else if (row.entity === 'locations' && row.payload) {
      const p = row.payload;
      try {
        const code = String(p.code);
        const ext = makeExternalRef('locations', code);
        const had = !!refs.inventoryLocation[ext];
        await withRateRetry(() =>
          io.action('inventory.upsert_location_v1', {
            code,
            name: String(p.name ?? code),
          }),
        );
        if (!had) result.created += 1;
        else result.updated += 1;
        refs.inventoryLocation[ext] = refs.inventoryLocation[ext] ?? code;
      } catch (e) {
        fail(row, String((e as Error).message ?? e));
      }
    } else if (row.entity === 'stockBalances' && row.payload) {
      const p = row.payload;
      try {
        const ref = String(p.external_ref);
        const had = !!refs.inventoryStockBalance[ref];
        await withRateRetry(() =>
          io.action('inventory.import_stock_balance_v1', {
            external_ref: ref,
            sku: String(p.sku),
            qty: String(p.qty),
            location_code: String(p.location_code ?? ''),
            unit_cost_minor: String(p.unit_cost_minor ?? ''),
            reason: String(p.reason ?? ''),
          }),
        );
        if (had) result.skipped += 1;
        else {
          result.created += 1;
          refs.inventoryStockBalance[ref] = ref;
        }
      } catch (e) {
        const msg = String((e as Error).message ?? e);
        const pt =
          /outra quantidade|IMPORT_FAILED/i.test(msg)
            ? t('Opening stock: import rejected — {{reason}}', { reason: /quantidade|quantity/i.test(msg) ? msg : t('balance already imported with a different quantity') })
            : msg;
        const opening = t('Opening stock: ');
        fail(row, pt.startsWith(opening.trim()) ? pt : `${opening}${msg}`);
      }
    } else if (row.entity === 'quotes' && row.payload) {
      const p = row.payload;
      try {
        const ref = String(p.external_ref);
        const had = !!refs.salesQuote[ref];
        await withRateRetry(() =>
          io.action('sales.upsert_quote_v1', {
            external_ref: ref,
            number: String(p.number ?? ''),
            account_external_ref: String(p.account_external_ref ?? ''),
            contact_external_ref: String(p.contact_external_ref ?? ''),
            status: String(p.status ?? ''),
            quote_date: String(p.quote_date ?? ''),
            valid_until: String(p.valid_until ?? ''),
            currency: String(p.currency ?? ''),
            discount_minor: String(p.discount_minor ?? ''),
            tax_minor: String(p.tax_minor ?? ''),
            notes: String(p.notes ?? ''),
            lines: p.lines,
          }),
        );
        if (!had) result.created += 1;
        else result.updated += 1;
        refs.salesQuote[ref] = refs.salesQuote[ref] ?? ref;
      } catch (e) {
        fail(row, String((e as Error).message ?? e));
      }
    } else if (row.entity === 'orders' && row.payload) {
      const p = row.payload;
      try {
        const ref = String(p.external_ref);
        const had = !!refs.salesOrder[ref];
        await withRateRetry(() =>
          io.action('sales.upsert_order_v1', {
            external_ref: ref,
            number: String(p.number ?? ''),
            account_external_ref: String(p.account_external_ref ?? ''),
            quote_external_ref: String(p.quote_external_ref ?? ''),
            status: String(p.status ?? ''),
            promised_date: String(p.promised_date ?? ''),
            currency: String(p.currency ?? ''),
            payment_terms: String(p.payment_terms ?? ''),
            discount_minor: String(p.discount_minor ?? ''),
            tax_minor: String(p.tax_minor ?? ''),
            notes: String(p.notes ?? ''),
            lines: p.lines,
          }),
        );
        if (!had) result.created += 1;
        else result.updated += 1;
        refs.salesOrder[ref] = refs.salesOrder[ref] ?? ref;
      } catch (e) {
        fail(row, String((e as Error).message ?? e));
      }
    } else if (row.entity === 'suppliers' && row.payload) {
      const p = row.payload;
      try {
        const had = !!refs.inventorySupplier[String(p.external_ref)];
        await withRateRetry(() =>
          io.action('inventory.upsert_supplier_v1', {
            external_ref: String(p.external_ref),
            name: String(p.name),
            tax_id_type: String(p.tax_id_type ?? ''),
            tax_id: String(p.tax_id ?? ''),
            email: String(p.email ?? ''),
            phone: String(p.phone ?? ''),
            payment_terms: String(p.payment_terms ?? ''),
            active: Number(p.active) !== 0,
          }),
        );
        if (!had) result.created += 1;
        else result.updated += 1;
      } catch (e) {
        fail(row, String((e as Error).message ?? e));
      }
    } else if (row.entity === 'invoices' && row.payload) {
      const p = row.payload;
      try {
        const had = !!refs.billingInvoice[String(p.external_ref)];
        await withRateRetry(() =>
          io.action('billing.upsert_invoice_v1', {
            external_ref: String(p.external_ref),
            client_external_ref: String(p.client_external_ref),
            number: String(p.number ?? ''),
            total_minor: Number(p.total_minor),
            dolibarr_status: Number(p.dolibarr_status),
            issued_at: String(p.issued_at ?? ''),
            due_at: String(p.due_at ?? ''),
            paid_at: String(p.paid_at ?? ''),
          }),
        );
        if (!had) result.created += 1;
        else result.updated += 1;
      } catch (e) {
        fail(row, String((e as Error).message ?? e));
      }
    } else if (row.entity === 'payments' && row.payload) {
      const p = row.payload;
      try {
        const had = !!refs.billingPayment[String(p.external_ref)];
        await withRateRetry(() =>
          io.action('billing.upsert_payment_v1', {
            external_ref: String(p.external_ref),
            invoice_external_ref: String(p.invoice_external_ref),
            amount_minor: Number(p.amount_minor),
            method: String(p.method ?? ''),
            paid_at: String(p.paid_at ?? ''),
          }),
        );
        if (!had) result.created += 1;
        else result.updated += 1;
      } catch (e) {
        fail(row, String((e as Error).message ?? e));
      }
    } else if (row.entity === 'creditNotes' && row.payload) {
      const p = row.payload;
      try {
        const had = !!refs.billingCreditNote[String(p.external_ref)];
        await withRateRetry(() =>
          io.action('billing.upsert_credit_note_v1', {
            external_ref: String(p.external_ref),
            invoice_external_ref: String(p.invoice_external_ref),
            amount_minor: Number(p.amount_minor),
            reason: String(p.reason ?? ''),
            issued_on: String(p.issued_on ?? ''),
          }),
        );
        if (had) result.skipped += 1;
        else result.created += 1;
      } catch (e) {
        fail(row, String((e as Error).message ?? e));
      }
    } else if (row.entity === 'supplierBills' && row.payload) {
      const p = row.payload;
      try {
        const had = !!refs.billingBill[String(p.external_ref)];
        await withRateRetry(() =>
          io.action('billing.upsert_bill_v1', {
            external_ref: String(p.external_ref),
            supplier_name: String(p.supplier_name),
            document: String(p.document ?? ''),
            issued_on: String(p.issued_on ?? ''),
            due_on: String(p.due_on ?? ''),
            amount_minor: Number(p.amount_minor),
            status: String(p.status ?? ''),
            paid_at: String(p.paid_at ?? ''),
            notes: String(p.notes ?? ''),
          }),
        );
        if (!had) result.created += 1;
        else result.updated += 1;
      } catch (e) {
        fail(row, String((e as Error).message ?? e));
      }
    }
    done += 1;
  }
  notify('done');
  return result;
}

export function planErrors(plan: ImportPlan): ImportResult['errors'] {
  return plan.rows
    .filter((r) => r.classification === 'error')
    .map((r) => ({
      entity: r.entity,
      line: r.line,
      externalRef: r.externalRef,
      text: r.messages
        .filter((m) => m.level === 'error')
        .map((m) => m.text)
        .join('; '),
    }));
}

export function errorsToCsv(errors: ImportResult['errors']): string {
  const esc = (v: string) => {
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    if (/[",\n\r]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
    return safe;
  };
  const lines = ['entity,line,external_ref,message'];
  for (const e of errors) {
    lines.push([e.entity, String(e.line), e.externalRef, e.text].map(esc).join(','));
  }
  return lines.join('\n');
}
