import React, { useEffect } from 'react';
import { WalletProvider, useWallet } from './context/WalletContext';
import { AppShell } from './components/AppShell';
import { LockScreen } from './components/LockScreen';
import { Onboarding } from './components/Onboarding';
import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { VaultPage } from './pages/VaultPage';
import { TransferPage } from './pages/TransferPage';
import { ExplorePage } from './pages/ExplorePage';
import { SecurityPage } from './pages/SecurityPage';

const WalletRouter: React.FC = () => {
  const { showLanding, setShowLanding, vaultRecord, isLocked, activeTab, securitySubTab } =
    useWallet();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [showLanding, activeTab, securitySubTab, isLocked, vaultRecord?.walletId]);

  if (showLanding) {
    return <LandingPage onOpenWallet={() => setShowLanding(false)} />;
  }

  if (!vaultRecord) {
    return <Onboarding />;
  }

  if (isLocked) {
    return <LockScreen />;
  }

  return (
    <AppShell>
      {activeTab === 'home' && <DashboardPage />}
      {activeTab === 'vault' && <VaultPage />}
      {activeTab === 'transfer' && <TransferPage />}
      {activeTab === 'explore' && <ExplorePage />}
      {activeTab === 'security' && <SecurityPage />}
    </AppShell>
  );
};

export function App() {
  return (
    <WalletProvider>
      <WalletRouter />
    </WalletProvider>
  );
}

export default App;
