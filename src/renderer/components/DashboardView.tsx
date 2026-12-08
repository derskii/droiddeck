import React, { useState } from 'react';
import {
  Smartphone,
  RefreshCw,
  Copy,
  Check,
  Power,
  RotateCcw,
  HardDrive,
  ShieldAlert,
  Usb
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BatteryCard } from './BatteryCard';
import { PlatformToolsBanner } from './PlatformToolsBanner';

export const DashboardView: React.FC = () => {
  const {
    devices,
    selectedDevice,
    setSelectedSerial,
    batteryHistory,
    refreshDevices,
    executeCommand,
    t
  } = useApp();

  const [copied, setCopied] = useState(false);
  const [showVarsModal, setShowVarsModal] = useState(false);

  const copySerial = (serial: string) => {
    void navigator.clipboard.writeText(serial);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const runPowerAction = (cmd: string) => {
    void executeCommand(cmd, { switchToConsole: true });
  };

  return (
    <div className="view-scroll">
      <PlatformToolsBanner />

      <div className="page-header">
        <div>
          <h1 className="page-title">{t.dashboard.connectedDevices}</h1>
          <p className="page-subtitle">{t.dashboard.autoPollingHint}</p>
        </div>
        <button type="button" className="btn btn-tonal btn-sm" onClick={() => void refreshDevices()}>
          <RefreshCw size={14} />
          {t.dashboard.refreshNow}
        </button>
      </div>

      {devices.length === 0 ? (
        <div
          className="md-card"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            padding: '44px 28px',
            gap: 14
          }}
        >
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: '20px',
              background: 'var(--md-primary-container)',
              color: 'var(--md-on-primary-container)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Usb size={28} />
          </div>
          <h2 style={{ margin: 0, fontSize: 18 }}>{t.dashboard.emptyTitle}</h2>
          <p
            style={{
              margin: 0,
              maxWidth: 520,
              fontSize: 13.5,
              color: 'var(--md-on-surface-variant)',
              lineHeight: 1.55
            }}
          >
            {t.dashboard.emptyBody}
          </p>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              marginTop: 6,
              fontSize: 12.5,
              color: 'var(--md-on-surface-variant)',
              textAlign: 'left',
              background: 'var(--md-surface-container-low)',
              padding: '14px 18px',
              borderRadius: 'var(--radius-md)',
              maxWidth: 520,
              width: '100%'
            }}
          >
            <span>1. {t.dashboard.emptyStep1}</span>
            <span>2. {t.dashboard.emptyStep2}</span>
            <span>3. {t.dashboard.emptyStep3}</span>
          </div>
          <span
            className="badge badge-neutral"
            style={{ marginTop: 4, textTransform: 'none', fontWeight: 500 }}
          >
            <span className="status-dot live" style={{ width: 7, height: 7 }} />
            {t.status.listening}
          </span>
        </div>
      ) : (
        <>
          <div className="device-strip">
            {devices.map((dev) => {
              const active = selectedDevice?.serial === dev.serial;
              const badgeCls =
                dev.mode === 'unauthorized' || dev.mode === 'offline'
                  ? 'badge-error'
                  : dev.transport === 'fastboot'
                    ? 'badge-fastboot'
                    : 'badge-adb';
              const modeLabel =
                dev.mode === 'fastbootd'
                  ? t.status.fastbootdReady
                  : dev.transport === 'fastboot'
                    ? t.status.fastbootReady
                    : dev.mode === 'adb'
                      ? t.status.adbReady
                      : dev.mode.toUpperCase();

              return (
                <button
                  key={`${dev.transport}-${dev.serial}`}
                  type="button"
                  className={`device-card-chip ${active ? 'selected' : ''}`}
                  onClick={() => setSelectedSerial(dev.serial)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                    <Smartphone size={20} style={{ flexShrink: 0 }} />
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: 14,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}
                      >
                        {dev.model || dev.product || dev.serial}
                      </div>
                      <div className="mono" style={{ fontSize: 11.5, opacity: 0.78 }}>
                        {dev.serial}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {dev.battery?.level !== undefined && (
                      <span style={{ fontSize: 12.5, fontWeight: 600 }}>{dev.battery.level}%</span>
                    )}
                    <span className={`badge ${badgeCls}`}>{modeLabel}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedDevice && (
            <>
              {selectedDevice.mode === 'unauthorized' && (
                <div className="md-tonal-banner" style={{ background: 'var(--md-error-container)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <ShieldAlert size={18} />
                    <span style={{ fontSize: 13 }}>{t.dashboard.unauthorizedNotice}</span>
                  </div>
                </div>
              )}

              <div className="dashboard-grid">
                <section className="md-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <HardDrive size={19} style={{ color: 'var(--md-primary)' }} />
                      <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
                        {t.dashboard.deviceDetails}
                      </h2>
                    </div>
                    {selectedDevice.fastbootVars && (
                      <button
                        type="button"
                        className="btn btn-outlined btn-sm"
                        onClick={() => setShowVarsModal(true)}
                      >
                        {t.dashboard.fastbootVarsBtn}
                      </button>
                    )}
                  </div>

                  <div className="kv-grid">
                    <div className="kv-tile" style={{ gridColumn: '1 / -1' }}>
                      <span className="kv-label">{t.dashboard.serial}</span>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <span className="kv-value mono">{selectedDevice.serial}</span>
                        <button
                          type="button"
                          className="btn btn-outlined btn-sm"
                          style={{ height: 28, padding: '0 10px' }}
                          onClick={() => copySerial(selectedDevice.serial)}
                        >
                          {copied ? <Check size={13} /> : <Copy size={13} />}
                          {copied ? t.dashboard.copied : t.dashboard.copySerial}
                        </button>
                      </div>
                    </div>

                    <div className="kv-tile">
                      <span className="kv-label">{t.dashboard.mode}</span>
                      <span className="kv-value" style={{ textTransform: 'uppercase' }}>
                        {selectedDevice.mode}
                      </span>
                    </div>

                    {selectedDevice.codename && (
                      <div className="kv-tile">
                        <span className="kv-label">{t.dashboard.codename}</span>
                        <span className="kv-value mono">{selectedDevice.codename}</span>
                      </div>
                    )}

                    {selectedDevice.androidVersion && (
                      <div className="kv-tile">
                        <span className="kv-label">{t.dashboard.androidVersion}</span>
                        <span className="kv-value">
                          {selectedDevice.androidVersion}
                          {selectedDevice.apiLevel ? ` (API ${selectedDevice.apiLevel})` : ''}
                        </span>
                      </div>
                    )}

                    {selectedDevice.securityPatch && (
                      <div className="kv-tile">
                        <span className="kv-label">{t.dashboard.securityPatch}</span>
                        <span className="kv-value mono">{selectedDevice.securityPatch}</span>
                      </div>
                    )}

                    {selectedDevice.abi && (
                      <div className="kv-tile">
                        <span className="kv-label">{t.dashboard.abi}</span>
                        <span className="kv-value mono">{selectedDevice.abi}</span>
                      </div>
                    )}

                    {selectedDevice.bootloaderVersion && (
                      <div className="kv-tile">
                        <span className="kv-label">{t.dashboard.bootloader}</span>
                        <span className="kv-value mono">{selectedDevice.bootloaderVersion}</span>
                      </div>
                    )}

                    {selectedDevice.unlocked !== undefined && selectedDevice.unlocked !== null && (
                      <div className="kv-tile">
                        <span className="kv-label">{t.dashboard.unlockState}</span>
                        <span
                          className="kv-value"
                          style={{
                            color: selectedDevice.unlocked ? 'var(--md-warn)' : 'var(--md-ok)'
                          }}
                        >
                          {selectedDevice.unlocked ? t.dashboard.unlocked : t.dashboard.locked}
                        </span>
                      </div>
                    )}

                    {selectedDevice.currentSlot && (
                      <div className="kv-tile">
                        <span className="kv-label">{t.dashboard.activeSlot}</span>
                        <span className="kv-value mono" style={{ textTransform: 'uppercase' }}>
                          {selectedDevice.currentSlot}
                        </span>
                      </div>
                    )}
                  </div>

                  <div style={{ marginTop: 4 }}>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: 'var(--md-on-surface-variant)',
                        marginBottom: 8
                      }}
                    >
                      {t.dashboard.quickPower}
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {selectedDevice.transport === 'adb' ? (
                        <>
                          <button
                            type="button"
                            title={t.console.tooltips.rebootSystem}
                            className="btn btn-tonal btn-sm"
                            onClick={() => runPowerAction('adb reboot')}
                          >
                            <RotateCcw size={13} /> {t.dashboard.rebootSystem}
                          </button>
                          <button
                            type="button"
                            title={t.console.tooltips.rebootBootloader}
                            className="btn btn-tonal btn-sm"
                            onClick={() => runPowerAction('adb reboot bootloader')}
                          >
                            {t.dashboard.rebootBootloader}
                          </button>
                          <button
                            type="button"
                            title={t.console.tooltips.rebootRecovery}
                            className="btn btn-tonal btn-sm"
                            onClick={() => runPowerAction('adb reboot recovery')}
                          >
                            {t.dashboard.rebootRecovery}
                          </button>
                          <button
                            type="button"
                            title={t.console.tooltips.rebootFastbootd}
                            className="btn btn-tonal btn-sm"
                            onClick={() => runPowerAction('adb reboot fastboot')}
                          >
                            {t.dashboard.rebootFastbootd}
                          </button>
                          <button
                            type="button"
                            title={t.console.tooltips.powerOff}
                            className="btn btn-outlined btn-sm"
                            onClick={() => runPowerAction('adb shell reboot -p')}
                          >
                            <Power size={13} /> {t.dashboard.powerOff}
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            title={t.console.tooltips.rebootSystem}
                            className="btn btn-filled btn-sm"
                            onClick={() => runPowerAction('fastboot reboot')}
                          >
                            <RotateCcw size={13} /> {t.dashboard.rebootSystem}
                          </button>
                          <button
                            type="button"
                            title={t.console.tooltips.rebootBootloader}
                            className="btn btn-tonal btn-sm"
                            onClick={() => runPowerAction('fastboot reboot bootloader')}
                          >
                            {t.dashboard.rebootBootloader}
                          </button>
                          <button
                            type="button"
                            title={t.console.tooltips.rebootRecovery}
                            className="btn btn-tonal btn-sm"
                            onClick={() => runPowerAction('fastboot reboot recovery')}
                          >
                            {t.dashboard.rebootRecovery}
                          </button>
                          <button
                            type="button"
                            title={t.console.tooltips.rebootFastbootd}
                            className="btn btn-tonal btn-sm"
                            onClick={() => runPowerAction('fastboot reboot fastboot')}
                          >
                            {t.dashboard.rebootFastbootd}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </section>

                <BatteryCard
                  battery={selectedDevice.battery}
                  history={batteryHistory[selectedDevice.serial] ?? []}
                />
              </div>
            </>
          )}
        </>
      )}

      {showVarsModal && selectedDevice?.fastbootVars && (
        <div className="modal-backdrop" onClick={() => setShowVarsModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 style={{ margin: 0, fontSize: 17 }}>{t.tools.varsModalTitle}</h3>
              <button
                type="button"
                className="btn btn-outlined btn-sm"
                onClick={() => setShowVarsModal(false)}
              >
                {t.tools.close}
              </button>
            </div>
            <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {Object.entries(selectedDevice.fastbootVars).map(([k, v]) => (
                <div
                  key={k}
                  className="kv-tile"
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <span className="mono" style={{ fontSize: 12, color: 'var(--md-on-surface-variant)' }}>
                    {k}
                  </span>
                  <span className="mono" style={{ fontSize: 12.5, fontWeight: 600 }}>
                    {v}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
