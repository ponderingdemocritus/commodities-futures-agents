# Risk Guardian Agent

Automated position sizing and stop-loss management for commodities futures trading. Helps traders avoid overleveraging - the #1 mistake in futures trading.

## Features

- **Position Sizing Calculator**: Calculate optimal position size using 1-2% account equity risk standard
- **ATR-Based Volatility Adjustments**: Dynamically adjust position sizes based on market volatility
- **Dynamic Stop-Loss Placement**: Use technical levels and ATR to set optimal stop losses
- **Risk/Reward Validation**: Ensure trades meet minimum 1:2 risk/reward ratio requirements
- **Real-Time Position Monitoring**: Monitor open positions with alerts for stops, targets, and risk limits

## Why Risk Management Matters

Research shows that overleveraging is the primary reason traders fail in commodities futures:

- Successful traders risk only 1-2% of account equity per trade
- Maintaining a minimum 2:1 risk/reward ratio is crucial for long-term profitability
- Dynamic position sizing based on volatility prevents catastrophic losses during market turbulence

## Installation

```bash
bun install
```

## Usage

### Position Sizing

Calculate the recommended number of contracts based on your risk parameters:

```typescript
import { riskGuardianAgent } from '@commodities-futures-agents/risk-guardian-agent';

const result = await riskGuardianAgent.entrypoints.calculatePositionSize({
  accountEquity: 100000,
  riskPercentage: 1.5, // Risk 1.5% per trade
  entryPrice: 80,
  stopLossPrice: 78,
  contractSize: 1000, // Crude oil contract
});

console.log(`Recommended contracts: ${result.recommendedContracts}`);
console.log(`Risk amount: $${result.riskAmount}`);
console.log(`Position value: $${result.positionValue}`);
```

### Volatility Adjustment

Adjust your risk percentage based on current market volatility:

```typescript
const volatilityResult = await riskGuardianAgent.entrypoints.adjustForVolatility({
  accountEquity: 100000,
  baseRiskPercentage: 1.5,
  currentATR: 3.5,
  historicalATRAverage: 2.5,
  minRiskPercentage: 0.5,
  maxRiskPercentage: 2.5,
});

console.log(`Adjusted risk: ${volatilityResult.adjustedRiskPercentage}%`);
console.log(`Volatility state: ${volatilityResult.volatilityState}`);
console.log(`Recommendation: ${volatilityResult.recommendation}`);
```

### Stop-Loss Placement

Calculate optimal stop-loss using technical levels and ATR:

```typescript
const stopLossResult = await riskGuardianAgent.entrypoints.calculateStopLoss({
  entryPrice: 80,
  direction: 'long',
  supportLevel: 78.5,
  atr: 1.2,
  atrMultiplier: 2,
  buffer: 0.01, // 1% buffer below support
});

console.log(`Recommended stop loss: $${stopLossResult.recommendedStopLoss}`);
console.log(`Method: ${stopLossResult.method}`);
console.log(`Reasoning: ${stopLossResult.reasoning}`);
```

### Risk/Reward Validation

Validate that your trade setup meets minimum risk/reward requirements:

```typescript
const validationResult = await riskGuardianAgent.entrypoints.validateRiskReward({
  entryPrice: 80,
  stopLossPrice: 78,
  targetPrice: 86,
  direction: 'long',
  minimumRatio: 2, // Require 2:1 reward:risk minimum
});

console.log(`Valid trade: ${validationResult.isValid}`);
console.log(`Risk/Reward ratio: ${validationResult.riskRewardRatio}:1`);
console.log(`Recommendation: ${validationResult.recommendation}`);
```

### Position Monitoring

Monitor open positions in real-time:

```typescript
const monitoringResult = await riskGuardianAgent.entrypoints.monitorPositions({
  accountEquity: 100000,
  maxDrawdownPercentage: 10,
  positions: [
    {
      id: 'pos1',
      symbol: 'CL',
      direction: 'long',
      entryPrice: 80,
      currentPrice: 82,
      quantity: 10,
      stopLossPrice: 78,
      targetPrice: 86,
      contractSize: 1000,
    },
  ],
});

console.log(`Total positions: ${monitoringResult.totalPositions}`);
console.log(`Total exposure: $${monitoringResult.totalExposure}`);
console.log(`Unrealized P&L: $${monitoringResult.totalUnrealizedPnL}`);
console.log(`Current drawdown: ${monitoringResult.currentDrawdown}%`);

monitoringResult.alerts.forEach(alert => {
  console.log(`[${alert.severity}] ${alert.message}`);
});
```

## Complete Trading Workflow Example

```typescript
import { riskGuardianAgent } from '@commodities-futures-agents/risk-guardian-agent';

// Step 1: Adjust for current volatility
const volatilityAdj = await riskGuardianAgent.entrypoints.adjustForVolatility({
  accountEquity: 100000,
  baseRiskPercentage: 1.5,
  currentATR: 3.0,
  historicalATRAverage: 2.5,
  minRiskPercentage: 0.5,
  maxRiskPercentage: 2.5,
});

console.log(`Using ${volatilityAdj.adjustedRiskPercentage}% risk (${volatilityAdj.volatilityState} volatility)`);

// Step 2: Calculate stop loss
const stopLoss = await riskGuardianAgent.entrypoints.calculateStopLoss({
  entryPrice: 80,
  direction: 'long',
  supportLevel: 78.5,
  atr: 3.0,
  atrMultiplier: 2,
  buffer: 0.01,
});

console.log(`Stop loss: $${stopLoss.recommendedStopLoss} (${stopLoss.method})`);

// Step 3: Validate risk/reward
const riskReward = await riskGuardianAgent.entrypoints.validateRiskReward({
  entryPrice: 80,
  stopLossPrice: stopLoss.recommendedStopLoss,
  targetPrice: 86,
  direction: 'long',
  minimumRatio: 2,
});

if (!riskReward.isValid) {
  console.log(`Trade rejected: ${riskReward.recommendation}`);
  process.exit(0);
}

console.log(`Risk/reward validated: ${riskReward.riskRewardRatio}:1`);

// Step 4: Calculate position size
const positionSize = await riskGuardianAgent.entrypoints.calculatePositionSize({
  accountEquity: 100000,
  riskPercentage: volatilityAdj.adjustedRiskPercentage,
  entryPrice: 80,
  stopLossPrice: stopLoss.recommendedStopLoss,
  contractSize: 1000,
});

console.log(`Enter ${positionSize.recommendedContracts} contracts`);
console.log(`Risk: $${positionSize.riskAmount} (${positionSize.riskPercentage.toFixed(2)}%)`);

if (positionSize.warnings) {
  positionSize.warnings.forEach(w => console.warn(`⚠️  ${w}`));
}
```

## API Reference

### Entrypoints

#### `calculatePositionSize`

Calculate recommended position size based on account equity and risk parameters.

**Input:**
- `accountEquity` (number): Total account equity in dollars
- `riskPercentage` (number): Risk percentage per trade (0.1-5%, recommended 1-2%)
- `entryPrice` (number): Planned entry price
- `stopLossPrice` (number): Stop loss price
- `contractSize` (number): Contract multiplier
- `tickSize` (number, optional): Minimum price increment
- `tickValue` (number, optional): Dollar value per tick

**Output:**
- `recommendedContracts` (number): Number of contracts to trade
- `riskAmount` (number): Dollar amount at risk
- `riskPercentage` (number): Actual risk percentage
- `stopLossDistance` (number): Distance from entry to stop
- `positionValue` (number): Total position value
- `warnings` (string[], optional): Warnings or concerns

#### `adjustForVolatility`

Adjust risk percentage based on current market volatility using ATR.

**Input:**
- `accountEquity` (number): Total account equity
- `baseRiskPercentage` (number): Base risk percentage
- `currentATR` (number): Current Average True Range
- `historicalATRAverage` (number): Historical ATR average
- `minRiskPercentage` (number): Minimum risk floor
- `maxRiskPercentage` (number): Maximum risk ceiling

**Output:**
- `adjustedRiskPercentage` (number): Risk adjusted for volatility
- `volatilityRatio` (number): Current/historical ATR ratio
- `volatilityState` (string): 'low', 'normal', 'high', or 'extreme'
- `recommendation` (string): Recommendation text

#### `calculateStopLoss`

Calculate dynamic stop-loss placement using technical levels and ATR.

**Input:**
- `entryPrice` (number): Entry price
- `direction` (string): 'long' or 'short'
- `supportLevel` (number, optional): Support level for longs
- `resistanceLevel` (number, optional): Resistance level for shorts
- `atr` (number): Current ATR value
- `atrMultiplier` (number): ATR multiplier (typically 1.5-3)
- `buffer` (number): Buffer percentage beyond technical level

**Output:**
- `recommendedStopLoss` (number): Recommended stop price
- `stopLossDistance` (number): Distance from entry to stop
- `stopLossPercentage` (number): Stop distance as percentage
- `method` (string): Method used for calculation
- `reasoning` (string): Explanation

#### `validateRiskReward`

Validate that trade setup meets minimum risk/reward ratio.

**Input:**
- `entryPrice` (number): Entry price
- `stopLossPrice` (number): Stop loss price
- `targetPrice` (number): Profit target price
- `direction` (string): 'long' or 'short'
- `minimumRatio` (number): Minimum acceptable ratio (recommended 2)

**Output:**
- `isValid` (boolean): Whether ratio meets requirements
- `riskRewardRatio` (number): Calculated ratio (reward:risk)
- `riskAmount` (number): Potential loss
- `rewardAmount` (number): Potential profit
- `recommendation` (string): Recommendation text

#### `monitorPositions`

Real-time monitoring of open positions with alerts.

**Input:**
- `positions` (array): Array of position objects
- `accountEquity` (number): Current account equity
- `maxDrawdownPercentage` (number): Maximum acceptable drawdown

**Output:**
- `totalPositions` (number): Number of positions
- `totalExposure` (number): Total dollar exposure
- `totalUnrealizedPnL` (number): Total unrealized profit/loss
- `currentDrawdown` (number): Current drawdown percentage
- `alerts` (array): Position alerts
- `recommendations` (array): Portfolio recommendations

## Development

```bash
# Run tests
bun test

# Build
bun run build

# Type check
bun run type-check

# Development mode
bun run dev
```

## License

MIT
