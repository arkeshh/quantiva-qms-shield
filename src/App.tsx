import React, { useEffect } from 'react';
import { WalletProvider, useWallet } from './context/WalletContext';
import { AppShell } from './components/AppShell';
import { LockScreen } from './components/LockScreen';
import { Onboarding } from './components/Onboarding';
import { LandingPage } from './pages/LandingPage';
import { SecurityDashboardPage } from './pages/SecurityDashboardPage';
import { WalletHubPage } from './pages/WalletHubPage';
import { SentinelPage } from './pages/SentinelPage';
import { CryptoLabPage } from './pages/CryptoLabPage';
import { DeveloperPage } from './pages/DeveloperPage';

const WalletRouter: React.FC = () => {
  const { route, navigate, vaultRecord, isLocked, walletTab, securitySubTab } = useWallet();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [route, walletTab, securitySubTab, isLocked, vaultRecord?.walletId]);

  if (route === 'landing') {
    return <LandingPage onOpenWallet={() => navigate('dashboard')} />;
  }

  if (!vaultRecord) {
    return <Onboarding />;
  }

  if (isLocked) {
    return <LockScreen />;
  }

  return (
    <AppShell>
      {route === 'dashboard' && <SecurityDashboardPage />}
      {route === 'wallet' && <WalletHubPage />}
      {route === 'sentinel' && <SentinelPage />}
      {route === 'crypto-lab' && <CryptoLabPage />}
      {route === 'developer' && <DeveloperPage />}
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
