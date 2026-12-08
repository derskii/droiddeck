import React, { useEffect, useState } from 'react';
import { Minus, Square, Copy, X, Terminal } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const TitleBar: React.FC = () => {
  const { t, selectedDevice, devices, setActiveTab } = useApp();
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    if (!window.droiddeck) return;
    void window.droiddeck.isMaximized().then(setMaximized);
    return window.droiddeck.onWindowMaximizeChange(setMaximized);
  }, []);

  const dotClass = !selectedDevice
    ? 'status-dot'
    : selectedDevice.transport === 'fastboot'
      ? 'status-dot fastboot'
      : 'status-dot live';

  const modeBadge = selectedDevice
    ? selectedDevice.mode === 'fastbootd'
      ? t.status.fastbootdReady
      : selectedDevice.transport === 'fastboot'
        ? t.status.fastbootReady
        : selectedDevice.mode === 'adb'
          ? t.status.adbReady
          : selectedDevice.mode.toUpperCase()
    : null;

  return (
    <header className="titlebar">
      <div className="titlebar-left">
        <div className="titlebar-brand">
          <span className="brand-mark">
            <Terminal size={14} strokeWidth={2.5} />
          </span>
          <span>{t.appName}</span>
          <span className="brand-sub">{t.tagline}</span>
        </div>
      </div>

      <div className="titlebar-center no-drag">
        <button
          type="button"
          className="device-pill"
          onClick={() => setActiveTab('dashboard')}
          title={selectedDevice?.serial ?? t.status.noDevicePill}
        >
          <span className={dotClass} />
          {selectedDevice ? (
            <>
              <span>{selectedDevice.model || selectedDevice.product || selectedDevice.serial}</span>
              <span
                className={`badge ${
                  selectedDevice.transport === 'fastboot' ? 'badge-fastboot' : 'badge-adb'
                }`}
                style={{ height: 20, fontSize: 10, padding: '0 8px' }}
              >
                {modeBadge}
              </span>
              {selectedDevice.battery?.level !== undefined && (
                <span style={{ color: 'var(--md-on-surface-variant)', fontSize: 12 }}>
                  {selectedDevice.battery.level}%
                </span>
              )}
              {devices.length > 1 && (
                <span style={{ color: 'var(--md-on-surface-variant)', fontSize: 11 }}>
                  +{devices.length - 1}
                </span>
              )}
            </>
          ) : (
            <span style={{ color: 'var(--md-on-surface-variant)' }}>{t.status.noDevicePill}</span>
          )}
        </button>
      </div>

      <div className="titlebar-right no-drag">
        <div className="win-controls">
          <button
            type="button"
            className="win-btn"
            aria-label="Minimize"
            onClick={() => void window.droiddeck?.windowAction('minimize')}
          >
            <Minus size={15} />
          </button>
          <button
            type="button"
            className="win-btn"
            aria-label="Maximize"
            onClick={() => void window.droiddeck?.windowAction('maximize')}
          >
            {maximized ? <Copy size={13} /> : <Square size={13} />}
          </button>
          <button
            type="button"
            className="win-btn close"
            aria-label="Close"
            onClick={() => void window.droiddeck?.windowAction('close')}
          >
            <X size={15} />
          </button>
        </div>
      </div>
    </header>
  );
};
