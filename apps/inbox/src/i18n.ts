import { setupAppI18n } from './flutics-ui';
import en from './locales/en';
import ptBR from './locales/pt-BR';

setupAppI18n(en, ptBR);

export { t } from './flutics-ui';
