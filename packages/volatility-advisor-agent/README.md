# Volatility Advisor Agent

Real-time volatility tracking with ATR-based position sizing recommendations and market regime detection for commodities futures trading.

## Overview

The Volatility Advisor Agent helps traders adjust their positions based on market volatility conditions. It uses Average True Range (ATR) to measure volatility and provides actionable recommendations for position sizing and risk management.

### Key Principle

**If ATR doubles, halve your position size to maintain consistent risk exposure.**

## Features

- **ATR Calculation**: Calculate Average True Range for any price series
- **Position Sizing**: Get volatility-adjusted position size recommendations
- **Market Regime Detection**: Identify low, medium, or high volatility environments
- **Volatility Spike Alerts**: Detect sudden changes in volatility
- **Historical Analysis**: Analyze volatility patterns over time

## Installation

```bash
# Install dependencies
bun install

# Copy environment file
cp .env.example .env

# Start the agent
bun run dev
```

## Configuration

Edit `.env` with your configuration:

```env
AGENT_NAME=volatility-advisor
AGENT_VERSION=0.1.0
PORT=3000
PAYMENT_ADDRESS=your_cardano_address
```

## API Endpoints

### 1. Calculate ATR

Calculate Average True Range for a price series.

**Endpoint**: `POST /entrypoints/calculate-atr/invoke`

**Input**:
```json
{
  "prices": [
    { "high": 100, "low": 95, "close": 98 },
    { "high": 102, "low": 97, "close": 101 }
  ],
  "period": 14
}
```

**Output**:
```json
{
  "atr": 2.5,
  "period": 14,
  "dataPoints": 20
}
```

### 2. Position Sizing

Get position size recommendation based on volatility.

**Endpoint**: `POST /entrypoints/position-sizing/invoke`

**Input**:
```json
{
  "accountSize": 100000,
  "riskPercent": 2,
  "currentAtr": 2.5,
  "baseAtr": 2.0,
  "entryPrice": 100
}
```

**Output**:
```json
{
  "recommendedPosition": 800,
  "adjustmentFactor": 0.8,
  "riskAmount": 2000,
  "reasoning": "ATR increased 25%, reducing position size by 20%"
}
```

### 3. Detect Market Regime

Identify the current volatility regime.

**Endpoint**: `POST /entrypoints/detect-regime/invoke`

**Input**:
```json
{
  "currentAtr": 2.5,
  "historicalAtr": [2.0, 2.1, 2.2, 2.3, 2.4]
}
```

**Output**:
```json
{
  "regime": "medium",
  "percentile": 60,
  "recommendation": "Normal position sizing appropriate"
}
```

### 4. Check Volatility Spike

Detect sudden volatility changes.

**Endpoint**: `POST /entrypoints/check-volatility-spike/invoke`

**Input**:
```json
{
  "currentAtr": 4.0,
  "previousAtr": 2.0,
  "spikeThreshold": 1.5
}
```

**Output**:
```json
{
  "isSpike": true,
  "changeFactor": 2.0,
  "changePercent": 100,
  "alert": "VOLATILITY SPIKE: ATR doubled. Consider reducing positions by 50%."
}
```

### 5. Historical Analysis

Analyze volatility patterns over time.

**Endpoint**: `POST /entrypoints/historical-analysis/invoke`

**Input**:
```json
{
  "prices": [...],
  "period": 14
}
```

**Output**:
```json
{
  "avgAtr": 2.3,
  "minAtr": 1.5,
  "maxAtr": 4.0,
  "volatilityTrend": "increasing",
  "regimeChanges": 3
}
```

## Usage Example

```typescript
// Calculate ATR
const response = await fetch('http://localhost:3000/entrypoints/calculate-atr/invoke', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    prices: priceData,
    period: 14
  })
});

const { atr } = await response.json();

// Get position sizing recommendation
const sizingResponse = await fetch('http://localhost:3000/entrypoints/position-sizing/invoke', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    accountSize: 100000,
    riskPercent: 2,
    currentAtr: atr,
    baseAtr: 2.0,
    entryPrice: 100
  })
});

const sizing = await sizingResponse.json();
console.log(`Recommended position: ${sizing.recommendedPosition} contracts`);
```

## Testing

```bash
# Run all tests
bun test

# Run with coverage
bun test --coverage
```

## Development

```bash
# Watch mode
bun run dev

# Type checking
bun run type-check

# Build
bun run build
```

## How It Works

### ATR Calculation

The Average True Range (ATR) is calculated as:

1. **True Range** = max(high - low, |high - prevClose|, |low - prevClose|)
2. **ATR** = Moving average of True Range over N periods (typically 14)

### Position Sizing Logic

The agent uses the following formula:

```
Position Size = (Account Size × Risk %) / (ATR × Contract Multiplier)
Adjusted Position = Base Position × (Base ATR / Current ATR)
```

When ATR doubles, the adjusted position is halved to maintain consistent dollar risk.

### Market Regimes

- **Low Volatility**: ATR in bottom 33rd percentile (consider larger positions)
- **Medium Volatility**: ATR in middle 34th percentile (normal sizing)
- **High Volatility**: ATR in top 33rd percentile (reduce positions)

## Best Practices

1. **Monitor ATR Daily**: Check ATR before entering new positions
2. **Adjust Existing Positions**: Reduce size when ATR increases significantly
3. **Use Multiple Timeframes**: Analyze ATR on daily and weekly charts
4. **Set Alerts**: Configure spike alerts for your trading instruments
5. **Historical Context**: Compare current ATR to 20-50 day average

## License

MIT

## Support

For issues or questions, please open an issue in the repository.
