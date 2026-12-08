import React from 'react';
import { BatteryCharging, Thermometer, Zap, Activity } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { BatteryHistoryPoint, BatteryTelemetry } from '../../shared/types';

interface BatteryCardProps {
  battery?: BatteryTelemetry;
  history: BatteryHistoryPoint[];
}

function buildSparklinePoints(
  points: BatteryHistoryPoint[],
  selector: (p: BatteryHistoryPoint) => number | undefined,
  width: number,
  height: number
): string {
  const valid = points
    .map((p, idx) => ({ idx, val: selector(p) }))
    .filter((x): x is { idx: number; val: number } => x.val !== undefined);
  if (valid.length < 2) return '';

  const min = Math.min(...valid.map((v) => v.val));
  const max = Math.max(...valid.map((v) => v.val));
  const span = max - min || 1;

  return valid
    .map((pt, i) => {
      const x = (i / (valid.length - 1)) * width;
      const y = height - ((pt.val - min) / span) * (height - 10) - 5;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export const BatteryCard: React.FC<BatteryCardProps> = ({ battery, history }) => {
  const { t } = useApp();

  if (!battery || !battery.available) {
    return (
      <section className="md-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <BatteryCharging size={19} style={{ color: 'var(--md-primary)' }} />
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{t.battery.title}</h2>
        </div>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--md-on-surface-variant)' }}>
          {t.battery.unavailable}
        </p>
      </section>
    );
  }

  const level = battery.level;
  const radius = 39;
  const circumference = 2 * Math.PI * radius;
  const ringProgress = level !== undefined ? Math.max(0, Math.min(100, level)) : battery.socOk ? 85 : 25;
  const dashOffset = circumference - (ringProgress / 100) * circumference;

  const statusText = battery.status
    ? t.battery.statuses[battery.status as keyof typeof t.battery.statuses] ?? battery.status
    : '—';
  const healthText = battery.health
    ? t.battery.healths[battery.health as keyof typeof t.battery.healths] ?? battery.health
    : '—';
  const sourceText = battery.plugged
    ? battery.plugged
        .split(' + ')
        .map((part) => t.battery.sources[part as keyof typeof t.battery.sources] ?? part)
        .join(' + ')
    : '—';

  const tempSpark = buildSparklinePoints(history, (p) => p.temperatureC, 220, 44);
  const voltSpark = buildSparklinePoints(history, (p) => p.voltageMv, 220, 44);

  return (
    <section className="md-card">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          marginBottom: 16
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <BatteryCharging size={19} style={{ color: 'var(--md-primary)' }} />
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{t.battery.title}</h2>
        </div>
        <span className={`badge ${battery.source === 'fastboot' ? 'badge-fastboot' : 'badge-adb'}`}>
          {battery.source === 'fastboot' ? t.battery.sourceFastboot : t.battery.sourceAdb}
        </span>
      </div>

      <div className="battery-hero">
        <div className="battery-ring-wrap">
          <svg width="96" height="96" viewBox="0 0 96 96">
            <circle
              cx="48"
              cy="48"
              r={radius}
              fill="none"
              stroke="var(--md-surface-container-highest)"
              strokeWidth="8"
            />
            <circle
              cx="48"
              cy="48"
              r={radius}
              fill="none"
              stroke={
                battery.source === 'fastboot'
                  ? battery.socOk === false
                    ? 'var(--md-error)'
                    : 'var(--md-warn)'
                  : 'var(--md-primary)'
              }
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 48 48)"
              style={{ transition: 'stroke-dashoffset 450ms var(--ease-emphasized)' }}
            />
          </svg>
          <div className="battery-ring-center">
            {level !== undefined ? (
              <>
                <span className="battery-pct">{level}%</span>
                <span className="battery-sub">{statusText}</span>
              </>
            ) : (
              <>
                <span className="battery-pct" style={{ fontSize: 15 }}>
                  {battery.voltageMv ? `${(battery.voltageMv / 1000).toFixed(2)}V` : '—'}
                </span>
                <span className="battery-sub">
                  {battery.socOk === true ? 'SOC OK' : battery.socOk === false ? 'LOW' : 'Fastboot'}
                </span>
              </>
            )}
          </div>
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          {battery.source === 'adb' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 15, fontWeight: 600 }}>{statusText}</span>
                {battery.plugged && (
                  <span className="badge badge-neutral" style={{ textTransform: 'none' }}>
                    {sourceText}
                  </span>
                )}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--md-on-surface-variant)' }}>
                {t.battery.healthLabel}: <strong>{healthText}</strong>
                {battery.technology ? ` · ${battery.technology}` : ''}
              </div>
              {tempSpark && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
                  <span style={{ fontSize: 11, color: 'var(--md-on-surface-variant)' }}>
                    {t.battery.trendLabel}
                  </span>
                  <svg width="220" height="44" style={{ overflow: 'visible' }}>
                    <polyline
                      fill="none"
                      stroke="var(--md-primary)"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={tempSpark}
                    />
                  </svg>
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 12.5, color: 'var(--md-on-surface-variant)', lineHeight: 1.45 }}>
                {t.battery.fastbootNote}
              </div>
              {voltSpark && (
                <svg width="220" height="44">
                  <polyline
                    fill="none"
                    stroke="var(--md-warn)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={voltSpark}
                  />
                </svg>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="sensor-grid">
        {battery.temperatureC !== undefined && (
          <div className="kv-tile">
            <span className="kv-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Thermometer size={12} /> {t.battery.temperature}
            </span>
            <span className="kv-value mono">{battery.temperatureC.toFixed(1)} °C</span>
          </div>
        )}
        {battery.voltageMv !== undefined && (
          <div className="kv-tile">
            <span className="kv-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Zap size={12} /> {t.battery.voltage}
            </span>
            <span className="kv-value mono">
              {battery.voltageMv} mV ({(battery.voltageMv / 1000).toFixed(2)} V)
            </span>
          </div>
        )}
        {battery.currentMa !== undefined && (
          <div className="kv-tile">
            <span className="kv-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Activity size={12} /> {t.battery.current}
            </span>
            <span className="kv-value mono">
              {battery.currentMa > 0 ? `+${battery.currentMa}` : battery.currentMa} mA
            </span>
          </div>
        )}
        {battery.powerW !== undefined && (
          <div className="kv-tile">
            <span className="kv-label">{t.battery.power}</span>
            <span className="kv-value mono">{battery.powerW.toFixed(2)} W</span>
          </div>
        )}
        {battery.cycleCount !== undefined && (
          <div className="kv-tile">
            <span className="kv-label">{t.battery.cyclesLabel}</span>
            <span className="kv-value mono">{battery.cycleCount}</span>
          </div>
        )}
        {battery.chargeCounterMah !== undefined && (
          <div className="kv-tile">
            <span className="kv-label">{t.battery.remainingMah}</span>
            <span className="kv-value mono">{battery.chargeCounterMah} mAh</span>
          </div>
        )}
        {battery.socOk !== undefined && (
          <div className="kv-tile">
            <span className="kv-label">{t.battery.socOkLabel}</span>
            <span
              className="kv-value"
              style={{ color: battery.socOk ? 'var(--md-ok)' : 'var(--md-error)' }}
            >
              {battery.socOk ? t.battery.socSafe : t.battery.socLow}
            </span>
          </div>
        )}
      </div>
    </section>
  );
};
