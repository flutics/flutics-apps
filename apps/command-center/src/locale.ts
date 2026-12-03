import type { ConfigProvider } from 'antd';

type Locale = NonNullable<Parameters<typeof ConfigProvider>[0]['locale']>;

/** Embedded apps cannot import `antd/locale/pt_BR` (only bare `antd` is external). */
export const ptBR = {
  locale: 'pt-br',
  Empty: { description: 'Sem dados' },
  Modal: { okText: 'OK', cancelText: 'Cancelar', justOkText: 'OK' },
  Popconfirm: { okText: 'OK', cancelText: 'Cancelar' },
  Table: {
    filterConfirm: 'OK',
    filterReset: 'Limpar',
    emptyText: 'Sem dados',
    sortTitle: 'Ordenar',
    expand: 'Expandir',
    collapse: 'Recolher',
    triggerDesc: 'Ordenar do maior para o menor',
    triggerAsc: 'Ordenar do menor para o maior',
    cancelSort: 'Cancelar ordenação',
  },
  global: { placeholder: 'Selecione', close: 'Fechar' },
} as Locale;
