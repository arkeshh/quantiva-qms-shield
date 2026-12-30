/**
 * Honest Transaction Lifecycle & QMS Finality Verification Interface.
 *
 * QMS Testnet (Chain ID 19480) secures network finality with hybrid
 * ML-DSA-44 + Ed25519 signatures, while standard EVM JSON-RPC only exposes
 * ordinary block inclusion receipts (`wait(1)` / `receipt.status === 1`).
 *
 * Quantiva NEVER labels an ordinary EVM receipt as cryptographically verified
 * hybrid finality.
 */

export type TxLifecycleStage =
  | 'draft'
  | 'validating'
  | 'submitted'
  | 'included'
  | 'finalized'
  | 'failed';

export function getLifecycleLabel(stage: TxLifecycleStage): string {
  switch (stage) {
    case 'draft':
      return 'Draft';
    case 'validating':
      return 'Validating Policy & Chain ID';
    case 'submitted':
      return 'Submitted — Awaiting Inclusion';
    case 'included':
      return 'Included — Finality Not Independently Verified';
    case 'finalized':
      return 'Finalized (Proof Verified)';
    case 'failed':
      return 'Failed / Reverted';
  }
}

export interface QmsFinalityProofInput {
  txHash: string;
  blockNumber: number;
  blockHash?: string;
}

export interface QmsFinalityVerificationResult {
  supported: boolean;
  verified: false | boolean;
  scheme: 'ML-DSA-44 + Ed25519' | 'unavailable';
  statusLabel: string;
  reason: string;
}

export interface QmsFinalityVerifier {
  readonly scheme: 'ML-DSA-44 + Ed25519';
  readonly supported: boolean;
  verifyFinality(input: QmsFinalityProofInput): Promise<QmsFinalityVerificationResult>;
}

/**
 * Placeholder integration boundary for future QMS validator finality proofs.
 * Returns `supported: false` and `verified: false` honestly until QMS publishes
 * a verifiable RPC proof schema and validator public-key registry.
 */
export const unavailableQmsFinalityVerifier: QmsFinalityVerifier = {
  scheme: 'ML-DSA-44 + Ed25519',
  supported: false,
  async verifyFinality(input: QmsFinalityProofInput): Promise<QmsFinalityVerificationResult> {
    return {
      supported: false,
      verified: false,
      scheme: 'unavailable',
      statusLabel: 'Included — Finality Not Independently Verified',
      reason: `Block #${input.blockNumber} inclusion receipt does not include verifiable ML-DSA-44 + Ed25519 validator signatures. Public QMS JSON-RPC does not yet expose a documented finality-proof endpoint.`,
    };
  },
};
