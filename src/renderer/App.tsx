import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { TitleBar } from './components/TitleBar';
import { NavRail } from './components/NavRail';
import { DashboardView } from './components/DashboardView';
import { ConsoleView } from './components/ConsoleView';
import { ToolsView } from './components/ToolsView';
import { SettingsView } from './components/SettingsView';

const ShellContent: React.FC = () => {
  const { activeTab } = useApp();

  return (
    <div className="app-shell">
      <TitleBar />
      <div className="workspace">
        <NavRail />
        <main className="main-stage">
          {activeTab === 'dashboard' && <DashboardView />}
          {activeTab === 'console' && <ConsoleView />}
          {activeTab === 'tools' && <ToolsView />}
          {activeTab === 'settings' && <SettingsView />}
        </main>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <ShellContent />
    </AppProvider>
  );
};

export default App;
