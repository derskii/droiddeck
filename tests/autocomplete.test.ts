import { describe, expect, it } from 'vitest';
import { applyCompletion, getCompletions } from '../src/shared/autocomplete';

describe('autocomplete', () => {
  it('completes `fas` -> `fastboot ` with inline ghost suffix `tboot`', () => {
    const res = getCompletions('fas', 'ru');
    expect(res.ghostSuffix).toBe('tboot');
    expect(res.suggestions[0]?.insertText).toBe('fastboot');

    const completed = applyCompletion('fas', res.suggestions[0]);
    expect(completed).toBe('fastboot ');
  });

  it('completes nested subcommands and partitions on Tab', () => {
    const step1 = getCompletions('fastboot fl', 'en');
    expect(step1.ghostSuffix).toBe('ash');
    const afterFlash = applyCompletion('fastboot fl', step1.suggestions[0]);
    expect(afterFlash).toBe('fastboot flash ');

    const step2 = getCompletions(`${afterFlash}init_b`, 'en');
    expect(step2.ghostSuffix).toBe('oot');
    const afterPart = applyCompletion(`${afterFlash}init_b`, step2.suggestions[0]);
    expect(afterPart).toBe('fastboot flash init_boot ');
  });

  it('supports multi-word adb shell recipes', () => {
    const res = getCompletions('adb shell dum', 'ru');
    expect(res.suggestions[0]?.insertText).toBe('dumpsys battery');
    expect(applyCompletion('adb shell dum', res.suggestions[0])).toBe('adb shell dumpsys battery');
  });

  it('provides localized Russian and English descriptions', () => {
    const ruRes = getCompletions('adb reb', 'ru');
    const enRes = getCompletions('adb reb', 'en');
    expect(ruRes.suggestions[0].description).not.toBe(enRes.suggestions[0].description);
  });
});
