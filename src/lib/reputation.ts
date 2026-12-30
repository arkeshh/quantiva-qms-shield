import { ethers } from 'ethers';
import { KNOWN_CONTRACT_ADDRESSES, KNOWN_SCAM_ADDRESSES } from '../data/demoData';
import { QMS_NETWORK_CONFIG } from './network';

export type SignalStatus = 'pass' | 'warn' | 'fail' | 'info';

export interface ReputationSignal {
  id: 'format' | 'checksum' | 'denylist' | 'registry' | 'network' | 'domain';
  label: string;
  status: SignalStatus;
  detail: string;
}

export interface ReputationAssessment {
  target: string;
  kind: 'address' | 'domain';
  overall: 'flagged' | 'verified_sample' | 'unknown' | 'invalid';
  title: string;
  summary: string;
  source: 'local_preview_registry';
  signals: ReputationSignal[];
}

/**
 * Transparent, evidence-based local reputation evaluator.
 * - Never claims an unknown address or domain is safe.
 * - Never treats unknown as automatically malicious.
 * - Never fabricates external threat-intelligence feeds.
 */
export function evaluateTargetReputation(
  rawInput: string,
  activeChainId: number | null = QMS_NETWORK_CONFIG.chainId
): ReputationAssessment {
  const trimmed = rawInput.trim();
  const lower = trimmed.toLowerCase();
  const signals: ReputationSignal[] = [];

  if (!trimmed) {
    return {
      target: '',
      kind: 'domain',
      overall: 'invalid',
      title: 'Enter a domain or 0x address',
      summary: 'Provide a valid 42-character EVM address or hostname to inspect local signals.',
      source: 'local_preview_registry',
      signals,
    };
  }

  const looksLikeAddress = trimmed.startsWith('0x');

  if (activeChainId === QMS_NETWORK_CONFIG.chainId) {
    signals.push({
      id: 'network',
      label: 'Network Context',
      status: 'pass',
      detail: `Evaluated against QMS Testnet (Chain ID ${QMS_NETWORK_CONFIG.chainId}).`,
    });
  } else {
    signals.push({
      id: 'network',
      label: 'Network Context',
      status: 'warn',
      detail: `Active chain (${activeChainId ?? 'disconnected'}) is not verified as QMS Testnet (${QMS_NETWORK_CONFIG.chainId}).`,
    });
  }

  if (looksLikeAddress) {
    const validHex = /^0x[a-fA-F0-9]{40}$/.test(trimmed);
    if (!validHex) {
      signals.push({
        id: 'format',
        label: 'Address Format',
        status: 'fail',
        detail: 'Expected a 42-character hexadecimal 0x address.',
      });
      return {
        target: trimmed,
        kind: 'address',
        overall: 'invalid',
        title: 'Invalid EVM address format',
        summary: 'This input cannot be a valid QMS / EVM contract or wallet address.',
        source: 'local_preview_registry',
        signals,
      };
    }

    signals.push({
      id: 'format',
      label: 'Address Format',
      status: 'pass',
      detail: 'Valid 20-byte hexadecimal address.',
    });

    const checksummed = ethers.getAddress(lower);
    const hasMixedCase = trimmed !== lower && trimmed !== trimmed.toUpperCase();
    const checksumMatches = trimmed === checksummed;
    signals.push({
      id: 'checksum',
      label: 'EIP-55 Checksum',
      status: !hasMixedCase ? 'info' : checksumMatches ? 'pass' : 'warn',
      detail: !hasMixedCase
        ? `No mixed-case checksum supplied. Canonical form: ${checksummed}`
        : checksumMatches
        ? 'Mixed-case EIP-55 checksum matches.'
        : `Checksum mismatch. Canonical form: ${checksummed}`,
    });

    const inDenylist = KNOWN_SCAM_ADDRESSES.has(lower);
    signals.push({
      id: 'denylist',
      label: 'Local Denylist Check',
      status: inDenylist ? 'fail' : 'info',
      detail: inDenylist
        ? 'Address matches a flagged high-risk entry in the local sample denylist.'
        : 'Not listed in the local sample denylist (no live threat feed connected).',
    });

    const regEntry = KNOWN_CONTRACT_ADDRESSES[lower];
    signals.push({
      id: 'registry',
      label: 'Sample Contract Metadata',
      status: regEntry ? (regEntry.verified ? 'pass' : 'warn') : 'info',
      detail: regEntry
        ? `${regEntry.name} (${regEntry.verified ? 'verified sample entry' : 'unverified sample entry'}).`
        : 'No metadata entry in the local preview registry.',
    });

    if (inDenylist) {
      return {
        target: checksummed,
        kind: 'address',
        overall: 'flagged',
        title: 'Flagged in local sample denylist',
        summary: 'Do not send assets or grant token approvals to this flagged sample address.',
        source: 'local_preview_registry',
        signals,
      };
    }

    if (regEntry?.verified) {
      return {
        target: checksummed,
        kind: 'address',
        overall: 'verified_sample',
        title: `Matched sample entry: ${regEntry.name}`,
        summary: 'Matches a static sample record only — verify deployed bytecode on QMSScan before real use.',
        source: 'local_preview_registry',
        signals,
      };
    }

    return {
      target: checksummed,
      kind: 'address',
      overall: 'unknown',
      title: 'Unknown contract / address',
      summary:
        'Not listed as malicious, and NOT verified safe. Live contract audits and threat-intelligence feeds are not connected.',
      source: 'local_preview_registry',
      signals,
    };
  }

  // Domain evaluation (structured checks — never claims live phishing feed)
  const hostname = lower.replace(/^https?:\/\//, '').split('/')[0];
  const validDomain = /^[a-z0-9.-]+\.[a-z]{2,}$/.test(hostname);
  signals.push({
    id: 'domain',
    label: 'Hostname Syntax',
    status: validDomain ? 'pass' : 'warn',
    detail: validDomain
      ? `Parsed hostname: ${hostname}`
      : 'Input does not look like a standard domain name or 0x address.',
  });

  const knownFlaggedDomains = ['qms-claim-bonus.example', 'qms-airdrop-free.example'];
  const knownSampleSafe = ['stake.qms-preview.local', 'qms.finance', 'testnet.qmsscan.io', 'faucet.testnet.qms.finance'];

  const isFlaggedDomain = knownFlaggedDomains.includes(hostname);
  const isKnownDomain = knownSampleSafe.includes(hostname);

  signals.push({
    id: 'denylist',
    label: 'Local Domain Registry',
    status: isFlaggedDomain ? 'fail' : isKnownDomain ? 'pass' : 'info',
    detail: isFlaggedDomain
      ? 'Exact match in local sample phishing list.'
      : isKnownDomain
      ? 'Matches an official QMS or sample reference hostname.'
      : 'No entry in the local sample list (live domain reputation API is not connected).',
  });

  if (isFlaggedDomain) {
    return {
      target: hostname,
      kind: 'domain',
      overall: 'flagged',
      title: 'Flagged in local sample denylist',
      summary: 'Exact hostname match in sample warning dataset. Avoid connecting or signing.',
      source: 'local_preview_registry',
      signals,
    };
  }

  if (isKnownDomain) {
    return {
      target: hostname,
      kind: 'domain',
      overall: 'verified_sample',
      title: 'Known reference domain',
      summary: 'Verify TLS certificate and exact spelling directly in your browser address bar.',
      source: 'local_preview_registry',
      signals,
    };
  }

  return {
    target: hostname,
    kind: 'domain',
    overall: 'unknown',
    title: 'Unknown domain',
    summary:
      'Unknown does NOT mean safe or malicious. Confirm the URL from official QMS channels before connecting.',
    source: 'local_preview_registry',
    signals,
  };
}
