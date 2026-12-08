import { describe, expect, it } from 'vitest';
import { classifyCommand, quoteArgIfNeeded, tokenizeCommand } from '../src/shared/commandParser';

describe('commandParser', () => {
  it('tokenizes Windows and POSIX quoted paths cleanly', () => {
    const tokens = tokenizeCommand('adb install -r "C:\\My Builds\\app release.apk"');
    expect(tokens).toEqual(['adb', 'install', '-r', 'C:\\My Builds\\app release.apk']);
  });

  it('quotes paths with spaces only when needed', () => {
    expect(quoteArgIfNeeded('boot.img')).toBe('boot.img');
    expect(quoteArgIfNeeded('C:\\Users\\Test User\\boot.img')).toBe(
      '"C:\\Users\\Test User\\boot.img"'
    );
  });

  it('classifies destructive fastboot and adb commands', () => {
    expect(classifyCommand('fastboot flash boot boot.img')).toMatchObject({
      tool: 'fastboot',
      isDestructive: true,
      isGlobalCommand: false
    });
    expect(classifyCommand('fastboot getvar battery-voltage')).toMatchObject({
      tool: 'fastboot',
      isDestructive: false,
      isGlobalCommand: false
    });
    expect(classifyCommand('fastboot flashing get_unlock_ability')).toMatchObject({
      tool: 'fastboot',
      isDestructive: false
    });
    expect(classifyCommand('adb devices -l')).toMatchObject({
      tool: 'adb',
      isDestructive: false,
      isGlobalCommand: true
    });
  });
});
