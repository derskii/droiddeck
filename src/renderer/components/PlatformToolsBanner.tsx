import React from 'react';
import { Download, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const PlatformToolsBanner: React.FC = () => {
  const { tools, toolsProgress, installPlatformTools, setActiveTab, t } = useApp();

  if (tools.adbPath && tools.fastbootPath) {
    return null;
  }

  const busy = toolsProgress?.stage === 'downloading' || toolsProgress?.stage === 'extracting';

  return (
    <div className="md-tonal-banner">
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flex: '1 1 380px' }}>
        <AlertCircle size={20} style={{ marginTop: 2, flexShrink: 0, color: 'var(--md-primary)' }} />
        <div>
          <div style={{ fontWeight: 600, fontSize: 14 }}>{t.banner.missingToolsTitle}</div>
          <div style={{ fontSize: 12.5, color: 'var(--md-on-surface-variant)', marginTop: 3 }}>
            {busy
              ? `${toolsProgress?.stage === 'extracting' ? t.banner.extracting : t.banner.downloading} ${toolsProgress?.percent ?? 0}%`
              : toolsProgress?.stage === 'error'
                ? toolsProgress.message
                : t.banner.missingToolsBody}
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button
          type="button"
          className="btn btn-filled btn-sm"
          disabled={busy}
          onClick={() => void installPlatformTools()}
        >
          <Download size={15} />
          {t.banner.downloadBtn}
        </button>
        <button
          type="button"
          className="btn btn-outlined btn-sm"
          onClick={() => setActiveTab('settings')}
        >
          {t.banner.openSettingsBtn}
        </button>
      </div>
    </div>
  );
};
