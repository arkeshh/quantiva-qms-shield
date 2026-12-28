# Quantiva — QMS Shield

**Your assets. Your control. Your protection.**

A security-first, responsive crypto wallet interface designed for the QMS ecosystem, built with the **Emerald Noir** design system (`#10251F`, `#16A878`, `#B8F3D8`, `#F5F7F5`, `#252D2A`, `#89958E`).

---

## Features

- **Onboarding & Secure Local Vault:** Create new wallet (real BIP-39 12-word generation & 2-word verification challenge), import existing wallet (BIP-39 checksum validation), Google/Apple account-discovery preview (with explicit notice that social sign-in never directly protects private keys), and real browser WebAuthn / platform biometric capability detection.
- **Dashboard (`Home`):** Total balance with hide/show toggle, QMS balance pill, Spending vs. Protected Vault allocation, 30-day trend chart, Wallet Health Score, and recent activity inspector.
- **Protected Vault (`Vault`):** Separate spending and protected reserves, custom lock duration, withdrawal cooling-off delay, cancellation during delay, simulated guardian approval, emergency freeze, and lock history.
- **Transfer & Transaction Intelligence (`Transfer`):** Send/simulate transfers and token approvals with pre-sign risk labels (`Low Risk`, `Caution`, `High Risk`), plain-language explanations, gas estimates, and a real scannable SVG QR code on the Receive tab.
- **DApp Security Center (`Explore`):** Connection ≠ Signature ≠ Approval education, website/contract reputation checker, connected DApps management, and token approval revocation.
- **Security Center (`Security`):**
  - **QMS Guardian:** Sample alerts, triage, auto-freeze rule, panic button, and explicit monitoring limitations.
  - **Quantum Security Center:** Honest readiness score (capped until live PQ signing exists), upgrade roadmap, and educational Quantum Threat Simulator.
  - **Recovery & Identity:** Trusted guardians, recovery delay, device/session management, and recovery simulation.
  - **Controls & Scope:** Safe Mode allowlist, daily spending limit, default withdrawal delay, experimental Decoy Vault simulation toggle, and Implementation Status Matrix.
  - **Timeline:** Filterable wallet and security activity log.

---

## Live QMS Testnet Integration (Testnet 2)

Verified live against the official QMS Network Testnet JSON-RPC:

| Parameter | Value |
| --- | --- |
| **Network Name** | QMS Testnet (Testnet 2) |
| **Chain ID** | `19480` (`0x4c18`) |
| **RPC URL** | `https://rpc.testnet.qms.finance` |
| **WebSocket RPC** | `wss://rpc.testnet.qms.finance` |
| **Currency Symbol** | `QMS` (18 decimals) |
| **Block Explorer** | https://testnet.qmsscan.io |
| **Official Faucet** | https://faucet.testnet.qms.finance |
| **Consensus** | Proof-of-Useful-Work (PoUW) |
| **Network Finality** | Hybrid `ML-DSA-44 + Ed25519` finality |

---

## Implementation Transparency

| Capability | Status | Notes |
| --- | --- | --- |
| Live QMS Testnet RPC (Chain ID `19480`) | Implemented | Live block height, gas price, balance, tx count & native QMS sends via `ethers` v6 |
| Standard BIP-39 / BIP-44 EVM wallet (`m/44'/60'/0'/0/0`) | Implemented | Matches MetaMask 1:1 and accepts official QMS faucet tokens |
| Local `AES-256-GCM` + `PBKDF2-SHA256` vault storage | Implemented | Web Crypto API; plaintext keys/phrases are never stored |
| WebAuthn / biometric capability check | Implemented | Probes real browser APIs; RP server pending |
| Scannable QR code on Receive tab | Implemented | `qrcode.react` rendered locally |
| Dark/Light Emerald Noir UI & local state persistence | Implemented | Responsive across desktop, tablet, and mobile |
| Protected Vault time-locks, Guardian alerts & TX simulation | Simulated | Local state machine pending smart contracts deployed on QMS |
| Experimental Decoy Vault | Simulated | Placeholder balances only; no real funds |
| User-account post-quantum signatures | Upcoming | Network finality uses hybrid `ML-DSA-44 + Ed25519`; user accounts currently use classical EVM ECDSA (`secp256k1`) |

> **Important:** Quantiva makes no absolute security claims (such as "100% hack-proof" or "quantum-proof"). On-chain balances, alerts, and contract simulations are clearly labeled as demo data until official QMS endpoints are connected and verified.

---

## Run Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run typecheck
npm run build
```

---

## Tech Stack

- **React 18** + **TypeScript** + **Vite 6**
- **Tailwind CSS v4**
- **Web Crypto API** (`AES-256-GCM`, `PBKDF2-SHA256`)
- **`@scure/bip39`**, **`qrcode.react`**, **`lucide-react`**, **`recharts`**

---

*Before public launch, verify trademark availability, domains, and existing projects using the name **Quantiva**.*
