# Contango Detector Agent

A Lucid Agent that analyzes term structure across commodity markets to identify backwardation/contango conditions for optimal entry/exit timing.

## Overview

The Contango Detector Agent implements a core speculation strategy for commodity futures trading: **buy futures in backwardation, sell in contango**. It analyzes the term structure of futures contracts to identify market conditions and generate optimal trading signals.

## Key Concepts

### Backwardation
- Near-term contracts trade at a **premium** to far-term contracts
- **Positive roll yield** - you gain value when rolling positions forward
- **Buy signal** - favorable for long positions

### Contango
- Far-term contracts trade at a **premium** to near-term contracts
- **Negative roll yield** - you lose value when rolling positions forward
- **Sell signal** - unfavorable for long positions, favorable for shorts

## Features

### 1. Term Structure Analysis
Analyzes futures curves to identify market conditions (backwardation/contango/neutral) and generate trading signals.

**Entrypoint:** `analyze-term-structure`

**Input:**
```json
{
  "commodity": "Crude Oil",
  "contracts": [
    {
      "symbol": "CL-MAR24",
      "expiryDate": "2024-03-01",
      "price": 85.50,
      "daysToExpiry": 30
    },
    {
      "symbol": "CL-APR24",
      "expiryDate": "2024-04-01",
      "price": 84.00,
      "daysToExpiry": 60
    }
  ]
}
```

**Output:**
```json
{
  "commodity": "Crude Oil",
  "marketCondition": "backwardation",
  "strength": -0.18,
  "signal": "buy",
  "confidence": 0.18,
  "reasoning": "Market is in backwardation (avg roll yield: 1.79%). Near-term contracts trading at premium to far-term. Positive roll yield expected. Strategy: BUY futures.",
  "curve": [...],
  "timestamp": "2024-01-17T12:00:00.000Z"
}
```

### 2. Roll Yield Calculation
Calculates expected roll yield when rolling from near to far contract.

**Entrypoint:** `calculate-roll-yield`

**Input:**
```json
{
  "nearPrice": 100,
  "farPrice": 95,
  "daysToRoll": 30
}
```

**Output:**
```json
{
  "rollYield": 0.0526,
  "rollYieldPercent": 5.26,
  "annualizedRollYield": 0.6389,
  "annualizedRollYieldPercent": 63.89,
  "costPerDay": 0.1667,
  "interpretation": "Positive roll yield (5.26%) - market in BACKWARDATION. Rolling will gain 0.17 per day."
}
```

### 3. Historical Pattern Analysis
Analyzes historical term structure data to identify patterns and transition probabilities.

**Entrypoint:** `analyze-historical-patterns`

**Input:**
```json
{
  "commodity": "Crude Oil",
  "history": [
    { "date": "2024-01-01", "condition": "backwardation", "strength": -0.5 },
    { "date": "2024-01-02", "condition": "backwardation", "strength": -0.6 },
    { "date": "2024-01-03", "condition": "contango", "strength": 0.3 }
  ]
}
```

**Output:**
```json
{
  "patterns": [...],
  "averageDuration": {
    "backwardation": 45,
    "contango": 30,
    "neutral": 15
  },
  "transitionProbabilities": {
    "backwardation": {
      "backwardation": 0.7,
      "contango": 0.2,
      "neutral": 0.1
    }
  }
}
```

### 4. Optimal Entry/Exit Timing
Determines optimal timing for entering or exiting positions based on term structure and risk tolerance.

**Entrypoint:** `get-optimal-timing`

**Input:**
```json
{
  "commodity": "Crude Oil",
  "contracts": [...],
  "riskTolerance": "medium",
  "positionType": "long"
}
```

**Output:**
```json
{
  "marketCondition": "backwardation",
  "signal": "buy",
  "confidence": 0.75,
  "shouldAct": true,
  "action": "hold",
  "recommendation": "HOLD your long position. Market is in backwardation, favorable for longs.",
  "reasoning": "..."
}
```

## Installation

```bash
# Install dependencies
bun install

# Run tests
bun test

# Type check
bun run type-check

# Build
bun run build

# Start agent server
bun run start
```

## Environment Variables

Copy `.env.example` to `.env` and configure:

```env
# Agent Configuration
AGENT_NAME=contango-detector-agent
AGENT_VERSION=1.0.0

# Payment Configuration
PAYMENTS_RECEIVABLE_ADDRESS=<your-wallet-address>
FACILITATOR_URL=https://facilitator.daydreams.systems
DEFAULT_PRICE=1000
NETWORK=base-sepolia

# Server Configuration
PORT=3000

# Secrets
PRIVATE_KEY=<your-private-key>
```

## Development

```bash
# Run in development mode with hot reload
bun run dev

# Run tests in watch mode
bun test --watch
```

## Trading Strategy

### Core Principle
**Buy in Backwardation, Sell in Contango**

### When to Buy (Long)
- Market in backwardation (positive roll yield)
- Near contracts more expensive than far contracts
- Expect to profit from positive roll yield over time

### When to Sell (Short or Exit Long)
- Market in contango (negative roll yield)
- Far contracts more expensive than near contracts
- Avoid holding long positions that will lose value from negative roll yield

### Risk Management
Adjust `riskTolerance` parameter:
- **low** (0.7 confidence threshold) - Only act on very strong signals
- **medium** (0.5 confidence threshold) - Balance between signal quality and frequency
- **high** (0.3 confidence threshold) - Act on weaker signals, more aggressive

## Technical Details

### Roll Yield Formula
```
rollYield = (nearPrice - farPrice) / farPrice
```

- Positive = Backwardation (near > far)
- Negative = Contango (far > near)

### Confidence Calculation
```
strength = -avgRollYield * 10
confidence = abs(strength)
```

- 10% roll yield = 1.0 confidence (maximum)
- Capped at [-1.0, 1.0]

### Market Condition Thresholds
- Backwardation: avgRollYield > 1%
- Contango: avgRollYield < -1%
- Neutral: -1% ≤ avgRollYield ≤ 1%

## License

MIT
