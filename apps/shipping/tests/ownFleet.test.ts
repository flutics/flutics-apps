import { describe, expect, it } from 'vitest';
import { t } from '../src/i18n';
import { OWN_FLEET } from '../src/model';
import { isOwnFleet } from '../src/tracking';

const item = (tags: string[]) => ({ id: 'x', title: 'Shipment', stage: 'separar', tags });

describe('isOwnFleet', () => {
  it('recognizes both the canonical and the localized own-fleet tag', () => {
    expect(isOwnFleet(item([OWN_FLEET]))).toBe(true);
    expect(isOwnFleet(item([t(OWN_FLEET)]))).toBe(true);
    expect(isOwnFleet(item([t('Customer')]))).toBe(false);
    expect(isOwnFleet(item([]))).toBe(false);
  });
});
