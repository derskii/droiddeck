import React from 'react';
import { Download, FolderOpen, RotateCcw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AccentPalette, ThemeMode } from '../../shared/types';

const ACCENT_SWATCHES: Array<{ id: AccentPalette; color: string }> = [
  { id: 'teal', color: '#4db6ac' },
  { id: 'blue', color: '#5c9bff' },
  { id: 'sage', color: '#6ec077' },
  { id: 'rose', color: '#e58885' },
  { id: 'mono', color: '#9aa5a3' }
];

const POLL_OPTIONS = [1500, 2000, 3000, 5000];

export const SettingsView: React.FC = () => {
  const { settings, updateSettings, tools, toolsProgress, installPlatformTools, t } = useApp();

  const busy = toolsProgress?.stage === 'downloading' || toolsProgress?.stage === 'extracting';

  const pickExecutable = async (field: 'customAdbPath' | 'customFastbootPath', title: string) => {
    if (!window.droiddeck) return;
    const filters =
      tools.platform === 'win32'
        ? [{ name: 'Executable', extensions: ['exe'] }]
        : [{ name: 'All Files', extensions: ['*'] }];
    const picked = await window.droiddeck.pickFile({ title, filters });
    if (picked) {
      await updateSettings({ [field]: picked });
    }
  };

  return (
    <div className="view-scroll">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t.settings.title}</h1>
        </div>
      </div>

      {/* Appearance & Language */}
      <section className="md-card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <h2 style={{ margin: 0, fontSize: 16 }}>{t.settings.appearanceGroup}</h2>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap'
          }}
        >
          <div>
            <div style={{ fontWeight: 600, fontSize: 14 }}>{t.settings.languageLabel}</div>
            <div style={{ fontSize: 12.5, color: 'var(--md-on-surface-variant)' }}>
              {t.settings.languageDesc}
            </div>
          </div>
          <div className="segmented">
            <button
              type="button"
              className={settings.language === 'ru' ? 'active' : ''}
              onClick={() => void updateSettings({ language: 'ru' })}
            >
              Русский
            </button>
            <button
              type="button"
              className={settings.language === 'en' ? 'active' : ''}
              onClick={() => void updateSettings({ language: 'en' })}
            >
              English
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap'
          }}
        >
          <div style={{ fontWeight: 600, fontSize: 14 }}>{t.settings.themeLabel}</div>
          <div className="segmented">
            {(['system', 'dark', 'light'] as ThemeMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={settings.theme === mode ? 'active' : ''}
                onClick={() => void updateSettings({ theme: mode })}
              >
                {mode === 'system'
                  ? t.settings.themeSystem
                  : mode === 'dark'
                    ? t.settings.themeDark
                    : t.settings.themeLight}
              </button>
            ))}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap'
          }}
        >
          <div>
            <div style={{ fontWeight: 600, fontSize: 14 }}>{t.settings.accentLabel}</div>
            <div style={{ fontSize: 12.5, color: 'var(--md-on-surface-variant)' }}>
              {t.settings.accents[settings.accent]}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            {ACCENT_SWATCHES.map((swatch) => (
              <button
                key={swatch.id}
                type="button"
                className={`accent-swatch ${settings.accent === swatch.id ? 'active' : ''}`}
                style={{ background: swatch.color }}
                title={t.settings.accents[swatch.id]}
                onClick={() => void updateSettings({ accent: swatch.id })}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Monitoring & Execution */}
      <section className="md-card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <h2 style={{ margin: 0, fontSize: 16 }}>{t.settings.behaviorGroup}</h2>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap'
          }}
        >
          <div>
            <div style={{ fontWeight: 600, fontSize: 14 }}>{t.settings.pollLabel}</div>
            <div style={{ fontSize: 12.5, color: 'var(--md-on-surface-variant)' }}>
              {t.settings.pollDesc}
            </div>
          </div>
          <div className="segmented">
            {POLL_OPTIONS.map((ms) => (
              <button
                key={ms}
                type="button"
                className={settings.pollIntervalMs === ms ? 'active' : ''}
                onClick={() => void updateSettings({ pollIntervalMs: ms })}
              >
                {(ms / 1000).toFixed(1)}s
              </button>
            ))}
          </div>
        </div>

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            cursor: 'pointer'
          }}
        >
          <div>
            <div style={{ fontWeight: 600, fontSize: 14 }}>{t.settings.autoTargetLabel}</div>
            <div style={{ fontSize: 12.5, color: 'var(--md-on-surface-variant)' }}>
              {t.settings.autoTargetDesc}
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.autoTargetDevice}
            onChange={(e) => void updateSettings({ autoTargetDevice: e.target.checked })}
            style={{ width: 18, height: 18 }}
          />
        </label>
      </section>

      {/* Binaries */}
      <section className="md-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 16 }}>{t.settings.binariesGroup}</h2>
          <button
            type="button"
            className="btn btn-filled btn-sm"
            disabled={busy}
            onClick={() => void installPlatformTools()}
          >
            <Download size={14} />
            {busy
              ? `${toolsProgress?.percent ?? 0}%`
              : tools.bundledInstalled
                ? t.settings.reinstallPlatformTools
                : t.settings.installPlatformTools}
          </button>
        </div>

        <div className="kv-tile" style={{ gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span className="kv-label">{t.settings.adbPathLabel}</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn btn-outlined btn-sm"
                onClick={() => void pickExecutable('customAdbPath', t.settings.adbPathLabel)}
              >
                <FolderOpen size={13} /> {t.settings.browse}
              </button>
              {settings.customAdbPath && (
                <button
                  type="button"
                  className="btn btn-outlined btn-sm"
                  onClick={() => void updateSettings({ customAdbPath: '' })}
                >
                  <RotateCcw size={13} /> {t.settings.resetAuto}
                </button>
              )}
            </div>
          </div>
          <span className="kv-value mono" style={{ fontSize: 12.5 }}>
            {tools.adbPath || t.settings.notDetected}
          </span>
          {tools.adbVersion && (
            <span style={{ fontSize: 11.5, color: 'var(--md-on-surface-variant)' }}>
              {tools.adbVersion}
            </span>
          )}
        </div>

        <div className="kv-tile" style={{ gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span className="kv-label">{t.settings.fastbootPathLabel}</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn btn-outlined btn-sm"
                onClick={() => void pickExecutable('customFastbootPath', t.settings.fastbootPathLabel)}
              >
                <FolderOpen size={13} /> {t.settings.browse}
              </button>
              {settings.customFastbootPath && (
                <button
                  type="button"
                  className="btn btn-outlined btn-sm"
                  onClick={() => void updateSettings({ customFastbootPath: '' })}
                >
                  <RotateCcw size={13} /> {t.settings.resetAuto}
                </button>
              )}
            </div>
          </div>
          <span className="kv-value mono" style={{ fontSize: 12.5 }}>
            {tools.fastbootPath || t.settings.notDetected}
          </span>
          {tools.fastbootVersion && (
            <span style={{ fontSize: 11.5, color: 'var(--md-on-surface-variant)' }}>
              {tools.fastbootVersion}
            </span>
          )}
        </div>
      </section>

      <section className="md-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div style={{ fontWeight: 600, fontSize: 14 }}>{t.settings.aboutGroup}</div>
          <div style={{ fontSize: 12.5, color: 'var(--md-on-surface-variant)' }}>
            {t.settings.aboutDesc}
          </div>
        </div>
        <span className="badge badge-neutral mono">v1.0.0</span>
      </section>
    </div>
  );
};
