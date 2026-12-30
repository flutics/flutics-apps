import i18next from 'i18next';
import type { ConfigProvider } from 'antd';
import type { Locale } from '@flutics/sdk';
import { getLocale } from '@flutics/sdk';
import { fluticsFormValidateMessages, fluticsPtBrLocale } from './shell/locale';

export type Catalog = Record<string, string>;

const BASE_EN: Catalog = {
  'Could not load': 'Could not load',
  Clear: 'Clear',
  'Search (shortcut {{key}})': 'Search (shortcut {{key}})',
  'Shortcut: {{key}}': 'Shortcut: {{key}}',
  empty: 'empty',
  Edit: 'Edit',
  Apps: 'Apps',
  'Switch app': 'Switch app',
  Sales: 'Sales',
  Production: 'Production',
  Shipping: 'Shipping',
  Billing: 'Billing',
  Inventory: 'Inventory',
  Inbox: 'Inbox',
  'Command Center': 'Command Center',
  Import: 'Import',
  Retry: 'Retry',
  'Check your connection and try again.': 'Check your connection and try again.',
  Yes: 'Yes',
  No: 'No',
  'Could not open the record': 'Could not open the record',
  'No connection. Check the network and try again.': 'No connection. Check the network and try again.',
  'Too many attempts in a short time. Wait a minute.': 'Too many attempts in a short time. Wait a minute.',
  'You do not have permission to do this.': 'You do not have permission to do this.',
  'A record with that data already exists.': 'A record with that data already exists.',
  'Could not complete. Try again.': 'Could not complete. Try again.',
  'Order confirmed': 'Order confirmed',
  'Order cancelled': 'Order cancelled',
  'Order gate changed': 'Order gate changed',
  'Reservation requested': 'Reservation requested',
  'Work order requested': 'Work order requested',
  'Delivery recorded': 'Delivery recorded',
  'Product needs item': 'Product needs item',
  'Order reserved': 'Order reserved',
  'Purchase received': 'Purchase received',
  'Receipt reversed': 'Receipt reversed',
  'Order payment changed': 'Order payment changed',
  'Shipment dispatched': 'Shipment dispatched',
  'Shipment delivered': 'Shipment delivered',
  'Deferred: workspace deliveries_per_minute quota exceeded; retrying next minute':
    'Deferred: workspace deliveries_per_minute quota exceeded; retrying next minute',
  Event: 'Event',
  Action: 'Action',
  State: 'State',
  Counters: 'Counters',
  'Last run': 'Last run',
  Status: 'Status',
  Detail: 'Detail',
  Type: 'Type',
  Subject: 'Subject',
  When: 'When',
  Done: 'Done',
  Pending: 'Pending',
  Retrying: 'Retrying',
  Failed: 'Failed',
  Parked: 'Parked',
  Active: 'Active',
  Paused: 'Paused',
  '{{done}} completed · {{pending}} pending · {{retrying}} retrying · {{dead}} failed · {{parked}} parked':
    '{{done}} completed · {{pending}} pending · {{retrying}} retrying · {{dead}} failed · {{parked}} parked',
  'Could not load automations': 'Could not load automations',
  Subscriptions: 'Subscriptions',
  'No permission': 'No permission',
  'You need permission to read this app to see its automations.': 'You need permission to read this app to see its automations.',
  'Could not query events and deliveries. Try again.': 'Could not query events and deliveries. Try again.',
  'No automations configured in this app.': 'No automations configured in this app.',
  'Subscriptions in this app': 'Subscriptions in this app',
  'This app does not consume events from other apps.': 'This app does not consume events from other apps.',
  'Recent deliveries': 'Recent deliveries',
  'No recent deliveries.': 'No recent deliveries.',
  'Events published by this app': 'Events published by this app',
  'This app has not published any events yet.': 'This app has not published any events yet.',
  'Read-only — counters and status for this app automations. Event payloads are not shown.':
    'Read-only — counters and status for this app automations. Event payloads are not shown.',
};

const BASE_PT: Catalog = {
  'Could not load': 'Não foi possível carregar',
  Clear: 'Limpar',
  'Search (shortcut {{key}})': 'Buscar (atalho {{key}})',
  'Shortcut: {{key}}': 'Atalho: {{key}}',
  empty: 'vazio',
  Edit: 'Editar',
  Apps: 'Apps',
  'Switch app': 'Switch app',
  Sales: 'Vendas',
  Production: 'Produção',
  Shipping: 'Expedição',
  Billing: 'Faturamento',
  Inventory: 'Estoque',
  Inbox: 'Inbox',
  'Command Center': 'Centro de comando',
  Import: 'Importação',
  Retry: 'Tentar novamente',
  'Check your connection and try again.': 'Verifique sua conexão e tente novamente.',
  Yes: 'Sim',
  No: 'Não',
  'Could not open the record': 'Não foi possível abrir o registro',
  'No connection. Check the network and try again.': 'Sem conexão. Verifique a rede e tente de novo.',
  'Too many attempts in a short time. Wait a minute.': 'Muitas tentativas em pouco tempo. Aguarde um minuto.',
  'You do not have permission to do this.': 'Você não tem permissão para fazer isso.',
  'A record with that data already exists.': 'Já existe um registro com esses dados.',
  'Could not complete. Try again.': 'Não foi possível concluir. Tente de novo.',
  'Order confirmed': 'Pedido confirmado',
  'Order cancelled': 'Pedido cancelado',
  'Order gate changed': 'Liberação do pedido alterada',
  'Reservation requested': 'Reserva solicitada',
  'Work order requested': 'Ordem de produção solicitada',
  'Delivery recorded': 'Entrega registrada',
  'Product needs item': 'Produto precisa de item',
  'Order reserved': 'Pedido reservado',
  'Purchase received': 'Compra recebida',
  'Receipt reversed': 'Recebimento estornado',
  'Order payment changed': 'Pagamento do pedido alterado',
  'Shipment dispatched': 'Remessa despachada',
  'Shipment delivered': 'Remessa entregue',
  'Deferred: workspace deliveries_per_minute quota exceeded; retrying next minute':
    'Adiada: limite de entregas por minuto do espaço de trabalho; tenta de novo no próximo minuto',
  Event: 'Evento',
  Action: 'Ação',
  State: 'Estado',
  Counters: 'Contadores',
  'Last run': 'Última execução',
  Status: 'Status',
  Detail: 'Detalhe',
  Type: 'Tipo',
  Subject: 'Assunto',
  When: 'Quando',
  Done: 'Concluída',
  Pending: 'Pendente',
  Retrying: 'Tentando de novo',
  Failed: 'Falhou',
  Parked: 'Parada',
  Active: 'Ativa',
  Paused: 'Pausada',
  '{{done}} completed · {{pending}} pending · {{retrying}} retrying · {{dead}} failed · {{parked}} parked':
    '{{done}} concluídas · {{pending}} pendentes · {{retrying}} tentando de novo · {{dead}} falhas · {{parked}} paradas',
  'Could not load automations': 'Falha ao carregar automações',
  Subscriptions: 'Inscrições',
  'No permission': 'Sem permissão',
  'You need permission to read this app to see its automations.':
    'Você precisa de permissão para ler este app para ver as automações.',
  'Could not query events and deliveries. Try again.': 'Não foi possível consultar eventos e entregas. Tente novamente.',
  'No automations configured in this app.': 'Nenhuma automação configurada neste app.',
  'Subscriptions in this app': 'Inscrições neste app',
  'This app does not consume events from other apps.': 'Este app não consome eventos de outros apps.',
  'Recent deliveries': 'Entregas recentes',
  'No recent deliveries.': 'Nenhuma entrega recente.',
  'Events published by this app': 'Eventos publicados por este app',
  'This app has not published any events yet.': 'Este app ainda não publicou eventos.',
  'Read-only — counters and status for this app automations. Event payloads are not shown.':
    'Somente leitura — contadores e status das automações deste app. Payloads dos eventos não são exibidos.',
};

function init(resources?: { en: Catalog; 'pt-BR': Catalog }) {
  if (i18next.isInitialized) return;
  void i18next.init({
    lng: 'en',
    fallbackLng: 'en',
    keySeparator: false,
    nsSeparator: false,
    initImmediate: false,
    interpolation: { escapeValue: false },
    resources: {
      en: { translation: { ...BASE_EN, ...(resources?.en ?? {}) } },
      'pt-BR': { translation: { ...BASE_PT, ...(resources?.['pt-BR'] ?? {}) } },
    },
  });
}

/** Install shared + app catalogs once per app bundle. */
export function setupAppI18n(en: Catalog = {}, ptBR: Catalog = {}): void {
  init({ en, 'pt-BR': ptBR });
  if (i18next.isInitialized) {
    i18next.addResourceBundle('en', 'translation', { ...BASE_EN, ...en }, true, true);
    i18next.addResourceBundle('pt-BR', 'translation', { ...BASE_PT, ...ptBR }, true, true);
  }
}

export function currentLocale(): Locale {
  try {
    return getLocale() === 'pt-BR' ? 'pt-BR' : 'en';
  } catch {
    return 'en';
  }
}

export function t(key: string, vars?: Record<string, unknown>, locale: Locale = currentLocale()): string {
  init();
  return i18next.t(key, { ...(vars || {}), lng: locale });
}

export function antdLocale(locale: Locale): NonNullable<Parameters<typeof ConfigProvider>[0]['locale']> | undefined {
  return locale === 'pt-BR' ? fluticsPtBrLocale : undefined;
}

export function validateMessages(locale: Locale) {
  return locale === 'pt-BR' ? fluticsFormValidateMessages : undefined;
}

/** Live-localized record of English source labels (keeps enumeration and object shape). */
export function localized<T extends Record<string, string>>(en: T): T {
  return new Proxy(en, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      return typeof value === 'string' ? t(value) : value;
    },
  });
}

const SKIP_LIST_KEYS = new Set([
  'key', 'value', 'path', 'to', 'href', 'id', 'field', 'code', 'type', 'stage', 'status', 'kind',
  'icon', 'action', 'query', 'app', 'entity', 'role', 'route', 'slug', 'color', 'tone', 'bg', 'fg', 'aliases',
]);

function localizeItem(value: unknown): unknown {
  if (typeof value === 'string') return t(value);
  if (Array.isArray(value)) {
    return new Proxy(value, {
      get(target, prop, receiver) {
        const v = Reflect.get(target, prop, receiver);
        return typeof prop === 'string' && /^\d+$/.test(prop) ? localizeItem(v) : v;
      },
    });
  }
  if (value && typeof value === 'object' && !('$$typeof' in (value as object))) {
    return new Proxy(value as object, {
      get(target, prop, receiver) {
        const v = Reflect.get(target, prop, receiver);
        if (typeof prop === 'string' && !SKIP_LIST_KEYS.has(prop) && typeof v === 'string') return t(v);
        if (v && typeof v === 'object' && !('$$typeof' in (v as object))) return localizeItem(v);
        return v;
      },
    });
  }
  return value;
}

/** Live-localized list/object of options: translates string display fields, leaving keys, values and icons untouched. */
export function localizedList<T>(items: T): T {
  return localizeItem(items) as T;
}

/** Live-localized record whose entries carry a `label` field. */
export function localizedMeta<T extends Record<string, { label: string; [k: string]: unknown }>>(en: T): T {
  return new Proxy(en, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (value && typeof value === 'object' && typeof (value as { label?: unknown }).label === 'string') {
        return { ...value, label: t((value as { label: string }).label) };
      }
      return value;
    },
  });
}
