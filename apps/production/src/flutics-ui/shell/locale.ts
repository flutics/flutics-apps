import type { ConfigProvider } from 'antd';

type Locale = NonNullable<Parameters<typeof ConfigProvider>[0]['locale']>;

/** Embedded apps cannot import `antd/locale/pt_BR` (only bare `antd` is external). */
export const fluticsPtBrLocale = {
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
  },
  global: { placeholder: 'Selecione' },
} as Locale;

export const fluticsFormValidateMessages = {
  required: 'Campo obrigatório',
  types: { email: 'E-mail inválido', number: 'Informe um número' },
};