import { t } from '../i18n';
/** Uppercase slug for `save_location.code` (A–Z, 0–9, hyphen; max 24). */
export function locationCodeFromName(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  return slug || t('LOCATION');
}