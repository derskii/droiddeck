import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { AppSettings, Locale } from '../shared/types';
import { validateSettingsPatch } from '../shared/validation';

function detectDefaultLocale(): Locale {
  try {
    const loc = app.getLocale().toLowerCase();
    return loc.startsWith('ru') ? 'ru' : 'en';
  } catch {
    return 'en';
  }
}

export class SettingsStore {
  private filePath: string;
  private cache: AppSettings;

  constructor() {
    this.filePath = path.join(app.getPath('userData'), 'settings.json');
    this.cache = this.loadFromDisk();
  }

  private getDefaults(): AppSettings {
    return {
      language: detectDefaultLocale(),
      theme: 'dark',
      accent: 'teal',
      uiStyle: 'md3',
      pollIntervalMs: 2000,
      autoTargetDevice: true,
      customAdbPath: '',
      customFastbootPath: ''
    };
  }

  private loadFromDisk(): AppSettings {
    const defaults = this.getDefaults();
    try {
      if (!fs.existsSync(this.filePath)) {
        return defaults;
      }
      const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as unknown;
      const clean = validateSettingsPatch(raw);
      return {
        ...defaults,
        ...clean
      };
    } catch {
      return defaults;
    }
  }

  get(): AppSettings {
    return { ...this.cache };
  }

  update(rawPatch: unknown): AppSettings {
    const patch = validateSettingsPatch(rawPatch);
    this.cache = {
      ...this.cache,
      ...patch
    };
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.cache, null, 2), 'utf8');
    } catch {
      // Ignore write errors on read-only profiles
    }
    return this.get();
  }
}

export class CommandHistoryStore {
  private filePath: string;
  private entries: string[];

  constructor(private maxEntries = 100) {
    this.filePath = path.join(app.getPath('userData'), 'history.json');
    this.entries = this.load();
  }

  private load(): string[] {
    try {
      if (!fs.existsSync(this.filePath)) return [];
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((x): x is string => typeof x === 'string' && x.trim().length > 0 && !x.includes('\0'))
        .slice(0, this.maxEntries);
    } catch {
      return [];
    }
  }

  private save(): void {
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.entries, null, 2), 'utf8');
    } catch {
      // Ignore write errors on read-only profiles
    }
  }

  get(): string[] {
    return [...this.entries];
  }

  add(command: string): string[] {
    const trimmed = command.trim();
    if (!trimmed || trimmed.length > 4096 || trimmed.includes('\0')) {
      return this.get();
    }
    this.entries = [trimmed, ...this.entries.filter((c) => c !== trimmed)].slice(0, this.maxEntries);
    this.save();
    return this.get();
  }

  clear(): string[] {
    this.entries = [];
    this.save();
    return [];
  }
}
