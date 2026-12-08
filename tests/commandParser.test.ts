import { describe, expect, it } from 'vitest';
import {
  classifyCommand,
  formatArgsForDisplay,
  quoteArgIfNeeded,
  tokenizeCommand
} from '../src/shared/commandParser';

describe('commandParser', () => {
  it('tokenizes Windows, POSIX, and Cyrillic paths with spaces cleanly', () => {
    const tokens = tokenizeCommand('adb install -r "C:\\Мои сборки\\Прошивка тест.apk"');
    expect(tokens).toEqual(['adb', 'install', '-r', 'C:\\Мои сборки\\Прошивка тест.apk']);
  });

  it('quotes paths with spaces or special shell chars', () => {
    expect(quoteArgIfNeeded('boot.img')).toBe('boot.img');
    expect(quoteArgIfNeeded('C:\\Users\\Тест Пользователь\\boot (1).img')).toBe(
      '"C:\\Users\\Тест Пользователь\\boot (1).img"'
    );
    expect(formatArgsForDisplay('fastboot', ['-s', 'ABC', 'flash', 'boot', 'C:\\Прошивка 1\\boot.img'])).toBe(
      'fastboot -s ABC flash boot "C:\\Прошивка 1\\boot.img"'
    );
  });

  it('classifies destructive fastboot and adb commands including erase frp and -s prefix', () => {
    expect(classifyCommand('fastboot erase frp')).toMatchObject({
      tool: 'fastboot',
      isDestructive: true,
      actionKind: 'erase',
      targetPartition: 'frp',
      isGlobalCommand: false
    });
    expect(classifyCommand('fastboot -s 28191FDF60019K flash boot boot.img')).toMatchObject({
      tool: 'fastboot',
      isDestructive: true,
      actionKind: 'flash',
      targetPartition: 'boot',
      hasExplicitTarget: true,
      explicitSerial: '28191FDF60019K',
      isGlobalCommand: false
    });
    expect(classifyCommand('fastboot erase abl')).toMatchObject({
      tool: 'fastboot',
      isDestructive: true,
      actionKind: 'erase',
      targetPartition: 'abl'
    });
    expect(classifyCommand('fastboot -w')).toMatchObject({
      tool: 'fastboot',
      isDestructive: true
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
    expect(classifyCommand('adb shell pm clear com.example.app')).toMatchObject({
      tool: 'adb',
      isDestructive: true
    });
    expect(classifyCommand('adb devices -l')).toMatchObject({
      tool: 'adb',
      isDestructive: false,
      isGlobalCommand: true
    });
  });
});
