# Quantiva — QMS Shield

**Your assets. Your control. Your protection.**

A security-first QMS Testnet wallet, policy engine, and developer platform built with the **Midnight Obsidian** design system (`#060A12`, `#090F1B`, `#0D1526`, `#22D3EE`, `#3B82F6`, `#8B5CF6`) and self-hosted typography (`Plus Jakarta Sans`, `Inter`, `JetBrains Mono`).

> **Important Disclosure:** Quantiva is a **QMS Testnet developer prototype / release candidate**. It is **not independently audited**, **not certified for mainnet value**, and **user accounts are not post-quantum safe today** (EOAs sign with classical ECDSA `secp256k1`).

---

## 1. Two Separate Experiences

1. **Main Website (`#/`)** — Editorial showcase with live read-only QMS Testnet telemetry, interactive product preview console, 4-layer architecture pipeline, 5-module overview, developer RPC config, and honest status matrix.
2. **Open Wallet (`#/wallet`)** — Dedicated financial workspace with 9 sections: `Overview`, `Assets`, `Send`, `Batch Send`, `Receive QR`, `Activity`, `Protected Vault`, `Security`, and `Settings`.
3. **Platform Modules** — `Security Dashboard` (`#/dashboard`), `Sentinel` (`#/sentinel`), `Crypto Lab` (`#/crypto-lab`), and `Developer` (`#/developer`).

---

## 2. QMS Testnet Configuration (Testnet 2)

| Parameter | Value |
| --- | --- |
| **Network Name** | QMS Testnet (Testnet 2) |
| **Chain ID** | `19480` (`0x4c18`) |
| **RPC URL** | `https://rpc.testnet.qms.finance` |
| **WebSocket RPC** | `wss://rpc.testnet.qms.finance` |
| **Native Currency** | `QMS` (18 decimals, no real-world USD value) |
| **Block Explorer** | https://testnet.qmsscan.io |
| **Official Faucet** | https://faucet.testnet.qms.finance |
| **Consensus** | Proof-of-Useful-Work (PoUW) |
| **Network Finality** | Hybrid `ML-DSA-44 + Ed25519` (account signing remains ECDSA) |

### Quick JSON-RPC Check

```bash
curl -s -X POST https://rpc.testnet.qms.finance \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_chainId","params":[],"id":1}'
```

---

## 3. Feature Implementation Status

| Capability | Status | Notes |
| --- | --- | --- |
| Live QMS Testnet RPC (`19480`) + Chain ID check | **REAL** | 10s timeouts, error classification, freshness (`live`/`cached`/`unavailable`) |
| BIP-39 / BIP-44 EVM wallet (`m/44'/60'/0'/0/0`) | **REAL** | MetaMask-compatible addresses via `@scure/bip39` + `ethers` v6 |
| Local `AES-256-GCM` + `PBKDF2 600k` vault & backups | **REAL** | Bounded `.json` import (`<= 64 KB`), safe legacy `150k → 600k` migration |
| Unified Single/Batch send policy (`txPolicy.ts`) | **REAL** | Freeze, Safe Mode, QMS daily limit (`0` blocks all), gas reserve, atomic mutex |
| Native QMS Testnet transfers (`receipt.status === 1`) | **REAL** | Preserves failed/pending hashes; never labels `wait(1)` as hybrid finality |
| Custom ERC-20 `balanceOf` & `allowance` reads | **REAL** | Read-only live RPC calls with zero invented token prices |
| QR code generation (`Receive QR`) | **REAL** | Local SVG via `qrcode.react` |
| Offline EIP-55 / BIP-39 tools & Web Crypto benchmark | **REAL** | Real browser timing and checksum checks |
| Developer RPC tester & manifest JSON export | **REAL** | Request/response payloads, `curl` + `ethers v6` examples |
| Self-hosted fonts & tightened CSP (`vercel.json`) | **REAL** | Zero external Google Fonts origins |
| `ProtectedVault.sol` + EVM unit tests | **LOCAL ONLY** | Compiled with `solc` & tested (`11/11`) in `@ethereumjs/vm`; **not deployed** |
| WebAuthn / platform biometric check | **PARTIALLY IMPLEMENTED** | Real browser capability probe; RP server pending |
| Target reputation checker (`reputation.ts`) | **LOCAL ONLY** | Evidence-based signals + local denylist; no live threat feed |
| Protected Vault UI, Sentinel alerts, Guardians, Decoy | **SIMULATED** | Local React state preview until smart contracts deploy |
| QR camera scanning | **NOT IMPLEMENTED** | Disabled intentionally (`Permissions-Policy: camera=()`) |
| ERC-20 transfers & on-chain `approve(spender, 0)` | **NOT IMPLEMENTED** | Planned after smart-account/contract work |
| WalletConnect v2 | **NOT IMPLEMENTED** | Planned |
| User-account ML-DSA-44 / hybrid signing | **NOT IMPLEMENTED** | Informational taxonomy only; no fake PQ signing |
| Cryptographic QMS finality proof verification | **NOT IMPLEMENTED** | Boundary interface in `src/lib/finality.ts` (`supported: false`) |

---

## 4. Local Development & Testing

```bash
# Install and run dev server
npm install
npm run dev

# Verification suite
npm run typecheck
npm run test          # Vitest unit & component tests (mocked RPC)
npm run test:e2e      # Playwright Chromium E2E (mocked RPC)
npm run build         # Production bundle

# Smart contract tests (isolated package, NOT deployed)
cd contracts
npm install
npm test
```

*(On Windows PowerShell, use `npm.cmd` if script execution policy blocks `npm.ps1`.)*

---

## 5. Architecture & Security Documentation

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for:
- Module boundaries and transaction lifecycle (`Draft → Validating → Submitted → Included — Finality Not Independently Verified`)
- Legacy `150k → 600k` PBKDF2 vault migration protocol
- `ProtectedVault.sol` contract design and security properties
- Client-side storage / XSS threat model & V8 memory limitations
- Post-quantum algorithm taxonomy (distinguishing `ML-KEM` from digital signatures)

---

## 6. Roadmap

1. Deploy and verify minimal `ProtectedVault.sol` on QMS Testnet (`19480`) and populate the contract registry slot.
2. Add ERC-20 transfer and on-chain `approve(spender, 0)` revocation flows.
3. Integrate WalletConnect v2 and optional WebAuthn RP verification.
4. Implement `QmsFinalityVerifier` once QMS RPC publishes validator finality proof schemas.
5. Evaluate standards-compliant post-quantum account validators when supported by QMS protocol precompiles.

*Before public launch, verify trademark availability, domains, and existing crypto projects using the name **Quantiva**.*
