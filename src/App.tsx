import React, { Suspense, lazy, useEffect } from 'react';
import { WalletProvider, useWallet } from './context/WalletContext';
import { AppShell } from './components/AppShell';
import { LockScreen } from './components/LockScreen';
import { PageSkeleton } from './components/ui';
import { LandingPage } from './pages/LandingPage';

const Onboarding = lazy(() =>
  import('./components/Onboarding').then((m) => ({ default: m.Onboarding }))
);
const SecurityDashboardPage = lazy(() =>
  import('./pages/SecurityDashboardPage').then((m) => ({ default: m.SecurityDashboardPage }))
);
const WalletHubPage = lazy(() =>
  import('./pages/WalletHubPage').then((m) => ({ default: m.WalletHubPage }))
);
const SentinelPage = lazy(() =>
  import('./pages/SentinelPage').then((m) => ({ default: m.SentinelPage }))
);
const CryptoLabPage = lazy(() =>
  import('./pages/CryptoLabPage').then((m) => ({ default: m.CryptoLabPage }))
);
const DeveloperPage = lazy(() =>
  import('./pages/DeveloperPage').then((m) => ({ default: m.DeveloperPage }))
);

const WalletRouter: React.FC = () => {
  const { route, navigate, setWalletTab, vaultRecord, isLocked, walletTab, securitySubTab } =
    useWallet();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [route, walletTab, securitySubTab, isLocked, vaultRecord?.walletId]);

  if (route === 'landing') {
    return (
      <LandingPage
        onOpenWallet={() => {
          setWalletTab('overview');
          navigate('wallet');
        }}
      />
    );
  }

  if (!vaultRecord) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[var(--bg-app)] p-6 sm:p-10 max-w-4xl mx-auto">
            <PageSkeleton label="Loading wallet setup" />
          </div>
        }
      >
        <Onboarding />
      </Suspense>
    );
  }

  if (isLocked) {
    return <LockScreen />;
  }

  return (
    <AppShell>
      <Suspense fallback={<PageSkeleton label="Loading section" />}>
        {route === 'dashboard' && <SecurityDashboardPage />}
        {route === 'wallet' && <WalletHubPage />}
        {route === 'sentinel' && <SentinelPage />}
        {route === 'crypto-lab' && <CryptoLabPage />}
        {route === 'developer' && <DeveloperPage />}
      </Suspense>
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
