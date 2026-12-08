import React, { useEffect, useMemo, useState } from 'react';
import {
  PackagePlus,
  HardDriveDownload,
  Upload,
  Camera,
  Wifi,
  FileSearch,
  AlertTriangle,
  Download
} from 'lucide-react';
import { quoteArgIfNeeded } from '../../shared/commandParser';
import { findPartitionInfo, PARTITIONS } from '../../shared/partitions';
import { validateHostPort } from '../../shared/validation';
import { useApp } from '../context/AppContext';
import { triggerRipple } from '../utils/ripple';

export const ToolsView: React.FC = () => {
  const { t, settings, selectedDevice, executeCommand } = useApp();

  const [apkPath, setApkPath] = useState('');
  const [flagR, setFlagR] = useState(true);
  const [flagD, setFlagD] = useState(false);
  const [flagG, setFlagG] = useState(false);

  const [fbAction, setFbAction] = useState<'flash' | 'erase'>('flash');
  const [partition, setPartition] = useState('boot');
  const [imgPath, setImgPath] = useState('');
  const [flashConfirmed, setFlashConfirmed] = useState(false);
  const [fatalPartitionTyped, setFatalPartitionTyped] = useState('');

  const [zipPath, setZipPath] = useState('');
  const [wifiHost, setWifiHost] = useState('');
  const [pairCode, setPairCode] = useState('');
  const [shotStatus, setShotStatus] = useState<string | null>(null);

  const isAdb = selectedDevice?.transport === 'adb' && selectedDevice.mode === 'adb';
  const isFastboot = selectedDevice?.transport === 'fastboot';

  useEffect(() => {
    setFlashConfirmed(false);
    setFatalPartitionTyped('');
  }, [selectedDevice?.serial, fbAction, partition, imgPath]);

  const partitionOptions = useMemo(() => {
    if (fbAction === 'erase') {
      return [
        ...PARTITIONS.filter((p) => p.commonForErase),
        ...PARTITIONS.filter((p) => !p.commonForErase)
      ];
    }
    return [
      ...PARTITIONS.filter((p) => p.commonForFlash),
      ...PARTITIONS.filter((p) => !p.commonForFlash)
    ];
  }, [fbAction]);

  const selectedPartitionInfo = useMemo(() => findPartitionInfo(partition), [partition]);

  const fastbootPreviewCmd = useMemo(() => {
    const serialPrefix =
      settings.autoTargetDevice && selectedDevice?.transport === 'fastboot'
        ? `-s ${selectedDevice.serial} `
        : '';
    if (fbAction === 'erase') {
      return `fastboot ${serialPrefix}erase ${partition}`;
    }
    return `fastboot ${serialPrefix}flash ${partition} ${imgPath ? quoteArgIfNeeded(imgPath) : '<image.img>'}`;
  }, [fbAction, partition, imgPath, settings.autoTargetDevice, selectedDevice]);

  const wifiValid = validateHostPort(wifiHost);
  const pairValid = wifiValid && /^\d{6}$/.test(pairCode.trim());

  const isFatal = selectedPartitionInfo?.risk === 'fatal';
  const isCritical = selectedPartitionInfo?.risk === 'critical';
  const fatalUnlocked =
    !isFatal || fatalPartitionTyped.trim().toLowerCase() === partition.toLowerCase();

  const pickFile = async (title: string, name: string, extensions: string[]) => {
    if (!window.droiddeck) return null;
    return window.droiddeck.pickFile({
      title,
      filters: [{ name, extensions }]
    });
  };

  const handleBackupPartition = async () => {
    if (!window.droiddeck || !isFastboot) return;
    const outPath = await window.droiddeck.saveFile({
      title: t.console.backupBtn,
      defaultName: `${partition}-backup.img`,
      filters: [{ name: 'Partition Image', extensions: ['img'] }]
    });
    if (!outPath) return;
    void executeCommand(`fastboot fetch ${partition} ${quoteArgIfNeeded(outPath)}`, {
      switchToConsole: true
    });
  };

  const handleInstallApk = () => {
    if (!apkPath) return;
    const flags = [flagR ? '-r' : '', flagD ? '-d' : '', flagG ? '-g' : ''].filter(Boolean).join(' ');
    const cmd = `adb install ${flags ? `${flags} ` : ''}${quoteArgIfNeeded(apkPath)}`;
    void executeCommand(cmd, { switchToConsole: true });
  };

  const handleFastbootRun = () => {
    if (!isFastboot || !flashConfirmed || !fatalUnlocked) return;
    if (fbAction === 'flash' && !imgPath) return;
    const cmd =
      fbAction === 'erase'
        ? `fastboot erase ${partition}`
        : `fastboot flash ${partition} ${quoteArgIfNeeded(imgPath)}`;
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
            <h2 style={{ margin: 0, fontSize: 16.5 }}>{t.tools.installApkTitle}</h2>
          </div>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--md-on-surface-variant)' }}>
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
              className="btn btn-tonal btn-sm has-ripple"
              onClick={(e) => {
                triggerRipple(e);
                void pickFile(t.tools.pickApk, 'Android Package', ['apk']).then(
                  (p) => p && setApkPath(p)
                );
              }}
            >
              <FileSearch size={14} /> {t.tools.pickApk}
            </button>
          </div>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            <label className="toggle-pill" title={t.tools.flagReplaceTip}>
              <input type="checkbox" checked={flagR} onChange={(e) => setFlagR(e.target.checked)} />
              {t.tools.flagReplace}
            </label>
            <label className="toggle-pill" title={t.tools.flagDowngradeTip}>
              <input type="checkbox" checked={flagD} onChange={(e) => setFlagD(e.target.checked)} />
              {t.tools.flagDowngrade}
            </label>
            <label className="toggle-pill" title={t.tools.flagGrantTip}>
              <input type="checkbox" checked={flagG} onChange={(e) => setFlagG(e.target.checked)} />
              {t.tools.flagGrant}
            </label>
          </div>
          <button
            type="button"
            className="btn btn-filled has-ripple"
            disabled={!isAdb || !apkPath}
            onClick={(e) => {
              triggerRipple(e);
              handleInstallApk();
            }}
          >
            {isAdb ? t.tools.installAction : t.tools.requiresAdb}
          </button>
        </section>

        {/* Flash / Erase Fastboot Partition */}
        <section className="md-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <HardDriveDownload size={19} style={{ color: 'var(--md-warn)' }} />
              <h2 style={{ margin: 0, fontSize: 16.5 }}>{t.tools.flashTitle}</h2>
            </div>
            <div className="segmented">
              <button
                type="button"
                className={fbAction === 'flash' ? 'active' : ''}
                onClick={() => {
                  setFbAction('flash');
                  setPartition('boot');
                }}
              >
                {t.tools.modeFlash}
              </button>
              <button
                type="button"
                className={fbAction === 'erase' ? 'active' : ''}
                onClick={() => {
                  setFbAction('erase');
                  setPartition('frp');
                }}
              >
                {t.tools.modeErase}
              </button>
            </div>
          </div>

          <p style={{ margin: 0, fontSize: 13, color: 'var(--md-on-surface-variant)' }}>
            {t.tools.flashDesc}
          </p>

          <div style={{ display: 'flex', gap: 8 }}>
            <select
              className="md-select mono"
              style={{ maxWidth: fbAction === 'erase' ? '100%' : 165 }}
              value={partition}
              onChange={(e) => setPartition(e.target.value)}
            >
              {partitionOptions.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name} — {p[settings.language]}
                </option>
              ))}
            </select>
            {fbAction === 'flash' && (
              <>
                <input
                  type="text"
                  className="md-input mono"
                  readOnly
                  value={imgPath}
                  placeholder={t.tools.noFileSelected}
                />
                <button
                  type="button"
                  className="btn btn-tonal btn-sm has-ripple"
                  onClick={(e) => {
                    triggerRipple(e);
                    void pickFile(t.tools.pickImg, 'Partition Image', ['img']).then(
                      (p) => p && setImgPath(p)
                    );
                  }}
                >
                  {t.tools.pickImg}
                </button>
              </>
            )}
          </div>

          {selectedPartitionInfo && (
            <div className="partition-info-box">
              <div style={{ color: 'var(--md-on-surface)', fontWeight: 500 }}>
                {settings.language === 'ru'
                  ? selectedPartitionInfo.detailsRu
                  : selectedPartitionInfo.detailsEn}
              </div>

              {isFatal && (
                <div className="risk-banner-fatal" style={{ marginTop: 4 }}>
                  <strong>⛔ {t.console.fatalTitle}</strong>
                  <span>{t.console.fatalBody}</span>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 2 }}>
                    <span style={{ fontWeight: 600 }}>
                      {t.console.fatalTypePrompt} <code className="mono">{partition}</code>
                    </span>
                    <input
                      type="text"
                      className="md-input mono"
                      value={fatalPartitionTyped}
                      onChange={(e) => setFatalPartitionTyped(e.target.value)}
                      placeholder={partition}
                    />
                  </label>
                </div>
              )}

              {isCritical && (
                <div className="risk-banner-critical" style={{ marginTop: 4 }}>
                  <strong>⚠ {t.console.criticalTitle}</strong>
                  <span>{t.console.criticalBody}</span>
                  {selectedPartitionInfo.backupable && (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 12, opacity: 0.9 }}>
                        {settings.language === 'ru'
                          ? selectedPartitionInfo.backupHintRu
                          : selectedPartitionInfo.backupHintEn}
                      </span>
                      <button
                        type="button"
                        className="btn btn-tonal btn-sm"
                        disabled={!isFastboot}
                        onClick={() => void handleBackupPartition()}
                      >
                        <Download size={13} />
                        {t.console.backupBtn}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {!isFatal && !isCritical && selectedPartitionInfo.backupable && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
                  <span style={{ fontSize: 12, color: 'var(--md-on-surface-variant)' }}>
                    💾{' '}
                    {settings.language === 'ru'
                      ? selectedPartitionInfo.backupHintRu
                      : selectedPartitionInfo.backupHintEn}
                  </span>
                  {isFastboot && (
                    <button
                      type="button"
                      className="btn btn-outlined btn-sm"
                      onClick={() => void handleBackupPartition()}
                    >
                      <Download size={12} /> {t.console.backupBtn}
                    </button>
                  )}
                </div>
              )}

              <div className="mono" style={{ fontSize: 11.5, color: 'var(--md-on-surface-variant)', marginTop: 2 }}>
                $ {fastbootPreviewCmd}
              </div>
            </div>
          )}

          <label className="toggle-pill">
            <input
              type="checkbox"
              checked={flashConfirmed}
              onChange={(e) => setFlashConfirmed(e.target.checked)}
            />
            <span style={{ fontSize: 12.5 }}>
              {t.tools.flashConfirm}
              {isFastboot && selectedDevice
                ? ` (${selectedDevice.model || selectedDevice.product || selectedDevice.serial})`
                : ''}
            </span>
          </label>
          <button
            type="button"
            className={`btn has-ripple ${fbAction === 'erase' || isFatal ? 'btn-danger' : 'btn-filled'}`}
            disabled={!isFastboot || (fbAction === 'flash' && !imgPath) || !flashConfirmed || !fatalUnlocked}
            onClick={(e) => {
              triggerRipple(e);
              handleFastbootRun();
            }}
          >
            {!isFastboot
              ? t.tools.requiresFastboot
              : fbAction === 'erase'
                ? t.tools.eraseAction
                : t.tools.flashAction}
          </button>
        </section>

        {/* ADB Sideload */}
        <section className="md-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Upload size={19} style={{ color: 'var(--md-primary)' }} />
            <h2 style={{ margin: 0, fontSize: 16.5 }}>{t.tools.sideloadTitle}</h2>
          </div>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--md-on-surface-variant)' }}>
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
              className="btn btn-tonal btn-sm has-ripple"
              onClick={(e) => {
                triggerRipple(e);
                void pickFile(t.tools.pickZip, 'OTA ZIP Archive', ['zip']).then(
                  (p) => p && setZipPath(p)
                );
              }}
            >
              {t.tools.pickZip}
            </button>
          </div>
          <button
            type="button"
            className="btn btn-tonal has-ripple"
            disabled={!selectedDevice || selectedDevice.transport !== 'adb' || !zipPath}
            onClick={(e) => {
              triggerRipple(e);
              handleSideload();
            }}
          >
            {t.tools.sideloadAction}
          </button>
        </section>

        {/* Wireless ADB */}
        <section className="md-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Wifi size={19} style={{ color: 'var(--md-primary)' }} />
            <h2 style={{ margin: 0, fontSize: 16.5 }}>{t.tools.wirelessTitle}</h2>
          </div>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--md-on-surface-variant)' }}>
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
              style={{ maxWidth: 135 }}
              value={pairCode}
              onChange={(e) => setPairCode(e.target.value)}
              placeholder={t.tools.pairCodePlaceholder}
            />
          </div>
          {wifiHost.trim() && !wifiValid && (
            <span style={{ fontSize: 12, color: 'var(--md-warn)' }}>{t.tools.invalidHostHint}</span>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-tonal btn-sm has-ripple"
              disabled={!isAdb}
              onClick={(e) => {
                triggerRipple(e);
                void executeCommand('adb tcpip 5555', { switchToConsole: true });
              }}
            >
              {t.tools.tcpipAction}
            </button>
            <button
              type="button"
              className="btn btn-filled btn-sm has-ripple"
              disabled={!wifiValid}
              onClick={(e) => {
                triggerRipple(e);
                void executeCommand(`adb connect ${wifiHost.trim()}`, { switchToConsole: true });
              }}
            >
              {t.tools.connectAction}
            </button>
            <button
              type="button"
              className="btn btn-outlined btn-sm has-ripple"
              disabled={!pairValid}
              onClick={(e) => {
                triggerRipple(e);
                void executeCommand(`adb pair ${wifiHost.trim()} ${pairCode.trim()}`, {
                  switchToConsole: true
                });
              }}
            >
              {t.tools.pairAction}
            </button>
          </div>
        </section>

        {/* Screenshot */}
        <section className="md-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Camera size={19} style={{ color: 'var(--md-primary)' }} />
            <h2 style={{ margin: 0, fontSize: 16.5 }}>{t.tools.screenshotTitle}</h2>
          </div>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--md-on-surface-variant)' }}>
            {t.tools.screenshotDesc}
          </p>
          <button
            type="button"
            className="btn btn-tonal has-ripple"
            disabled={!isAdb}
            onClick={(e) => {
              triggerRipple(e);
              void handleScreenshot();
            }}
          >
            <Camera size={15} />
            {isAdb ? t.tools.screenshotAction : t.tools.requiresAdb}
          </button>
          {shotStatus && (
            <div className="mono" style={{ fontSize: 12, color: 'var(--md-on-surface-variant)' }}>
              {shotStatus}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
