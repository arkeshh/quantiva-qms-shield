// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20Minimal {
    function transfer(address to, uint256 value) external returns (bool);
    function transferFrom(address from, address to, uint256 value) external returns (bool);
    function balanceOf(address owner) external view returns (uint256);
}

/**
 * @title ProtectedVault
 * @notice Minimal, non-upgradeable, time-locked vault designed for the Quantiva QMS ecosystem.
 * @dev Separates long-term reserve assets (native QMS and explicitly allowlisted ERC-20 tokens)
 *      from everyday hot-wallet spending by enforcing a configurable withdrawal delay and allowing
 *      the owner to cancel any pending withdrawal before its unlock timestamp elapses.
 *
 *      IMPORTANT STATUS:
 *      This contract is a local engineering deliverable and has NOT been deployed to QMS Testnet
 *      (Chain ID 19480) or audited by an independent third party.
 */
contract ProtectedVault {
    // -------------------------------------------------------------------------
    // Constants & Errors
    // -------------------------------------------------------------------------

    uint256 public constant MIN_DELAY = 1 hours;
    uint256 public constant MAX_DELAY = 30 days;
    address public constant NATIVE_ASSET = address(0);

    error NotOwner();
    error ReentrancyDetected();
    error ZeroAddress();
    error ZeroAmount();
    error InvalidDelay(uint256 provided);
    error TokenNotSupported(address token);
    error InsufficientAvailableBalance(address asset, uint256 requested, uint256 available);
    error RequestNotFound(uint256 requestId);
    error RequestAlreadySettled(uint256 requestId);
    error DelayNotElapsed(uint256 unlockAt, uint256 currentTimestamp);
    error NativeTransferFailed();
    error Erc20CallFailed();

    // -------------------------------------------------------------------------
    // Events
    // -------------------------------------------------------------------------

    event WithdrawalDelayUpdated(uint256 previousDelay, uint256 newDelay);
    event SupportedTokenUpdated(address indexed token, bool supported);
    event AssetDeposited(address indexed asset, address indexed from, uint256 amount);
    event WithdrawalRequested(
        uint256 indexed requestId,
        address indexed asset,
        address indexed to,
        uint256 amount,
        uint256 unlockAt
    );
    event WithdrawalCancelled(uint256 indexed requestId, address indexed asset, uint256 amount);
    event WithdrawalExecuted(
        uint256 indexed requestId,
        address indexed asset,
        address indexed to,
        uint256 amount
    );

    // -------------------------------------------------------------------------
    // Types & Storage
    // -------------------------------------------------------------------------

    enum RequestStatus {
        Pending,
        Executed,
        Cancelled
    }

    struct WithdrawalRequest {
        address asset; // address(0) for native QMS, otherwise ERC-20 address
        address to;
        uint256 amount;
        uint256 unlockAt;
        RequestStatus status;
    }

    address public immutable owner;
    uint256 public withdrawalDelay;
    uint256 public nextRequestId = 1;

    // Simple reentrancy guard (1 = unlocked, 2 = locked)
    uint256 private _lockStatus = 1;

    mapping(address => bool) public supportedTokens;
    // Total vault balance held per asset (including pending withdrawal reservations)
    mapping(address => uint256) public totalBalances;
    // Amount currently reserved by pending withdrawal requests (prevents double-scheduling)
    mapping(address => uint256) public reservedBalances;
    mapping(uint256 => WithdrawalRequest) private _requests;

    // -------------------------------------------------------------------------
    // Modifiers
    // -------------------------------------------------------------------------

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier nonReentrant() {
        if (_lockStatus == 2) revert ReentrancyDetected();
        _lockStatus = 2;
        _;
        _lockStatus = 1;
    }

    // -------------------------------------------------------------------------
    // Constructor
    // -------------------------------------------------------------------------

    /**
     * @param _owner Immutable owner permitted to configure delays, request, cancel, and execute exits.
     * @param _initialDelay Initial withdrawal cooling-off delay in seconds (MIN_DELAY..MAX_DELAY).
     */
    constructor(address _owner, uint256 _initialDelay) {
        if (_owner == address(0)) revert ZeroAddress();
        if (_initialDelay < MIN_DELAY || _initialDelay > MAX_DELAY) {
            revert InvalidDelay(_initialDelay);
        }
        owner = _owner;
        withdrawalDelay = _initialDelay;
    }

    // -------------------------------------------------------------------------
    // Configuration
    // -------------------------------------------------------------------------

    /**
     * @notice Updates the cooling-off delay applied to future withdrawal requests.
     * @dev Existing pending requests keep their original `unlockAt` timestamp.
     */
    function setWithdrawalDelay(uint256 newDelay) external onlyOwner {
        if (newDelay < MIN_DELAY || newDelay > MAX_DELAY) revert InvalidDelay(newDelay);
        uint256 previous = withdrawalDelay;
        withdrawalDelay = newDelay;
        emit WithdrawalDelayUpdated(previous, newDelay);
    }

    /**
     * @notice Enables or disables an ERC-20 token for vault deposits.
     * @dev Existing balances of a disabled token remain withdrawable via the normal delayed queue.
     */
    function setSupportedToken(address token, bool allowed) external onlyOwner {
        if (token == address(0)) revert ZeroAddress();
        supportedTokens[token] = allowed;
        emit SupportedTokenUpdated(token, allowed);
    }

    // -------------------------------------------------------------------------
    // Deposits
    // -------------------------------------------------------------------------

    receive() external payable {
        if (msg.value == 0) revert ZeroAmount();
        totalBalances[NATIVE_ASSET] += msg.value;
        emit AssetDeposited(NATIVE_ASSET, msg.sender, msg.value);
    }

    /**
     * @notice Deposits native QMS (or chain native currency) into the vault.
     */
    function depositNative() external payable {
        if (msg.value == 0) revert ZeroAmount();
        totalBalances[NATIVE_ASSET] += msg.value;
        emit AssetDeposited(NATIVE_ASSET, msg.sender, msg.value);
    }

    /**
     * @notice Deposits an explicitly allowlisted ERC-20 token into the vault.
     * @dev Measures actual balance delta to account for fee-on-transfer tokens safely.
     */
    function depositToken(address token, uint256 amount) external nonReentrant {
        if (token == address(0)) revert ZeroAddress();
        if (!supportedTokens[token]) revert TokenNotSupported(token);
        if (amount == 0) revert ZeroAmount();

        uint256 beforeBal = IERC20Minimal(token).balanceOf(address(this));
        _safeTransferFrom(token, msg.sender, address(this), amount);
        uint256 afterBal = IERC20Minimal(token).balanceOf(address(this));
        uint256 received = afterBal > beforeBal ? afterBal - beforeBal : 0;
        if (received == 0) revert ZeroAmount();

        totalBalances[token] += received;
        emit AssetDeposited(token, msg.sender, received);
    }

    // -------------------------------------------------------------------------
    // Delayed Withdrawals
    // -------------------------------------------------------------------------

    /**
     * @notice Queues a time-locked native asset withdrawal.
     */
    function requestNativeWithdrawal(uint256 amount, address to)
        external
        onlyOwner
        returns (uint256 requestId)
    {
        return _createWithdrawalRequest(NATIVE_ASSET, amount, to);
    }

    /**
     * @notice Queues a time-locked ERC-20 withdrawal.
     */
    function requestTokenWithdrawal(address token, uint256 amount, address to)
        external
        onlyOwner
        returns (uint256 requestId)
    {
        if (token == address(0)) revert ZeroAddress();
        return _createWithdrawalRequest(token, amount, to);
    }

    /**
     * @notice Cancels a pending withdrawal before execution and frees the reserved balance.
     */
    function cancelWithdrawal(uint256 requestId) external onlyOwner {
        WithdrawalRequest storage req = _requests[requestId];
        if (req.amount == 0) revert RequestNotFound(requestId);
        if (req.status != RequestStatus.Pending) revert RequestAlreadySettled(requestId);

        req.status = RequestStatus.Cancelled;
        reservedBalances[req.asset] -= req.amount;
        emit WithdrawalCancelled(requestId, req.asset, req.amount);
    }

    /**
     * @notice Executes a pending withdrawal once `block.timestamp >= unlockAt`.
     * @dev Strictly follows checks-effects-interactions and `nonReentrant`.
     */
    function executeWithdrawal(uint256 requestId) external onlyOwner nonReentrant {
        WithdrawalRequest storage req = _requests[requestId];
        if (req.amount == 0) revert RequestNotFound(requestId);
        if (req.status != RequestStatus.Pending) revert RequestAlreadySettled(requestId);
        if (block.timestamp < req.unlockAt) {
            revert DelayNotElapsed(req.unlockAt, block.timestamp);
        }

        // Effects before interaction
        req.status = RequestStatus.Executed;
        reservedBalances[req.asset] -= req.amount;
        totalBalances[req.asset] -= req.amount;

        // Interaction
        if (req.asset == NATIVE_ASSET) {
            (bool ok, ) = req.to.call{value: req.amount}("");
            if (!ok) revert NativeTransferFailed();
        } else {
            _safeTransfer(req.asset, req.to, req.amount);
        }

        emit WithdrawalExecuted(requestId, req.asset, req.to, req.amount);
    }

    // -------------------------------------------------------------------------
    // Views
    // -------------------------------------------------------------------------

    function availableBalance(address asset) public view returns (uint256) {
        return totalBalances[asset] - reservedBalances[asset];
    }

    function getRequest(uint256 requestId) external view returns (WithdrawalRequest memory) {
        WithdrawalRequest memory req = _requests[requestId];
        if (req.amount == 0) revert RequestNotFound(requestId);
        return req;
    }

    // -------------------------------------------------------------------------
    // Internals
    // -------------------------------------------------------------------------

    function _createWithdrawalRequest(address asset, uint256 amount, address to)
        internal
        returns (uint256 requestId)
    {
        if (to == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();

        uint256 avail = availableBalance(asset);
        if (amount > avail) revert InsufficientAvailableBalance(asset, amount, avail);

        reservedBalances[asset] += amount;
        requestId = nextRequestId++;
        uint256 unlockAt = block.timestamp + withdrawalDelay;

        _requests[requestId] = WithdrawalRequest({
            asset: asset,
            to: to,
            amount: amount,
            unlockAt: unlockAt,
            status: RequestStatus.Pending
        });

        emit WithdrawalRequested(requestId, asset, to, amount, unlockAt);
    }

    function _safeTransfer(address token, address to, uint256 value) private {
        if (token.code.length == 0) revert Erc20CallFailed();
        (bool success, bytes memory data) = token.call(
            abi.encodeWithSelector(IERC20Minimal.transfer.selector, to, value)
        );
        if (!success || (data.length != 0 && !abi.decode(data, (bool)))) {
            revert Erc20CallFailed();
        }
    }

    function _safeTransferFrom(address token, address from, address to, uint256 value) private {
        if (token.code.length == 0) revert Erc20CallFailed();
        (bool success, bytes memory data) = token.call(
            abi.encodeWithSelector(IERC20Minimal.transferFrom.selector, from, to, value)
        );
        if (!success || (data.length != 0 && !abi.decode(data, (bool)))) {
            revert Erc20CallFailed();
        }
    }
}
