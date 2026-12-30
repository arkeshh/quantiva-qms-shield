// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Returns false instead of reverting on transfer / transferFrom.
contract FalseReturningERC20 {
    mapping(address => uint256) public balanceOf;
    function mint(address to, uint256 amount) external { balanceOf[to] += amount; }
    function transfer(address, uint256) external pure returns (bool) { return false; }
    function transferFrom(address, address, uint256) external pure returns (bool) { return false; }
}

/// @notice Reverts explicitly on transfer / transferFrom.
contract RevertingERC20 {
    mapping(address => uint256) public balanceOf;
    function mint(address to, uint256 amount) external { balanceOf[to] += amount; }
    function transfer(address, uint256) external pure returns (bool) { revert("blocked"); }
    function transferFrom(address, address, uint256) external pure returns (bool) { revert("blocked"); }
}

/// @notice Non-standard USDT-style token returning no boolean data.
contract VoidERC20 {
    mapping(address => uint256) public balanceOf;
    function mint(address to, uint256 amount) external { balanceOf[to] += amount; }
    function transfer(address to, uint256 amount) external {
        require(balanceOf[msg.sender] >= amount, "bal");
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
    }
    function transferFrom(address from, address to, uint256 amount) external {
        require(balanceOf[from] >= amount, "bal");
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
    }
}

/// @notice Charges a 10% fee on transferFrom to verify balance-delta accounting.
contract FeeOnTransferERC20 {
    mapping(address => uint256) public balanceOf;
    function mint(address to, uint256 amount) external { balanceOf[to] += amount; }
    function transfer(address to, uint256 amount) external returns (bool) {
        require(balanceOf[msg.sender] >= amount, "bal");
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        return true;
    }
    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        require(balanceOf[from] >= amount, "bal");
        uint256 fee = amount / 10;
        balanceOf[from] -= amount;
        balanceOf[to] += (amount - fee);
        return true;
    }
}
