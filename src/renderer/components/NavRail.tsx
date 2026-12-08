import React from 'react';
import { LayoutDashboard, TerminalSquare, Wrench, Settings, Sun, Moon } from 'lucide-react';
import { useApp, type ActiveTab } from '../context/AppContext';
import { triggerRipple } from '../utils/ripple';

export const NavRail: React.FC = () => {
  const { activeTab, setActiveTab, settings, updateSettings, t } = useApp();

  const items: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: t.nav.dashboard, icon: <LayoutDashboard size={20} /> },
    { id: 'console', label: t.nav.console, icon: <TerminalSquare size={20} /> },
    { id: 'tools', label: t.nav.tools, icon: <Wrench size={20} /> },
    { id: 'settings', label: t.nav.settings, icon: <Settings size={20} /> }
  ];

  const isDark =
    settings.theme === 'dark' ||
    (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  return (
    <aside className="nav-rail">
      <nav className="nav-items" aria-label="Primary Navigation">
        {items.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${active ? 'active' : ''}`}
              onClick={(e) => {
                triggerRipple(e);
                setActiveTab(item.id);
              }}
            >
              <span className="nav-pill has-ripple">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="nav-footer">
        <button
          type="button"
          className="rail-chip-btn has-ripple"
          onClick={(e) => {
            triggerRipple(e);
            void updateSettings({ language: settings.language === 'ru' ? 'en' : 'ru' });
          }}
          title={t.settings.languageLabel}
        >
          {settings.language.toUpperCase()}
        </button>
        <button
          type="button"
          className="rail-chip-btn has-ripple"
          onClick={(e) => {
            triggerRipple(e);
            void updateSettings({ theme: isDark ? 'light' : 'dark' });
          }}
          title={t.settings.themeLabel}
        >
          {isDark ? <Sun size={14} /> : <Moon size={14} />}
        </button>
      </div>
    </aside>
  );
};
