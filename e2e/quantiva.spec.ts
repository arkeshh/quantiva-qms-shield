import { expect, test, type Page } from '@playwright/test';

const TEST_ADDRESS = '0x9858EfFD232B4033E47d90003D41EC34EcaEda94';
const UNTRUSTED_ADDR = '0x1111111111111111111111111111111111111111';
const TRUSTED_ADDR = '0x4b82E91c5a72F0Db3c9E12a84C72B1F09a34E711';

const MOCK_VAULT = {
  version: 1,
  walletId: 'e2e-wallet-01',
  displayAddress: TEST_ADDRESS,
  derivation: 'bip44-evm',
  authMethod: 'create',
  createdAt: '2026-12-30T00:00:00.000Z',
  recoveryBackedUp: true,
  passkeyEnabled: false,
  biometricEnabled: false,
  ephemeralPreview: false,
  keyCustodyModel: 'device_encrypted',
  cipher: {
    alg: 'AES-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: 600_000,
    saltB64: 'MDEyMzQ1Njc4OWFiY2RlZg==',
    ivB64: 'MDEyMzQ1Njc4OWFi',
    ciphertextB64: 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=',
  },
};

const MOCK_SETTINGS = {
  theme: 'dark',
  safeMode: false,
  dailySpendingLimitUsd: 5000,
  dailySpendingLimitQms: 10,
  guardianAutoFreeze: true,
  emergencyFrozen: false,
  defaultWithdrawalDelayHours: 48,
  recoveryDelayHours: 48,
  decoyVaultEnabled: false,
  hideBalances: false,
  showDemoBanner: false,
};

async function mockQmsRpc(page: Page) {
  await page.route(/^https:\/\/rpc\.testnet\.qms\.finance\/?/, async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        },
      });
      return;
    }
    const body = route.request().postDataJSON() as { method?: string; id?: number } | Array<{ method?: string; id?: number }>;
    const respondOne = (req: { method?: string; id?: number }) => {
      switch (req.method) {
        case 'eth_chainId':
          return { jsonrpc: '2.0', id: req.id ?? 1, result: '0x4c18' };
        case 'eth_blockNumber':
          return { jsonrpc: '2.0', id: req.id ?? 1, result: '0x3f340' };
        case 'eth_gasPrice':
          return { jsonrpc: '2.0', id: req.id ?? 1, result: '0x5f5e100' }; // 0.1 Gwei
        case 'eth_maxPriorityFeePerGas':
          return { jsonrpc: '2.0', id: req.id ?? 1, result: '0x0' };
        case 'eth_getBlockByNumber':
          return {
            jsonrpc: '2.0',
            id: req.id ?? 1,
            result: {
              number: '0x3f340',
              hash: '0x' + '1'.repeat(64),
              parentHash: '0x' + '0'.repeat(64),
              nonce: '0x0000000000000000',
              timestamp: '0x69500000',
              gasLimit: '0x1c9c380',
              gasUsed: '0x0',
              miner: '0x0000000000000000000000000000000000000000',
              difficulty: '0x0',
              extraData: '0x',
              baseFeePerGas: '0x5f5e100',
              transactions: [],
            },
          };
        case 'eth_getBalance':
          return { jsonrpc: '2.0', id: req.id ?? 1, result: '0x8ac7230489e80000' }; // 10 QMS
        case 'eth_getTransactionCount':
          return { jsonrpc: '2.0', id: req.id ?? 1, result: '0x2' };
        default:
          return { jsonrpc: '2.0', id: req.id ?? 1, result: null };
      }
    };

    const response = Array.isArray(body) ? body.map(respondOne) : respondOne(body ?? {});
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify(response),
    });
  });
}

async function seedAuthenticatedWallet(page: Page) {
  await page.addInitScript(
    ({ vault, settings }) => {
      localStorage.setItem('quantiva_qms_shield_vault_v1', JSON.stringify(vault));
      localStorage.setItem('quantiva_qms_shield_settings_v1', JSON.stringify(settings));
    },
    { vault: MOCK_VAULT, settings: MOCK_SETTINGS }
  );
}

test.describe('Quantiva E2E (mocked QMS Testnet RPC)', () => {
  test('desktop landing page renders with self-hosted fonts, live telemetry, and zero console errors', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const failedFontRequests: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('requestfailed', (req) => {
      if (req.resourceType() === 'font' || req.url().includes('fonts.googleapis.com')) {
        failedFontRequests.push(req.url());
      }
    });

    await mockQmsRpc(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/#/');

    await expect(
      page.getByRole('heading', { name: /Precision security for the QMS ecosystem/i })
    ).toBeVisible();
    await expect(page.getByText('#258,880', { exact: true })).toBeVisible();

    // Switch preview console tabs
    await page.getByRole('button', { name: /^Sentinel$/i }).first().click();
    await expect(page.getByText(/Unified Transaction Policy Checks/i)).toBeVisible();
    await page.getByRole('button', { name: /^Crypto Lab$/i }).first().click();
    await expect(page.getByText(/Cryptographic Truth Table/i)).toBeVisible();

    // Ensure no external Google Fonts request occurred
    const googleFontHits = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .map((e) => e.name)
        .filter((u) => u.includes('fonts.googleapis.com') || u.includes('fonts.gstatic.com'))
    );
    expect(googleFontHits).toHaveLength(0);
    expect(failedFontRequests).toHaveLength(0);
    expect(consoleErrors).toHaveLength(0);

    await page.screenshot({ path: 'e2e-artifacts/landing-desktop.png', fullPage: false });
  });

  test('mobile landing drawer has backdrop, aria-controls, Escape/backdrop close, and single Open Wallet CTA', async ({
    page,
  }) => {
    await mockQmsRpc(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/');

    const toggleBtn = page.getByRole('button', { name: /Toggle navigation menu/i });
    await expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    await expect(toggleBtn).toHaveAttribute('aria-controls', 'landing-mobile-drawer');

    // Open mobile menu drawer
    await toggleBtn.click();
    const drawer = page.getByRole('dialog', { name: /Mobile navigation drawer/i });
    const backdrop = page.getByTestId('mobile-drawer-backdrop');
    await expect(drawer).toBeVisible();
    await expect(backdrop).toBeVisible();
    await expect(page.getByRole('button', { name: /Close navigation menu/i })).toHaveAttribute(
      'aria-expanded',
      'true'
    );

    // Confirm body scroll lock prevents background scroll while open
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');

    // Count strictly visible Open Wallet buttons across header + drawer
    const topbarVisibleOpenBtns = await page
      .locator('header, #landing-mobile-drawer')
      .getByRole('button', { name: /^Open Wallet$/i })
      .evaluateAll((els) =>
        els.filter((el) => {
          const style = window.getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
        }).length
      );
    expect(topbarVisibleOpenBtns).toBe(1);

    await page.screenshot({ path: 'e2e-artifacts/landing-mobile-drawer.png', fullPage: false });

    // Close drawer via backdrop click
    await backdrop.click({ position: { x: 195, y: 400 } });
    await expect(drawer).toBeHidden();
    expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');

    // Re-open and close via Escape key (restores focus to toggle button)
    await page.getByRole('button', { name: /Toggle navigation menu/i }).click();
    await expect(drawer).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(page.getByRole('button', { name: /Toggle navigation menu/i })).toBeFocused();
  });

  test('Open Wallet navigates all 9 sections, validates Send/Batch/Safe Mode, and shows Vault disclosure', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await mockQmsRpc(page);
    await seedAuthenticatedWallet(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/#/wallet');

    const walletNav = page.getByRole('navigation', { name: /Wallet workspace navigation/i });
    await expect(walletNav).toBeVisible();

    // 1. Overview
    await expect(page.getByText(/Quantiva Wallet/i)).toBeVisible();
    await page.screenshot({ path: 'e2e-artifacts/wallet-overview-desktop.png', fullPage: false });

    // 2. Assets
    await walletNav.getByRole('button', { name: /^Assets$/i }).click();
    await expect(page.getByText(/Native & Tracked Testnet Tokens/i)).toBeVisible();
    await expect(page.getByText(/10 QMS/i).first()).toBeVisible();

    // 3. Receive QR
    await walletNav.getByRole('button', { name: /^Receive QR$/i }).click();
    await expect(page.getByText(/Receive Official Test QMS/i)).toBeVisible();
    await expect(page.locator('svg').first()).toBeVisible();

    // 4. Activity
    await walletNav.getByRole('button', { name: /^Activity$/i }).click();
    await expect(page.getByText(/No live QMS Testnet transactions yet/i)).toBeVisible();

    // 5. Protected Vault honest local-preview disclosure
    await walletNav.getByRole('button', { name: /^Protected Vault$/i }).click();
    await expect(page.getByText(/Local State Simulation — Not On-Chain Enforcement/i)).toBeVisible();

    // 6. Security — toggle Safe Mode ON and verify hint for 0 limit
    await walletNav.getByRole('button', { name: /^Security$/i }).click();
    await expect(page.getByText(/Account Hygiene Score/i)).toBeVisible();
    await page.getByRole('switch', { name: /Safe Mode/i }).click();

    // 7. Send validation (untrusted address under Safe Mode)
    await walletNav.getByRole('button', { name: /^Send$/i }).click();
    await page.getByPlaceholder('0.00').fill('0.5');
    await page.getByPlaceholder('0x...').fill(UNTRUSTED_ADDR);
    await page.getByRole('button', { name: /Simulate & Inspect Before Signing/i }).click();
    await expect(page.getByText(/Safe Mode is ON/i)).toBeVisible();
    await page.getByRole('button', { name: /Cancel/i }).click();

    // 8. Batch Send validation (Safe Mode blocks untrusted recipient)
    await walletNav.getByRole('button', { name: /^Batch Send$/i }).click();
    const recips = page.getByPlaceholder('0x...');
    const amts = page.getByPlaceholder('0.00');
    await recips.nth(0).fill(TRUSTED_ADDR);
    await amts.nth(0).fill('0.1');
    await recips.nth(1).fill(UNTRUSTED_ADDR);
    await amts.nth(1).fill('0.1');
    await page.getByRole('button', { name: /Sign & send batch/i }).click();
    await expect(page.getByText(/Blocked by Safe Mode/i)).toBeVisible();

    // 9. Settings
    await walletNav.getByRole('button', { name: /^Settings$/i }).click();
    await expect(page.getByText(/Local Vault & Encrypted Backup/i)).toBeVisible();

    // Sidebar modules: Sentinel, Crypto Lab, Developer
    const primaryNav = page.getByRole('navigation', { name: /Primary navigation/i });
    await primaryNav.getByRole('button', { name: /Sentinel/i }).click();
    await expect(page.getByText(/Monitoring Scope/i)).toBeVisible();

    await primaryNav.getByRole('button', { name: /^Crypto Lab$/i }).click();
    await expect(page.getByText(/Informational Only · No Live PQ Signing/i)).toBeVisible();

    await primaryNav.getByRole('button', { name: /^Developer$/i }).click();
    await expect(page.getByText(/Live RPC Health Tester/i)).toBeVisible();
    await expect(page.getByText(/ethers v6 Quick Integration/i)).toBeVisible();

    expect(consoleErrors).toHaveLength(0);
  });

  test('mobile Open Wallet renders scrollable workspace tabs and pinned bottom nav without overlap', async ({
    page,
  }) => {
    await mockQmsRpc(page);
    await seedAuthenticatedWallet(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/wallet');

    const walletNav = page.getByRole('navigation', { name: /Wallet workspace navigation/i });
    const mobileNav = page.getByRole('navigation', { name: /Mobile navigation/i });
    await expect(walletNav).toBeVisible();
    await expect(mobileNav).toBeVisible();

    // Verify no horizontal overflow on body and LIVE BALANCE is left-aligned vertically
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);

    const balanceBox = await page.getByText('Live Balance', { exact: true }).boundingBox();
    const amountBox = await page.getByText('10 QMS').first().boundingBox();
    expect(balanceBox).not.toBeNull();
    expect(amountBox).not.toBeNull();
    expect(Math.abs((balanceBox?.x ?? 0) - (amountBox?.x ?? 0))).toBeLessThanOrEqual(2);
    expect((amountBox?.y ?? 0)).toBeGreaterThan((balanceBox?.y ?? 0));

    await page.screenshot({ path: 'e2e-artifacts/wallet-mobile.png', fullPage: false });
  });
});
