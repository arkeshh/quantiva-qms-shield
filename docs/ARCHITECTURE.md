# Quantiva — Technical Architecture & Security Model

> **Status:** QMS Testnet developer prototype / release candidate. **Not audited.** **Not production-certified.** **User accounts are not post-quantum safe today.**

---

## 1. High-Level Architecture

Quantiva splits into two distinct experiences sharing the **Midnight Obsidian** design system:

1. **Main Website Experience (`#/`)** — Editorial public showcase with live read-only QMS Testnet telemetry, technical pipeline diagram, 5-module overview, developer configuration, and implementation status matrix.
2. **Open Wallet & Security Platform (`#/dashboard`, `#/wallet`, `#/sentinel`, `#/crypto-lab`, `#/developer`)** — Lazy-loaded React 18 + TypeScript SPA with 9 dedicated Wallet workspace sections (`Overview`, `Assets`, `Send`, `Batch Send`, `Receive QR`, `Activity`, `Protected Vault`, `Security`, `Settings`).

### Core Modules (`src/lib/`)

| Module | Responsibility | Status |
| --- | --- | --- |
| `src/lib/crypto.ts` | BIP-39 generation/validation, BIP-44 EVM derivation (`m/44'/60'/0'/0/0`), `AES-256-GCM` + `PBKDF2-SHA256` (`600,000` iterations), bounded backup import (`<= 64 KB`), legacy `150k → 600k` safe migration | **REAL** |
| `src/lib/txPolicy.ts` | Unified pre-sign policy evaluator (Emergency Freeze, Quick Preview block, Chain ID `19480`, Safe Mode allowlist, QMS-denominated 24h daily limit where `0` blocks all, gas reserve, concurrency guard) | **REAL** |
| `src/lib/network.ts` | QMS Testnet JSON-RPC (`eth_chainId`, `eth_blockNumber`, `eth_gasPrice`, `eth_getBalance`, `readErc20TokenInfo`, `readErc20Allowance`, `sendLiveQmsTransfer`), `TransactionFailureError`, `classifyRpcError`, read-only retry backoff | **REAL** |
| `src/lib/finality.ts` | Typed `TxLifecycleStage` labels + `QmsFinalityVerifier` interface (`unavailableQmsFinalityVerifier` returns `supported: false`) | **REAL (Interface Only)** |
| `src/lib/reputation.ts` | Structured local evidence evaluator (`format`, `checksum`, `denylist`, `registry`, `network`) — unknown never marked safe or automatically malicious | **LOCAL ONLY** |

---

## 2. Transaction Lifecycle

```
Draft → Validating → Submitted → Included (receipt.status === 1)
                              ↘ Failed / Reverted (receipt.status === 0)
```

- **Important:** `txResponse.wait(1)` verifies 1-block EVM inclusion only. Quantiva explicitly displays **`Included — Finality Not Independently Verified`** until QMS exposes verifiable hybrid `ML-DSA-44 + Ed25519` validator finality proofs via RPC.
- **No blind retries:** Broadcasts are never auto-retried. Timed-out `wait(1)` calls preserve the tx hash as `status: 'pending'` so users can inspect QMSScan before acting.
- **Atomic Batch Lock:** `WalletContext.sendRealQmsBatch` decrypts once and holds `txInFlightRef` across the entire sequential batch loop so Single Send cannot interleave between batch items.

---

## 3. Vault Cryptography & Legacy Migration

- **Encryption:** `AES-256-GCM` with random 12-byte IV, `PBKDF2-SHA256` with random 16-byte salt and **`600,000` iterations** (OWASP guidance).
- **Backup validation:** Bounded file size (`64 KB`), strict base64 regex, `salt >= 16 bytes`, `iv === 12 bytes`, `ciphertext >= 16 bytes`, PBKDF2 iteration bounds (`100,000–2,000,000`).
- **Legacy migration (`150k → 600k`):** On successful unlock in `LockScreen`, `migrateLegacyVault` decrypts the old envelope, verifies the derived address matches `displayAddress` (for `bip44-evm` vaults), re-encrypts with fresh salt/IV at `600,000` iterations, decrypts again to validate round-trip integrity, and replaces `localStorage` **only** after all checks pass. Failed migration never overwrites the original vault.
- **Threat boundary:** Browser-side encryption protects stored data at rest only. It **cannot** defend against active XSS, compromised dependencies, or malicious browser extensions. Plaintext secrets returned as JS strings cannot be reliably wiped from V8 memory.

---

## 4. ProtectedVault Smart Contract (`contracts/ProtectedVault.sol`)

- **Status:** **LOCAL ONLY — NOT DEPLOYED** on QMS Testnet (`19480`) and **NOT audited**.
- **Design:** Non-upgradeable single-owner time-locked vault (`MIN_DELAY = 1 hours`, `MAX_DELAY = 30 days`) supporting native currency (`QMS`) and explicitly allowlisted ERC-20 tokens.
- **Protections:** `onlyOwner`, custom `nonReentrant` guard, checks-effects-interactions (effects recorded before `.call`), `reservedBalances` accounting preventing double-scheduling, safe ERC-20 return-data handling, fee-on-transfer balance delta measurement, exact timestamp enforcement (`block.timestamp >= unlockAt`).
- **Testing:** Isolated package under `contracts/` compiled with `solc` (`cancun`) and executed in-memory on `@ethereumjs/vm` (`11/11` passing tests including reentrancy attack via `ReentrantAttacker.sol`).

---

## 5. Cryptography Taxonomy & Honest PQ Status

| Algorithm | Primitive | Quantum Class | Status in Quantiva |
| --- | --- | --- | --- |
| `ECDSA (secp256k1)` | Digital Signature | Classical | **Active** for user EOA accounts |
| `Ed25519` | Digital Signature | Classical | QMS network finality only |
| `ML-DSA (FIPS 204)` | Digital Signature | Post-Quantum | Not implemented in wallet |
| `SLH-DSA (FIPS 205)` | Digital Signature | Post-Quantum | Roadmap |
| `ML-KEM (FIPS 203)` | Key Encapsulation (**NOT** a signature) | Post-Quantum | Not applicable to tx signing |
