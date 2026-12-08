import React, { useState } from 'react';
import { PackagePlus, HardDriveDownload, Upload, Camera, Wifi, FileSearch } from 'lucide-react';
import { quoteArgIfNeeded } from '../../shared/commandParser';
import { useApp } from '../context/AppContext';

const PARTITIONS = [
  'boot',
  'init_boot',
  'vendor_boot',
  'recovery',
  'vbmeta',
  'dtbo',
  'system',
  'vendor',
  'super',
  'radio'
];

export const ToolsView: React.FC = () => {
  const { t, selectedDevice, executeCommand } = useApp();

  const [apkPath, setApkPath] = useState('');
  const [flagR, setFlagR] = useState(true);
  const [flagD, setFlagD] = useState(false);
  const [flagG, setFlagG] = useState(true);

  const [partition, setPartition] = useState('boot');
  const [imgPath, setImgPath] = useState('');
  const [flashConfirmed, setFlashConfirmed] = useState(false);

  const [zipPath, setZipPath] = useState('');
  const [wifiHost, setWifiHost] = useState('');
  const [pairCode, setPairCode] = useState('');
  const [shotStatus, setShotStatus] = useState<string | null>(null);

  const isAdb = selectedDevice?.transport === 'adb' && selectedDevice.mode === 'adb';
  const isFastboot = selectedDevice?.transport === 'fastboot';

  const pickFile = async (title: string, name: string, extensions: string[]) => {
    if (!window.droiddeck) return null;
    return window.droiddeck.pickFile({
      title,
      filters: [{ name, extensions }]
    });
  };

  const handleInstallApk = () => {
    if (!apkPath) return;
    const flags = [flagR ? '-r' : '', flagD ? '-d' : '', flagG ? '-g' : ''].filter(Boolean).join(' ');
    const cmd = `adb install ${flags ? `${flags} ` : ''}${quoteArgIfNeeded(apkPath)}`;
    void executeCommand(cmd, { switchToConsole: true });
  };

  const handleFlash = () => {
    if (!imgPath || !flashConfirmed) return;
    const cmd = `fastboot flash ${partition} ${quoteArgIfNeeded(imgPath)}`;
    void executeCommand(cmd, { switchToConsole: true });
  };

  const handleSideload = () => {
    if (!zipPath) return;
    void executeCommand(`adb sideload ${quoteArgIfNeeded(zipPath)}`, { switchToConsole: true });
  };

  const handleScreenshot = async () => {
    if (!selectedDevice || !window.droiddeck) return;
    const res = await window.droiddeck.captureScreenshot(selectedDevice.serial);
    if (res.ok && res.path) {
      setShotStatus(res.path);
    } else if (res.error) {
      setShotStatus(res.error);
    }
  };

  return (
    <div className="view-scroll">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t.tools.title}</h1>
          <p className="page-subtitle">{t.tools.subtitle}</p>
        </div>
      </div>

      <div className="tools-grid">
        {/* Install APK */}
        <section className="md-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <PackagePlus size={19} style={{ color: 'var(--md-primary)' }} />
            <h2 style={{ margin: 0, fontSize: 16 }}>{t.tools.installApkTitle}</h2>
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--md-on-surface-variant)' }}>
            {t.tools.installApkDesc}
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              className="md-input mono"
              readOnly
              value={apkPath}
              placeholder={t.tools.noFileSelected}
            />
            <button
              type="button"
              className="btn btn-tonal btn-sm"
              onClick={() =>
                void pickFile(t.tools.pickApk, 'Android Package', ['apk']).then(
                  (p) => p && setApkPath(p)
                )
              }
            >
              <FileSearch size={14} /> {t.tools.pickApk}
            </button>
          </div>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            <label className="toggle-pill">
              <input type="checkbox" checked={flagR} onChange={(e) => setFlagR(e.target.checked)} />
              {t.tools.flagReplace}
            </label>
            <label className="toggle-pill">
              <input type="checkbox" checked={flagD} onChange={(e) => setFlagD(e.target.checked)} />
              {t.tools.flagDowngrade}
            </label>
            <label className="toggle-pill">
              <input type="checkbox" checked={flagG} onChange={(e) => setFlagG(e.target.checked)} />
              {t.tools.flagGrant}
            </label>
          </div>
          <button
            type="button"
            className="btn btn-filled"
            disabled={!isAdb || !apkPath}
            onClick={handleInstallApk}
          >
            {isAdb ? t.tools.installAction : t.tools.requiresAdb}
          </button>
        </section>

        {/* Flash Fastboot Partition */}
        <section className="md-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <HardDriveDownload size={19} style={{ color: 'var(--md-warn)' }} />
            <h2 style={{ margin: 0, fontSize: 16 }}>{t.tools.flashTitle}</h2>
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--md-on-surface-variant)' }}>
            {t.tools.flashDesc}
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <select
              className="md-select mono"
              style={{ maxWidth: 150 }}
              value={partition}
              onChange={(e) => setPartition(e.target.value)}
            >
              {PARTITIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <input
              type="text"
              className="md-input mono"
              readOnly
              value={imgPath}
              placeholder={t.tools.noFileSelected}
            />
            <button
              type="button"
              className="btn btn-tonal btn-sm"
              onClick={() =>
                void pickFile(t.tools.pickImg, 'Partition Image', ['img']).then(
                  (p) => p && setImgPath(p)
                )
              }
            >
              {t.tools.pickImg}
            </button>
          </div>
          <label className="toggle-pill">
            <input
              type="checkbox"
              checked={flashConfirmed}
              onChange={(e) => setFlashConfirmed(e.target.checked)}
            />
            <span style={{ fontSize: 12 }}>{t.tools.flashConfirm}</span>
          </label>
          <button
            type="button"
            className="btn btn-filled"
            disabled={!isFastboot || !imgPath || !flashConfirmed}
            onClick={handleFlash}
          >
            {isFastboot ? t.tools.flashAction : t.tools.requiresFastboot}
          </button>
        </section>

        {/* ADB Sideload */}
        <section className="md-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Upload size={19} style={{ color: 'var(--md-primary)' }} />
            <h2 style={{ margin: 0, fontSize: 16 }}>{t.tools.sideloadTitle}</h2>
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--md-on-surface-variant)' }}>
            {t.tools.sideloadDesc}
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              className="md-input mono"
              readOnly
              value={zipPath}
              placeholder={t.tools.noFileSelected}
            />
            <button
              type="button"
              className="btn btn-tonal btn-sm"
              onClick={() =>
                void pickFile(t.tools.pickZip, 'OTA ZIP Archive', ['zip']).then(
                  (p) => p && setZipPath(p)
                )
              }
            >
              {t.tools.pickZip}
            </button>
          </div>
          <button
            type="button"
            className="btn btn-tonal"
            disabled={!selectedDevice || selectedDevice.transport !== 'adb' || !zipPath}
            onClick={handleSideload}
          >
            {t.tools.sideloadAction}
          </button>
        </section>

        {/* Wireless ADB */}
        <section className="md-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Wifi size={19} style={{ color: 'var(--md-primary)' }} />
            <h2 style={{ margin: 0, fontSize: 16 }}>{t.tools.wirelessTitle}</h2>
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--md-on-surface-variant)' }}>
            {t.tools.wirelessDesc}
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              className="md-input mono"
              value={wifiHost}
              onChange={(e) => setWifiHost(e.target.value)}
              placeholder={t.tools.hostPortPlaceholder}
            />
            <input
              type="text"
              className="md-input mono"
              style={{ maxWidth: 130 }}
              value={pairCode}
              onChange={(e) => setPairCode(e.target.value)}
              placeholder={t.tools.pairCodePlaceholder}
            />
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-tonal btn-sm"
              disabled={!isAdb}
              onClick={() => void executeCommand('adb tcpip 5555', { switchToConsole: true })}
            >
              {t.tools.tcpipAction}
            </button>
            <button
              type="button"
              className="btn btn-filled btn-sm"
              disabled={!wifiHost.trim()}
              onClick={() =>
                void executeCommand(`adb connect ${wifiHost.trim()}`, { switchToConsole: true })
              }
            >
              {t.tools.connectAction}
            </button>
            <button
              type="button"
              className="btn btn-outlined btn-sm"
              disabled={!wifiHost.trim() || !pairCode.trim()}
              onClick={() =>
                void executeCommand(`adb pair ${wifiHost.trim()} ${pairCode.trim()}`, {
                  switchToConsole: true
                })
              }
            >
              {t.tools.pairAction}
            </button>
          </div>
        </section>

        {/* Screenshot */}
        <section className="md-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Camera size={19} style={{ color: 'var(--md-primary)' }} />
            <h2 style={{ margin: 0, fontSize: 16 }}>{t.tools.screenshotTitle}</h2>
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--md-on-surface-variant)' }}>
            {t.tools.screenshotDesc}
          </p>
          <button
            type="button"
            className="btn btn-tonal"
            disabled={!isAdb}
            onClick={() => void handleScreenshot()}
          >
            <Camera size={15} />
            {isAdb ? t.tools.screenshotAction : t.tools.requiresAdb}
          </button>
          {shotStatus && (
            <div className="mono" style={{ fontSize: 11.5, color: 'var(--md-on-surface-variant)' }}>
              {shotStatus}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
