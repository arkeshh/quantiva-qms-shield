import React, { useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { INTEGRATION_MODULES, QMS_NETWORK_CONFIG } from '../lib/network';
import {
  Badge,
  Button,
  Card,
  KeyValueRow,
  NoticeBanner,
  SectionHeader,
} from '../components/ui';

interface RpcProbeResult {
  method: string;
  ok: boolean;
  result?: string;
  error?: string;
  ms: number;
}

export const DeveloperPage: React.FC = () => {
  const { vaultRecord, resetWalletAndDemo, notify } = useWallet();
  const [probing, setProbing] = useState(false);
  const [probeResults, setProbeResults] = useState<RpcProbeResult[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (label: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(label);
      notify(`Copied ${label}.`, 'emerald');
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      notify('Clipboard blocked.', 'warn');
    }
  };

  const runRpcDiagnostics = async () => {
    setProbing(true);
    setProbeResults([]);
    const methods = ['eth_chainId', 'eth_blockNumber', 'eth_gasPrice'];
    const out: RpcProbeResult[] = [];

    for (const method of methods) {
      const start = performance.now();
      try {
        const res = await fetch(QMS_NETWORK_CONFIG.rpcUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', method, params: [], id: 1 }),
        });
        const json = (await res.json()) as { result?: string; error?: { message?: string } };
        out.push({
          method,
          ok: Boolean(json.result),
          result: json.result,
          error: json.error?.message,
          ms: Math.round(performance.now() - start),
        });
      } catch (err) {
        out.push({
          method,
          ok: false,
          error: err instanceof Error ? err.message : 'Network error',
          ms: Math.round(performance.now() - start),
        });
      }
    }
    setProbeResults(out);
    setProbing(false);
  };

  const downloadManifest = () => {
    const manifest = {
      app: 'Quantiva — QMS Shield',
      network: QMS_NETWORK_CONFIG.name,
      chainId: QMS_NETWORK_CONFIG.chainId,
      chainIdHex: QMS_NETWORK_CONFIG.chainIdHex,
      rpcUrl: QMS_NETWORK_CONFIG.rpcUrl,
      wsRpcUrl: QMS_NETWORK_CONFIG.wsRpcUrl,
      explorerUrl: QMS_NETWORK_CONFIG.explorerUrl,
      faucetUrl: QMS_NETWORK_CONFIG.faucetUrl,
      consensus: QMS_NETWORK_CONFIG.consensus,
      networkFinality: QMS_NETWORK_CONFIG.finalityLabel,
      derivationPath: "m/44'/60'/0'/0/0",
      accountSigning: 'ECDSA (secp256k1)',
      localKeyEncryption: 'AES-256-GCM + PBKDF2-SHA256 (150000 iterations)',
      contracts: {
        protectedVault: null,
        guardianModule: null,
        postQuantumValidator: null,
        status: 'Planned — not yet deployed on QMS Testnet',
      },
    };
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quantiva-qms-manifest.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('Downloaded manifest JSON.', 'emerald');
  };

  const exportBackup = () => {
    if (!vaultRecord) return;
    const blob = new Blob([JSON.stringify(vaultRecord, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quantiva-vault-${vaultRecord.displayAddress.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Downloaded encrypted vault backup.', 'emerald');
  };

  const params = [
    { label: 'Chain ID', value: `${QMS_NETWORK_CONFIG.chainId}` },
    { label: 'Chain ID (Hex)', value: QMS_NETWORK_CONFIG.chainIdHex },
    { label: 'RPC URL', value: QMS_NETWORK_CONFIG.rpcUrl },
    { label: 'WebSocket RPC', value: QMS_NETWORK_CONFIG.wsRpcUrl },
    { label: 'Block Explorer', value: QMS_NETWORK_CONFIG.explorerUrl },
    { label: 'Testnet Faucet', value: QMS_NETWORK_CONFIG.faucetUrl },
    { label: 'Derivation Path', value: "m/44'/60'/0'/0/0" },
  ];

  return (
    <div className="space-y-5 sm:space-y-6 animate-fade-in">
      <SectionHeader
        title="Developer"
        description="Live QMS Testnet RPC diagnostics, verified network parameters, exportable manifest, and module status."
        badge={<Badge tone="cyan">Chain ID 19480</Badge>}
        action={
          <>
            <Button
              size="sm"
              variant="outline"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={downloadManifest}
            >
              Download Manifest
            </Button>
            {vaultRecord && (
              <Button
                size="sm"
                variant="secondary"
                icon={<Download className="w-3.5 h-3.5" />}
                onClick={exportBackup}
              >
                Export Vault
              </Button>
            )}
          </>
        }
      />

      {/* Live RPC Diagnostics */}
      <Card padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-[var(--accent-cyan)]" />
            <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
              Live RPC Health Tester
            </h2>
          </div>
          <Button
            size="sm"
            loading={probing}
            icon={<Play className="w-3.5 h-3.5" />}
            onClick={runRpcDiagnostics}
          >
            Run live RPC check
          </Button>
        </div>

        {probeResults.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            Sends real JSON-RPC calls (<code>eth_chainId</code>, <code>eth_blockNumber</code>,{' '}
            <code>eth_gasPrice</code>) directly to <code>{QMS_NETWORK_CONFIG.rpcUrl}</code>.
          </p>
        ) : (
          <div className="space-y-2">
            {probeResults.map((p) => (
              <div
                key={p.method}
                className="surface-subtle p-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num"
              >
                <div className="flex items-center gap-2.5">
                  <Badge tone={p.ok ? 'emerald' : 'danger'}>{p.ok ? '200 OK' : 'FAIL'}</Badge>
                  <span className="text-[var(--text-primary)] font-semibold">{p.method}</span>
                </div>
                <div className="flex items-center gap-4 text-[var(--text-secondary)]">
                  <span>{p.ok ? p.result : p.error}</span>
                  <span className="text-[var(--text-muted)]">{p.ms} ms</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Network Parameters & Contract Slots */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card padding="lg" className="lg:col-span-7">
          <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)] mb-2">
            Verified QMS Testnet Parameters
          </h2>
          <div className="divide-y divide-[var(--border-subtle)]">
            {params.map((item) => (
              <KeyValueRow
                key={item.label}
                label={item.label}
                mono
                value={item.value}
                action={
                  <button
                    type="button"
                    onClick={() => handleCopy(item.label, item.value)}
                    aria-label={`Copy ${item.label}`}
                    className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {copiedKey === item.label ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                }
              />
            ))}
          </div>
        </Card>

        <Card padding="lg" className="lg:col-span-5 space-y-3">
          <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
            Future Smart-Contract Slots
          </h2>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            No Quantiva smart contracts are deployed on QMS Testnet yet. Empty slots below are
            intentional — addresses will be populated only after deployment and verification.
          </p>
          <div className="divide-y divide-[var(--border-subtle)]">
            <KeyValueRow label="ProtectedVault.sol" value={<Badge tone="neutral">Not deployed</Badge>} />
            <KeyValueRow label="GuardianModule.sol" value={<Badge tone="neutral">Not deployed</Badge>} />
            <KeyValueRow label="PQ Validator" value={<Badge tone="neutral">Not deployed</Badge>} />
          </div>
          <a
            href="https://github.com/arkeshh/quantiva-qms-shield"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-cyan-text)] hover:underline pt-1"
          >
            Inspect repository on GitHub <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </Card>
      </div>

      {/* Implementation Status Matrix */}
      <Card padding="none" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
              Module Status Matrix
            </h2>
            <p className="text-[11.5px] text-[var(--text-secondary)]">
              Clear separation between implemented functionality, local simulation, and roadmap.
            </p>
          </div>
          <Button
            size="sm"
            variant="danger"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={resetWalletAndDemo}
          >
            Reset Local Vault
          </Button>
        </div>
        <div className="divide-y divide-[var(--border-subtle)]">
          {INTEGRATION_MODULES.map((m) => (
            <div
              key={m.name}
              className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <div className="text-xs font-semibold text-[var(--text-primary)]">{m.name}</div>
                <div className="text-[11.5px] text-[var(--text-secondary)] mt-0.5">{m.detail}</div>
              </div>
              <Badge
                tone={
                  m.state === 'implemented' ? 'emerald' : m.state === 'simulated' ? 'warn' : 'neutral'
                }
              >
                {m.state === 'implemented'
                  ? 'Implemented'
                  : m.state === 'simulated'
                  ? 'Local preview'
                  : 'Upcoming'}
              </Badge>
            </div>
          ))}
        </div>
      </Card>

      <NoticeBanner tone="info">
        All local cryptographic checks execute in-browser using standard Web Crypto API and{' '}
        <code>ethers</code> v6. Never deploy or paste mainnet keys into a testnet development build.
      </NoticeBanner>
    </div>
  );
};
