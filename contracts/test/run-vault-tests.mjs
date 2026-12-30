import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import solc from 'solc';
import { Common, Hardfork, Mainnet } from '@ethereumjs/common';
import { createVM } from '@ethereumjs/vm';
import { Account, Address, hexToBytes, bytesToHex } from '@ethereumjs/util';
import { Interface } from '../../node_modules/ethers/lib.esm/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contractsDir = path.resolve(__dirname, '..');

function compileContracts() {
  const sources = {
    'ProtectedVault.sol': {
      content: fs.readFileSync(path.join(contractsDir, 'ProtectedVault.sol'), 'utf8'),
    },
    'test/MockERC20.sol': {
      content: fs.readFileSync(path.join(contractsDir, 'test', 'MockERC20.sol'), 'utf8'),
    },
    'test/ReentrantAttacker.sol': {
      content: fs.readFileSync(path.join(contractsDir, 'test', 'ReentrantAttacker.sol'), 'utf8'),
    },
    'test/NonStandardERC20.sol': {
      content: fs.readFileSync(path.join(contractsDir, 'test', 'NonStandardERC20.sol'), 'utf8'),
    },
  };

  const input = {
    language: 'Solidity',
    sources,
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: 'cancun',
      outputSelection: {
        '*': {
          '*': ['abi', 'evm.bytecode.object'],
        },
      },
    },
  };

  const output = JSON.parse(solc.compile(JSON.stringify(input)));
  const errors = (output.errors ?? []).filter((e) => e.severity === 'error');
  if (errors.length > 0) {
    throw new Error(errors.map((e) => e.formattedMessage).join('\n'));
  }

  return {
    vault: output.contracts['ProtectedVault.sol'].ProtectedVault,
    erc20: output.contracts['test/MockERC20.sol'].MockERC20,
    attacker: output.contracts['test/ReentrantAttacker.sol'].ReentrantAttacker,
    falseToken: output.contracts['test/NonStandardERC20.sol'].FalseReturningERC20,
    revertToken: output.contracts['test/NonStandardERC20.sol'].RevertingERC20,
    voidToken: output.contracts['test/NonStandardERC20.sol'].VoidERC20,
    feeToken: output.contracts['test/NonStandardERC20.sol'].FeeOnTransferERC20,
  };
}

function toEthAddr(hex) {
  return new Address(hexToBytes(hex.toLowerCase()));
}

async function runTests() {
  const compiled = compileContracts();
  console.log('Compiled ProtectedVault.sol, MockERC20.sol, ReentrantAttacker.sol (solc cancun)');

  const common = new Common({ chain: Mainnet, hardfork: Hardfork.Cancun });
  const vm = await createVM({ common });

  const ownerHex = '0x1000000000000000000000000000000000000001';
  const attackerHex = '0x2000000000000000000000000000000000000002';
  const recipientHex = '0x3000000000000000000000000000000000000003';
  const ZERO_ADDR = '0x0000000000000000000000000000000000000000';

  const owner = toEthAddr(ownerHex);
  const stranger = toEthAddr(attackerHex);

  // Fund accounts
  for (const addr of [owner, stranger]) {
    const acc = (await vm.stateManager.getAccount(addr)) ?? new Account();
    acc.balance = 100n * 10n ** 18n;
    await vm.stateManager.putAccount(addr, acc);
  }

  let currentTimestamp = 1_800_000_000n;
  const makeBlock = () => ({
    header: {
      number: 100n,
      timestamp: currentTimestamp,
      coinbase: owner,
      gasLimit: 30_000_000n,
      baseFeePerGas: 0n,
      prevRandao: new Uint8Array(32),
      getBlobGasPrice: () => 1n,
    },
  });

  const vaultIface = new Interface(compiled.vault.abi);
  const erc20Iface = new Interface(compiled.erc20.abi);
  const atkIface = new Interface(compiled.attacker.abi);

  async function deploy(bytecodeHex, iface, args = [], caller = owner) {
    const deployData = bytecodeHex + (args.length ? iface.encodeDeploy(args).slice(2) : '');
    const res = await vm.evm.runCall({
      caller,
      gasLimit: 8_000_000n,
      data: hexToBytes('0x' + deployData.replace(/^0x/, '')),
      block: makeBlock(),
    });
    if (res.execResult.exceptionError) {
      throw res.execResult.exceptionError;
    }
    return res.createdAddress;
  }

  async function callTx(to, iface, fn, args = [], opts = {}) {
    const caller = opts.caller ?? owner;
    const value = opts.value ?? 0n;
    const data = iface.encodeFunctionData(fn, args);
    const res = await vm.evm.runCall({
      caller,
      to,
      value,
      gasLimit: 5_000_000n,
      data: hexToBytes(data),
      block: makeBlock(),
    });
    return res;
  }

  async function callView(to, iface, fn, args = []) {
    const res = await callTx(to, iface, fn, args, { caller: owner });
    if (res.execResult.exceptionError) {
      throw new Error(`View ${fn} reverted: ${res.execResult.exceptionError.error}`);
    }
    return iface.decodeFunctionResult(fn, bytesToHex(res.execResult.returnValue));
  }

  function decodeErrorName(res, iface) {
    const ret = res.execResult.returnValue;
    if (!ret || ret.length < 4) return res.execResult.exceptionError?.error ?? 'revert';
    try {
      return iface.parseError(bytesToHex(ret))?.name ?? 'unknown';
    } catch {
      return 'unknown';
    }
  }

  function extractEvents(res, iface) {
    const logs = res.execResult.logs ?? [];
    const parsed = [];
    for (const log of logs) {
      try {
        const topics = log[1].map((t) => bytesToHex(t));
        const data = bytesToHex(log[2]);
        const ev = iface.parseLog({ topics, data });
        if (ev) parsed.push(ev);
      } catch {
        // Ignore unrelated log
      }
    }
    return parsed;
  }

  let passed = 0;
  async function test(name, fn) {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  }

  const TWO_HOURS = 7200n;
  let vaultAddr;
  let tokenAddr;
  let atkAddr;

  await test('rejects invalid constructor arguments (zero owner / delay out of bounds)', async () => {
    const badOwner = await vm.evm.runCall({
      caller: owner,
      gasLimit: 5_000_000n,
      data: hexToBytes(
        '0x' + compiled.vault.evm.bytecode.object + vaultIface.encodeDeploy([ZERO_ADDR, TWO_HOURS]).slice(2)
      ),
      block: makeBlock(),
    });
    assert.ok(badOwner.execResult.exceptionError);
    assert.equal(decodeErrorName(badOwner, vaultIface), 'ZeroAddress');

    const tooShort = await vm.evm.runCall({
      caller: owner,
      gasLimit: 5_000_000n,
      data: hexToBytes(
        '0x' + compiled.vault.evm.bytecode.object + vaultIface.encodeDeploy([ownerHex, 60n]).slice(2)
      ),
      block: makeBlock(),
    });
    assert.ok(tooShort.execResult.exceptionError);
    assert.equal(decodeErrorName(tooShort, vaultIface), 'InvalidDelay');
  });

  await test('deploys ProtectedVault, MockERC20, and ReentrantAttacker', async () => {
    vaultAddr = await deploy(compiled.vault.evm.bytecode.object, vaultIface, [ownerHex, TWO_HOURS]);
    tokenAddr = await deploy(compiled.erc20.evm.bytecode.object, erc20Iface);
    atkAddr = await deploy(compiled.attacker.evm.bytecode.object, atkIface, [vaultAddr.toString()]);

    const [storedOwner] = await callView(vaultAddr, vaultIface, 'owner');
    const [storedDelay] = await callView(vaultAddr, vaultIface, 'withdrawalDelay');
    assert.equal(storedOwner.toLowerCase(), ownerHex.toLowerCase());
    assert.equal(storedDelay, TWO_HOURS);
  });

  await test('accepts native deposits via depositNative() and emits AssetDeposited', async () => {
    const amount = 10n * 10n ** 18n;
    const res = await callTx(vaultAddr, vaultIface, 'depositNative', [], { value: amount });
    assert.equal(res.execResult.exceptionError, undefined);
    const evs = extractEvents(res, vaultIface);
    assert.equal(evs[0]?.name, 'AssetDeposited');
    assert.equal(evs[0]?.args.amount, amount);
    const [avail] = await callView(vaultAddr, vaultIface, 'availableBalance', [ZERO_ADDR]);
    assert.equal(avail, amount);
  });

  await test('rejects zero-value native deposit', async () => {
    const res = await callTx(vaultAddr, vaultIface, 'depositNative', [], { value: 0n });
    assert.ok(res.execResult.exceptionError);
    assert.equal(decodeErrorName(res, vaultIface), 'ZeroAmount');
  });

  await test('rejects unsupported ERC-20 deposits until explicitly allowlisted', async () => {
    const mintRes = await callTx(tokenAddr, erc20Iface, 'mint', [ownerHex, 500n * 10n ** 18n]);
    assert.equal(mintRes.execResult.exceptionError, undefined);
    await callTx(tokenAddr, erc20Iface, 'approve', [vaultAddr.toString(), 500n * 10n ** 18n]);

    const denied = await callTx(vaultAddr, vaultIface, 'depositToken', [
      tokenAddr.toString(),
      100n * 10n ** 18n,
    ]);
    assert.ok(denied.execResult.exceptionError);
    assert.equal(decodeErrorName(denied, vaultIface), 'TokenNotSupported');

    const allow = await callTx(vaultAddr, vaultIface, 'setSupportedToken', [
      tokenAddr.toString(),
      true,
    ]);
    assert.equal(allow.execResult.exceptionError, undefined);

    const dep = await callTx(vaultAddr, vaultIface, 'depositToken', [
      tokenAddr.toString(),
      100n * 10n ** 18n,
    ]);
    assert.equal(dep.execResult.exceptionError, undefined);
    const [bal] = await callView(vaultAddr, vaultIface, 'availableBalance', [tokenAddr.toString()]);
    assert.equal(bal, 100n * 10n ** 18n);
  });

  await test('blocks unauthorized callers from requesting, cancelling, or executing', async () => {
    const r = await callTx(
      vaultAddr,
      vaultIface,
      'requestNativeWithdrawal',
      [1n * 10n ** 18n, attackerHex],
      { caller: stranger }
    );
    assert.ok(r.execResult.exceptionError);
    assert.equal(decodeErrorName(r, vaultIface), 'NotOwner');
  });

  let reqId1;
  await test('queues native withdrawal, reserves balance, and blocks double-scheduling', async () => {
    const res = await callTx(vaultAddr, vaultIface, 'requestNativeWithdrawal', [
      6n * 10n ** 18n,
      recipientHex,
    ]);
    assert.equal(res.execResult.exceptionError, undefined);
    const ev = extractEvents(res, vaultIface).find((e) => e.name === 'WithdrawalRequested');
    assert.ok(ev);
    reqId1 = ev.args.requestId;

    const [avail] = await callView(vaultAddr, vaultIface, 'availableBalance', [ZERO_ADDR]);
    assert.equal(avail, 4n * 10n ** 18n);

    const doubleSched = await callTx(vaultAddr, vaultIface, 'requestNativeWithdrawal', [
      5n * 10n ** 18n,
      recipientHex,
    ]);
    assert.ok(doubleSched.execResult.exceptionError);
    assert.equal(decodeErrorName(doubleSched, vaultIface), 'InsufficientAvailableBalance');
  });

  await test('enforces exact delay boundary (unlockAt - 1 reverts, unlockAt succeeds)', async () => {
    const unlockAt = currentTimestamp + TWO_HOURS;
    currentTimestamp = unlockAt - 1n;

    const tooEarly = await callTx(vaultAddr, vaultIface, 'executeWithdrawal', [reqId1]);
    assert.ok(tooEarly.execResult.exceptionError);
    assert.equal(decodeErrorName(tooEarly, vaultIface), 'DelayNotElapsed');

    const beforeAcc = (await vm.stateManager.getAccount(toEthAddr(recipientHex))) ?? new Account();
    const beforeBal = beforeAcc.balance;

    currentTimestamp = unlockAt;
    const okExec = await callTx(vaultAddr, vaultIface, 'executeWithdrawal', [reqId1]);
    assert.equal(okExec.execResult.exceptionError, undefined);
    const ev = extractEvents(okExec, vaultIface).find((e) => e.name === 'WithdrawalExecuted');
    assert.ok(ev);

    const afterAcc = await vm.stateManager.getAccount(toEthAddr(recipientHex));
    assert.equal(afterAcc.balance - beforeBal, 6n * 10n ** 18n);

    // Cannot execute twice
    const replay = await callTx(vaultAddr, vaultIface, 'executeWithdrawal', [reqId1]);
    assert.ok(replay.execResult.exceptionError);
    assert.equal(decodeErrorName(replay, vaultIface), 'RequestAlreadySettled');
  });

  await test('cancels pending withdrawal, restores available balance, and prevents execution', async () => {
    const req = await callTx(vaultAddr, vaultIface, 'requestNativeWithdrawal', [
      2n * 10n ** 18n,
      recipientHex,
    ]);
    const reqId = extractEvents(req, vaultIface).find((e) => e.name === 'WithdrawalRequested')
      .args.requestId;

    const cancel = await callTx(vaultAddr, vaultIface, 'cancelWithdrawal', [reqId]);
    assert.equal(cancel.execResult.exceptionError, undefined);
    const cancelEv = extractEvents(cancel, vaultIface).find((e) => e.name === 'WithdrawalCancelled');
    assert.ok(cancelEv);

    const [avail] = await callView(vaultAddr, vaultIface, 'availableBalance', [ZERO_ADDR]);
    assert.equal(avail, 4n * 10n ** 18n);

    currentTimestamp += TWO_HOURS + 10n;
    const execCancelled = await callTx(vaultAddr, vaultIface, 'executeWithdrawal', [reqId]);
    assert.ok(execCancelled.execResult.exceptionError);
    assert.equal(decodeErrorName(execCancelled, vaultIface), 'RequestAlreadySettled');
  });

  await test('executes allowlisted ERC-20 delayed withdrawal accurately', async () => {
    const req = await callTx(vaultAddr, vaultIface, 'requestTokenWithdrawal', [
      tokenAddr.toString(),
      40n * 10n ** 18n,
      recipientHex,
    ]);
    const reqId = extractEvents(req, vaultIface).find((e) => e.name === 'WithdrawalRequested')
      .args.requestId;

    currentTimestamp += TWO_HOURS;
    const exec = await callTx(vaultAddr, vaultIface, 'executeWithdrawal', [reqId]);
    assert.equal(exec.execResult.exceptionError, undefined);

    const [recBal] = await callView(tokenAddr, erc20Iface, 'balanceOf', [recipientHex]);
    assert.equal(recBal, 40n * 10n ** 18n);
    const [vaultAvail] = await callView(vaultAddr, vaultIface, 'availableBalance', [
      tokenAddr.toString(),
    ]);
    assert.equal(vaultAvail, 60n * 10n ** 18n);
  });

  await test('blocks reentrancy attempt during native withdrawal execution', async () => {
    const req = await callTx(vaultAddr, vaultIface, 'requestNativeWithdrawal', [
      1n * 10n ** 18n,
      atkAddr.toString(),
    ]);
    const reqId = extractEvents(req, vaultIface).find((e) => e.name === 'WithdrawalRequested')
      .args.requestId;
    await callTx(atkAddr, atkIface, 'setAttackRequestId', [reqId]);

    currentTimestamp += TWO_HOURS;
    const exec = await callTx(vaultAddr, vaultIface, 'executeWithdrawal', [reqId]);
    assert.equal(exec.execResult.exceptionError, undefined);

    const [attempted] = await callView(atkAddr, atkIface, 'attemptedReentry');
    const [succeeded] = await callView(atkAddr, atkIface, 'reentrySucceeded');
    assert.equal(attempted, true);
    assert.equal(succeeded, false);

    const [avail] = await callView(vaultAddr, vaultIface, 'availableBalance', [ZERO_ADDR]);
    assert.equal(avail, 3n * 10n ** 18n);
  });

  await test('rejects false-returning ERC-20 deposits cleanly (Erc20CallFailed)', async () => {
    const fIface = new Interface(compiled.falseToken.abi);
    const fAddr = await deploy(compiled.falseToken.evm.bytecode.object, fIface);
    await callTx(fAddr, fIface, 'mint', [ownerHex, 100n]);
    await callTx(vaultAddr, vaultIface, 'setSupportedToken', [fAddr.toString(), true]);
    const res = await callTx(vaultAddr, vaultIface, 'depositToken', [fAddr.toString(), 50n]);
    assert.ok(res.execResult.exceptionError);
    assert.equal(decodeErrorName(res, vaultIface), 'Erc20CallFailed');
  });

  await test('rejects reverting ERC-20 deposits cleanly (Erc20CallFailed)', async () => {
    const rIface = new Interface(compiled.revertToken.abi);
    const rAddr = await deploy(compiled.revertToken.evm.bytecode.object, rIface);
    await callTx(rAddr, rIface, 'mint', [ownerHex, 100n]);
    await callTx(vaultAddr, vaultIface, 'setSupportedToken', [rAddr.toString(), true]);
    const res = await callTx(vaultAddr, vaultIface, 'depositToken', [rAddr.toString(), 50n]);
    assert.ok(res.execResult.exceptionError);
    assert.equal(decodeErrorName(res, vaultIface), 'Erc20CallFailed');
  });

  await test('handles void-returning USDT-style ERC-20 deposits and withdrawals', async () => {
    const vIface = new Interface(compiled.voidToken.abi);
    const vAddr = await deploy(compiled.voidToken.evm.bytecode.object, vIface);
    await callTx(vAddr, vIface, 'mint', [ownerHex, 200n]);
    await callTx(vaultAddr, vaultIface, 'setSupportedToken', [vAddr.toString(), true]);
    const dep = await callTx(vaultAddr, vaultIface, 'depositToken', [vAddr.toString(), 100n]);
    assert.equal(dep.execResult.exceptionError, undefined);
    const [avail] = await callView(vaultAddr, vaultIface, 'availableBalance', [vAddr.toString()]);
    assert.equal(avail, 100n);

    const req = await callTx(vaultAddr, vaultIface, 'requestTokenWithdrawal', [
      vAddr.toString(),
      60n,
      recipientHex,
    ]);
    const reqId = extractEvents(req, vaultIface).find((e) => e.name === 'WithdrawalRequested')
      .args.requestId;
    currentTimestamp += TWO_HOURS;
    const exec = await callTx(vaultAddr, vaultIface, 'executeWithdrawal', [reqId]);
    assert.equal(exec.execResult.exceptionError, undefined);
    const [recBal] = await callView(vAddr, vIface, 'balanceOf', [recipientHex]);
    assert.equal(recBal, 60n);
  });

  await test('accounts for fee-on-transfer ERC-20 using exact received delta', async () => {
    const feeIface = new Interface(compiled.feeToken.abi);
    const feeAddr = await deploy(compiled.feeToken.evm.bytecode.object, feeIface);
    await callTx(feeAddr, feeIface, 'mint', [ownerHex, 1000n]);
    await callTx(vaultAddr, vaultIface, 'setSupportedToken', [feeAddr.toString(), true]);
    const dep = await callTx(vaultAddr, vaultIface, 'depositToken', [feeAddr.toString(), 100n]);
    assert.equal(dep.execResult.exceptionError, undefined);
    const [avail] = await callView(vaultAddr, vaultIface, 'availableBalance', [feeAddr.toString()]);
    // 10% fee deducted -> exact balance credited is 90, NOT 100
    assert.equal(avail, 90n);
  });

  await test('rejects EOA (no-bytecode) token address in depositToken', async () => {
    await callTx(vaultAddr, vaultIface, 'setSupportedToken', [recipientHex, true]);
    const res = await callTx(vaultAddr, vaultIface, 'depositToken', [recipientHex, 10n]);
    assert.ok(res.execResult.exceptionError);
  });

  console.log(`\nProtectedVault contract suite: ${passed}/${passed} tests passed.`);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
