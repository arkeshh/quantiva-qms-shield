// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IProtectedVault {
    function depositNative() external payable;
    function requestNativeWithdrawal(uint256 amount, address to) external returns (uint256);
    function executeWithdrawal(uint256 requestId) external;
}

/**
 * @notice Test-only attacker contract verifying ProtectedVault blocks reentrancy.
 */
contract ReentrantAttacker {
    IProtectedVault public vault;
    uint256 public attackRequestId;
    bool public attemptedReentry;
    bool public reentrySucceeded;

    constructor(address _vault) {
        vault = IProtectedVault(_vault);
    }

    function setAttackRequestId(uint256 id) external {
        attackRequestId = id;
    }

    receive() external payable {
        if (!attemptedReentry) {
            attemptedReentry = true;
            try vault.executeWithdrawal(attackRequestId) {
                reentrySucceeded = true;
            } catch {
                reentrySucceeded = false;
            }
        }
    }
}
