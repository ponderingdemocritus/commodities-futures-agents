# Margin Sentinel Agent

A production-ready Lucid Agent that monitors margin requirements, tracks daily loss limits, and triggers "kill switch" alerts to prevent catastrophic drawdowns in commodities futures trading.

## Overview

The Margin Sentinel Agent addresses one of the most critical challenges facing commodities futures traders: protecting capital from catastrophic losses due to margin calls and emotional decision-making during drawdowns. Professional traders use hard "Kill Switch" daily loss limits to maintain discipline and protect their accounts from devastating losses.

## Key Features

### 1. Real-time Margin Monitoring
- Continuous monitoring of margin levels
- Early warning alerts at configurable thresholds
- Critical margin call notifications
- Detailed margin metrics and analytics

### 2. Daily Loss Limit Tracking
- Automatic tracking of daily P&L
- Configurable daily loss percentage limits
- Progressive warning system (75% threshold)
- Automatic reset at start of new trading day

### 3. Kill Switch Mechanism
- Automatic trading halt on threshold breach
- Prevents emotional decision-making during drawdowns
- Requires explicit confirmation to reset
- Protects against catastrophic capital loss

### 4. Margin Call Early Warning System
- Two-tier alert system (Warning + Critical)
- Configurable margin level thresholds
- Detailed alert data for informed decision-making
- Alert history tracking

### 5. Capital Utilization Analytics
- Real-time capital utilization percentage
- Position count and average margin per position
- Free vs. used capital breakdown
- Comprehensive utilization metrics

## Installation

```bash
# Install dependencies
bun install

# Run tests
bun test

# Run in development mode
bun dev

# Build for production
bun build
```

## Configuration

The agent accepts the following configuration parameters:

```typescript
{
  marginCallThreshold: 120,        // Margin level % for critical alerts (default: 120%)
  marginWarningThreshold: 150,     // Margin level % for warnings (default: 150%)
  maxDailyLossPercentage: 2,      // Max daily loss % before kill switch (default: 2%)
  killSwitchEnabled: true,        // Enable/disable kill switch (default: true)
  checkIntervalMs: 60000          // Check interval in ms (default: 60000ms / 1 minute)
}
```

## API Entrypoints

### 1. Monitor Account

Monitor account state for margin requirements and daily loss limits.

**Entrypoint:** `monitor`

**Input:**
```typescript
{
  accountState: {
    accountId: string;
    balance: number;
    equity: number;
    usedMargin: number;
    freeMargin: number;
    marginLevel: number;
    positions: Array<{
      symbol: string;
      contracts: number;
      entryPrice: number;
      currentPrice: number;
      margin: number;
    }>;
    timestamp: string; // ISO datetime
  },
  config?: MarginConfig; // Optional custom configuration
}
```

**Output:**
```typescript
{
  success: true,
  alerts: Alert[];
  killSwitchActive: boolean;
  message: string;
  accountId: string;
}
```

**Example:**
```bash
curl -X POST http://localhost:3000/entrypoints/monitor \
  -H "Content-Type: application/json" \
  -d '{
    "accountState": {
      "accountId": "ACC123",
      "balance": 50000,
      "equity": 50000,
      "usedMargin": 25000,
      "freeMargin": 25000,
      "marginLevel": 200,
      "positions": [
        {
          "symbol": "CLZ4",
          "contracts": 2,
          "entryPrice": 75.50,
          "currentPrice": 76.00,
          "margin": 12500
        }
      ],
      "timestamp": "2024-01-17T12:00:00Z"
    }
  }'
```

### 2. Get Daily Loss

Retrieve current daily loss state for an account.

**Entrypoint:** `get-daily-loss`

**Input:**
```typescript
{
  accountId: string;
  config?: MarginConfig;
}
```

**Output:**
```typescript
{
  success: true,
  dailyLossState: {
    date: string;
    startingBalance: number;
    currentBalance: number;
    totalLoss: number;
    lossPercentage: number;
    maxDailyLoss: number;
    killSwitchTriggered: boolean;
  } | null;
  message: string;
}
```

### 3. Get Capital Utilization

Calculate capital utilization metrics for current account state.

**Entrypoint:** `get-capital-utilization`

**Input:**
```typescript
{
  accountState: AccountState;
  config?: MarginConfig;
}
```

**Output:**
```typescript
{
  success: true,
  capitalUtilization: {
    totalCapital: number;
    usedCapital: number;
    freeCapital: number;
    utilizationPercentage: number;
    positionCount: number;
    averageMarginPerPosition: number;
    timestamp: string;
  };
  message: string;
}
```

### 4. Check Kill Switch

Check if kill switch is currently active for an account.

**Entrypoint:** `check-kill-switch`

**Input:**
```typescript
{
  accountId: string;
  config?: MarginConfig;
}
```

**Output:**
```typescript
{
  success: true,
  killSwitchActive: boolean;
  message: string;
}
```

### 5. Reset Kill Switch

Reset the kill switch for an account (requires confirmation).

**Entrypoint:** `reset-kill-switch`

**Input:**
```typescript
{
  accountId: string;
  confirmation: "RESET_KILL_SWITCH"; // Required confirmation string
  config?: MarginConfig;
}
```

**Output:**
```typescript
{
  success: true,
  killSwitchActive: false;
  message: string;
}
```

### 6. Get Alerts

Get all accumulated alerts for an account.

**Entrypoint:** `get-alerts`

**Input:**
```typescript
{
  accountId: string;
  config?: MarginConfig;
}
```

**Output:**
```typescript
{
  success: true,
  alerts: Alert[];
  count: number;
}
```

### 7. Clear Alerts

Clear all accumulated alerts for an account.

**Entrypoint:** `clear-alerts`

**Input:**
```typescript
{
  accountId: string;
  config?: MarginConfig;
}
```

**Output:**
```typescript
{
  success: true;
  message: string;
}
```

## Alert Levels

The agent generates four levels of alerts:

- **INFO**: Informational messages
- **WARNING**: Warning conditions (e.g., approaching thresholds)
- **CRITICAL**: Critical conditions requiring immediate attention (e.g., margin call)
- **KILL_SWITCH**: Kill switch activated - trading should be halted immediately

## Usage Patterns

### Basic Monitoring

```typescript
import { MarginMonitor, type AccountState, type MarginConfig } from "@commodities-futures/margin-sentinel-agent";

const config: MarginConfig = {
  marginCallThreshold: 120,
  marginWarningThreshold: 150,
  maxDailyLossPercentage: 2,
  killSwitchEnabled: true,
  checkIntervalMs: 60000,
};

const monitor = new MarginMonitor(config);

const accountState: AccountState = {
  // ... account data
};

const alerts = monitor.checkAccount(accountState);

if (monitor.isKillSwitchActive()) {
  console.error("KILL SWITCH ACTIVE - HALT ALL TRADING");
  // Stop all trading activity
}
```

### Continuous Monitoring

```typescript
async function monitorAccount(accountId: string) {
  setInterval(async () => {
    const accountState = await fetchAccountState(accountId);

    const response = await fetch("http://localhost:3000/entrypoints/monitor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountState }),
    });

    const result = await response.json();

    if (result.killSwitchActive) {
      console.error("KILL SWITCH ACTIVATED");
      await haltAllTrading(accountId);
      await notifyTrader(result.alerts);
    }

    for (const alert of result.alerts) {
      if (alert.level === "CRITICAL") {
        await sendCriticalAlert(alert);
      }
    }
  }, 60000); // Check every minute
}
```

## Testing

The agent includes comprehensive test coverage:

```bash
# Run all tests
bun test

# Run tests with coverage
bun test --coverage

# Run specific test file
bun test margin-monitor.test.ts
```

Test coverage includes:
- Margin level monitoring (critical and warning thresholds)
- Daily loss limit tracking and kill switch activation
- Capital utilization calculations
- Alert management
- Kill switch reset functionality
- Edge cases and error handling

## Best Practices

1. **Set Conservative Limits**: Start with conservative daily loss limits (1-2%) and adjust based on your risk tolerance.

2. **Monitor Continuously**: Implement continuous monitoring rather than periodic checks to catch margin issues early.

3. **Respect the Kill Switch**: Never ignore kill switch activations. They exist to protect your capital.

4. **Review Alerts Daily**: Review accumulated alerts at the end of each trading day to identify patterns.

5. **Test in Staging**: Always test configuration changes in a staging environment before production.

6. **Document Resets**: Maintain a log of all kill switch resets with justification for compliance and review.

## Environment Variables

```bash
# Agent configuration
AGENT_NAME=margin-sentinel
AGENT_VERSION=1.0.0
AGENT_DESCRIPTION="Margin monitoring and kill switch agent"

# Server configuration
PORT=3000

# Lucid Agents payment configuration
LUCID_PAYMENT_ADDRESS=your_payment_address_here
```

## Integration Example

### With Trading Bot

```typescript
import { MarginSentinelAgent } from "@commodities-futures/margin-sentinel-agent";

class TradingBot {
  private marginSentinel: MarginSentinelAgent;

  constructor() {
    this.marginSentinel = new MarginSentinelAgent({
      maxDailyLossPercentage: 2,
      killSwitchEnabled: true,
    });
  }

  async executeTrade(trade: Trade) {
    // Check kill switch before executing trade
    const killSwitchStatus = await this.marginSentinel.run({
      action: "check_kill_switch",
      accountId: trade.accountId,
    });

    if (killSwitchStatus.killSwitchActive) {
      throw new Error("Cannot execute trade - kill switch active");
    }

    // Execute trade
    const result = await this.broker.executeTrade(trade);

    // Monitor account after trade
    const accountState = await this.broker.getAccountState();
    await this.marginSentinel.run({
      action: "monitor",
      accountState,
    });

    return result;
  }
}
```

## Performance

- **Check Latency**: < 10ms per account check
- **Memory Footprint**: ~5MB per monitored account
- **Concurrent Accounts**: Supports monitoring 100+ accounts simultaneously
- **Alert Processing**: < 1ms per alert generation

## Troubleshooting

### Kill Switch Not Triggering

1. Verify `killSwitchEnabled: true` in config
2. Check `maxDailyLossPercentage` is set correctly
3. Ensure daily loss calculation is based on starting balance

### Margin Alerts Not Showing

1. Verify margin level calculation: `(equity / usedMargin) * 100`
2. Check threshold configuration
3. Ensure account state is being updated

### Daily Loss Not Resetting

Daily loss state resets automatically at the start of a new UTC day. If issues persist:
1. Check system timezone configuration
2. Verify timestamp format in account state
3. Manually check daily loss state via `get-daily-loss` entrypoint

## License

MIT

## Support

For issues, questions, or contributions, please refer to the main monorepo documentation.

## Related Agents

This agent is part of the Commodities Futures Agents suite:
- Risk Guardian Agent - Portfolio risk analysis
- Volatility Advisor Agent - Volatility forecasting
- CFTC Compliance Agent - Regulatory compliance
- News Pulse Agent - Market news analysis
- And more...
