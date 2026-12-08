import { describe, expect, it } from 'vitest';
import { applyCompletion, getCompletions } from '../src/shared/autocomplete';
import { findPartitionInfo, PARTITIONS } from '../src/shared/partitions';
import type { DeviceInfo } from '../src/shared/types';

const fbDevice: DeviceInfo = {
  serial: '28191FDF60019K',
  mode: 'fastboot',
  transport: 'fastboot',
  model: 'OnePlus 12'
};

describe('autocomplete', () => {
  it('completes `fas` -> `fastboot ` with inline ghost suffix `tboot`', () => {
    const res = getCompletions('fas', 'ru');
    expect(res.ghostSuffix).toBe('tboot');
    expect(res.suggestions[0]?.insertText).toBe('fastboot');

    const completed = applyCompletion('fas', res.suggestions[0]);
    expect(completed).toBe('fastboot ');
  });

  it('completes `fastboot erase fr` -> `fastboot erase frp` with RU/EN explanation', () => {
    const res = getCompletions('fastboot erase fr', 'ru');
    expect(res.ghostSuffix).toBe('p');
    expect(res.suggestions[0]?.insertText).toBe('frp');
    expect(res.suggestions[0]?.dangerous).toBe(true);
    expect(res.suggestions[0]?.description).toContain('Factory Reset Protection');
    expect(applyCompletion('fastboot erase fr', res.suggestions[0])).toBe('fastboot erase frp');
  });

  it('completes nested subcommands and partitions with pre-subcommand flags', () => {
    const step1 = getCompletions('fastboot --disable-verity fl', 'en');
    expect(step1.ghostSuffix).toBe('ash');
    const afterFlash = applyCompletion('fastboot --disable-verity fl', step1.suggestions[0]);
    expect(afterFlash).toBe('fastboot --disable-verity flash ');

    const step2 = getCompletions(`${afterFlash}vbm`, 'en');
    expect(step2.suggestions[0]?.insertText).toBe('vbmeta');
  });

  it('suggests connected device serials after `-s ` and prioritizes active device mode', () => {
    const rootRes = getCompletions('', 'en', { selectedDevice: fbDevice, devices: [fbDevice] });
    expect(rootRes.suggestions[0]?.insertText).toBe('fastboot');
    expect(rootRes.suggestions[0]?.deviceHint).toBe(true);

    const serialRes = getCompletions('fastboot -s 2819', 'en', {
      selectedDevice: fbDevice,
      devices: [fbDevice]
    });
    expect(serialRes.suggestions[0]?.insertText).toBe('28191FDF60019K');
    expect(serialRes.ghostSuffix).toBe('1FDF60019K');
  });

  it('supports multi-word adb shell recipes and localized descriptions', () => {
    const ruRes = getCompletions('adb shell dum', 'ru');
    expect(ruRes.suggestions[0]?.insertText).toBe('dumpsys battery');
    expect(applyCompletion('adb shell dum', ruRes.suggestions[0])).toBe('adb shell dumpsys battery');

    const enRes = getCompletions('adb reb', 'en');
    const ruReb = getCompletions('adb reb', 'ru');
    expect(ruReb.suggestions[0].description).not.toBe(enRes.suggestions[0].description);
  });

  it('classifies fatal and critical partitions with full RU/EN details and backup hints', () => {
    for (const p of PARTITIONS) {
      expect(p.detailsEn.trim().length, `Missing detailsEn for ${p.name}`).toBeGreaterThan(10);
      expect(p.detailsRu.trim().length, `Missing detailsRu for ${p.name}`).toBeGreaterThan(10);
    }
    expect(findPartitionInfo('abl')).toMatchObject({ risk: 'fatal', backupable: false });
    expect(findPartitionInfo('xbl')).toMatchObject({ risk: 'fatal', backupable: false });
    expect(findPartitionInfo('preloader')).toMatchObject({ risk: 'fatal', backupable: false });
    expect(findPartitionInfo('efs')).toMatchObject({ risk: 'critical', backupable: true });
    expect(findPartitionInfo('nvram')).toMatchObject({ risk: 'critical', backupable: true });
    expect(findPartitionInfo('persist')).toMatchObject({ risk: 'critical', backupable: true });

    const eraseAbl = getCompletions('fastboot erase ab', 'ru');
    expect(eraseAbl.suggestions[0]).toMatchObject({
      insertText: 'abl',
      risk: 'fatal'
    });
    expect(eraseAbl.suggestions[0].details).toContain('EDL');
  });
});
