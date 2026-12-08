import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { AppSettings, Locale } from '../shared/types';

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
      const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Partial<AppSettings>;
      return {
        ...defaults,
        ...raw,
        pollIntervalMs:
          typeof raw.pollIntervalMs === 'number' && raw.pollIntervalMs >= 1000
            ? raw.pollIntervalMs
            : defaults.pollIntervalMs
      };
    } catch {
      return defaults;
    }
  }

  get(): AppSettings {
    return { ...this.cache };
  }

  update(patch: Partial<AppSettings>): AppSettings {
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
