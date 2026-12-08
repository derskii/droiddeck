import { describe, expect, it } from 'vitest';
import { en } from '../src/shared/i18n/en';
import { ru } from '../src/shared/i18n/ru';

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (Array.isArray(v)) {
      keys.push(full);
    } else if (v && typeof v === 'object') {
      keys.push(...flattenKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
      expect(String(v).trim().length, `Empty i18n key ${full}`).toBeGreaterThan(0);
    }
  }
  return keys.sort();
}

describe('i18n dictionaries', () => {
  it('en and ru dictionaries have identical keys and non-empty values', () => {
    const enKeys = flattenKeys(en as unknown as Record<string, unknown>);
    const ruKeys = flattenKeys(ru as unknown as Record<string, unknown>);
    expect(ruKeys).toEqual(enKeys);
  });
});
